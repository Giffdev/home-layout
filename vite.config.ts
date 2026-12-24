import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Light traced for your own home stays in private/, which Git ignores. Without it the sample home's is built in.
const own = fileURLToPath(new URL('private/roomLight.json', import.meta.url))
const useOwn = !process.env.SAMPLE_LIGHT && existsSync(own)

export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1800 },
  base: './',
  resolve: { alias: useOwn ? [{ find: /^.*\/roomLight\.json$/, replacement: own }] : [] },
})
