import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { reflecting } from './forms.ts'
import type { Item } from './model.ts'

// Use the actual depth buffer, including the moving doors. The occlusion radius is
// in survey inches, not screen pixels, so it stays local to the furniture as we move.
export function contactShadows(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  touch: boolean,
  items: Item[],
  objects: Map<string, T.Group>,
  baked = false,
) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  if (!gl.getExtension('EXT_color_buffer_float')) return
  const samples: number[] = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: samples.includes(2) ? 2 : samples.includes(4) && !touch ? 4 : 0,
    depthTexture: new T.DepthTexture(1, 1),
  })
  const size = new T.Vector2()
  const shade = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const vertexShader = `
    varying vec2 coord;
    void main(){
      coord=uv;
      gl_Position=vec4(position.xy,0.,1.);
    }`
  const uniforms = {
    image: { value: target.texture },
    distances: { value: target.depthTexture },
    toView: { value: camera.projectionMatrixInverse },
    size: { value: size },
    shading: { value: shade.texture },
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    defines: { SAMPLES: touch ? 12 : 22 },
    vertexShader,
    fragmentShader: `
      uniform sampler2D distances;
      uniform mat4 toView;
      uniform vec2 size;
      varying vec2 coord;
      vec3 readPosition(vec2 uv){
        vec4 v=toView*vec4(uv*2.-1.,texture2D(distances,uv).x*2.-1.,1.);
        return v.xyz/v.w;
      }
      void main(){
        float ao=1.;
        vec3 p=readPosition(coord);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        if(p.z > -1150.){
          float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          vec2 dir=vec2(cos(angle),sin(angle));
          vec2 radius=clamp(8.*size.y/(-p.z*toView[1][1]),4.,88.)/size;
          float occlusion=0.;
          for(int j=0;j<SAMPLES;j++){
            float t=(float(j)+.8)/float(SAMPLES);
            vec3 delta=readPosition(coord+dir*radius*(.045+.955*t*t))-p;
            float len=length(delta);
            float edge=max(0.,dot(delta,normal)-.043);
            occlusion+=max(0.,edge/(len+.018)-.07)*(1.-smoothstep(2.,15.,len));
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          ao=max(${baked ? '.55' : '.32'},1.-${baked ? '1.25' : '2.43'}*occlusion/float(SAMPLES));
        }
        gl_FragColor=vec4(ao);
      }`,
  })
  const finish = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    depthTest: false,
    depthWrite: false,
    fragmentShader: `
      uniform sampler2D image;
      uniform sampler2D shading;
      uniform sampler2D distances;
      uniform vec2 size;
      varying vec2 coord;
      void main(){
        vec3 tone=texture2D(image,coord).rgb;
        float center=texture2D(distances,coord).x;
        float weight=0., occlusion=0.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 uv=coord+vec2(float(x),float(y))*1.38/size;
          float range=abs(center-texture2D(distances,uv).x);
          float w=(1.-smoothstep(.005,.07,range/max(.00001,1.-center)));
          occlusion+=w*texture2D(shading,uv).r;
          weight+=w;
        }
        tone*=occlusion/max(1.,weight);
        vec2 axis=coord-.5;
        tone*=1.0-${baked ? '.16' : '.29'}*dot(axis,axis);
        gl_FragColor=vec4(tone,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const quad = new FullScreenQuad(shader)
  const mirror = reflection(touch, items, objects)
  let sent = false
  return {
    draw(scene: T.Scene, room: string) {
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x, size.y)
      shade.setSize(size.x, size.y)
      mirror.position(scene, room)
      renderer.setRenderTarget(target)
      // Before the first picture every shader goes to the graphics driver together, which can build them side by side.
      if (!sent) renderer.compile(scene, camera)
      sent = true
      renderer.render(scene, camera)
      renderer.setRenderTarget(shade)
      quad.material = shader
      quad.render(renderer)
      renderer.setRenderTarget(null)
      quad.material = finish
      quad.render(renderer)
    },
    dispose() {
      shader.dispose()
      finish.dispose()
      quad.dispose()
      shade.dispose()
      target.dispose()
      mirror.dispose()
    },
  }

  // Use just one reflected view for the room being visited. The other displays use their ordinary finish and cannot
  // recursively reflect each other.
  function reflection(touch: boolean, items: Item[], objects: Map<string, T.Group>) {
    const faces = new Map<string, { kind: Item['kind']; glass: T.Mesh }[]>()
    for (const { id, kind, room } of items) {
      // A nearly black TV shouldn't require a second scene pass on a tablet.
      if (touch && kind === 'tv') continue
      if (!['tv', 'mirror', 'vanity', 'washstand', 'dresser'].includes(kind)) continue
      const glass = objects.get(id)?.getObjectByName(reflecting)
      if (!(glass instanceof T.Mesh)) continue
      const here = faces.get(room) ?? []
      // A mirror without its reflection is a gray board, while a TV is only a little duller, so mirrors come first.
      if (kind === 'tv') here.push({ kind, glass })
      else here.unshift({ kind, glass })
      faces.set(room, here)
    }
    const geometry = new T.PlaneGeometry(1, 1)
    const surface = new Reflector(geometry, {
      // The whole view is drawn, and a mirror shows only part of it.
      textureWidth: touch ? 448 : 1408,
      textureHeight: touch ? 384 : 1056,
      // Smooth edges where there is power to spare, or thin lines like the frame's own edge break up.
      multisample: touch ? 0 : 4,
      shader: {
        name: 'Interior reflection',
        uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null } },
        vertexShader: `uniform mat4 textureMatrix;varying vec4 uvRef;varying vec2 local;
          void main(){local=position.xy;uvRef=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 color;varying vec4 uvRef;varying vec2 local;
          void main(){
            if(color.g>0.5 && dot(local,local)>.25) discard;
            vec3 light=texture2DProj(tDiffuse,uvRef).rgb;
            vec3 tint=vec3(.006,.008,.011);
            gl_FragColor=vec4(tint+min(light*color.r,vec3(color.b)),1.);
          }`,
      },
    })
    surface.castShadow = false
    let active: T.Mesh | undefined
    const view = new T.Frustum(),
      sight = new T.Matrix4()
    return {
      position(scene: T.Scene, id: string) {
        const here = faces.get(id) ?? []
        if (here.length > 1)
          view.setFromProjectionMatrix(
            sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
          )
        // Of several, the one being looked at.
        const face = here.length > 1 ? (here.find((f) => view.intersectsObject(f.glass)) ?? here[0]) : here[0]
        if (active === face?.glass) return
        active = face?.glass
        surface.removeFromParent()
        if (!face?.glass.parent) return
        const { kind, glass } = face
        const tv = kind === 'tv',
          round = kind === 'washstand'
        const material = surface.material
        if (material instanceof T.ShaderMaterial)
          material.uniforms.color.value.setRGB(tv ? 0.071 : 0.79, round ? 1 : 0, tv ? 0.085 : 2.5)
        // It lies on the glass as drawn, just in front of it.
        const { position, scale, quaternion, geometry } = glass
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        surface.scale.set(scale.x, scale.y, 1)
        surface.position.copy(position)
        surface.position.z += geometry.boundingBox!.max.z * scale.z + 0.05
        surface.quaternion.copy(quaternion)
        glass.parent!.add(surface)
        surface.updateWorldMatrix(true, false)
        scene.updateMatrixWorld(false)
      },
      dispose() {
        surface.removeFromParent()
        geometry.dispose()
        surface.dispose()
      },
    }
  }
}
