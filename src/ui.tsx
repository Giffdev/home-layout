import * as Dialog from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { BadgeCheck, Circle, CircleDashed, CircleDot, TriangleAlert, X } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { confidence, feet, inches, parseLength, type Project } from './model.ts'

const buttons = cva(
  'btn inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-40',
  {
    variants: {
      variant: { primary: 'primary', ghost: 'ghost', line: 'line', tinted: 'tinted', danger: 'danger' },
      size: { regular: 'regular', small: 'small', icon: 'icon' },
    },
    defaultVariants: { variant: 'line', size: 'regular' },
  },
)
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttons> & { asChild?: boolean }
export function Button({ variant, size, className, asChild, type = 'button', ...rest }: ButtonProps) {
  const Component = asChild ? Slot : 'button'
  return <Component type={type} className={twMerge(clsx(buttons({ variant, size }), className))} {...rest} />
}
export function IconButton({ title, children, ...props }: ButtonProps & { title: string }) {
  return (
    <Button variant="ghost" size="icon" title={title} aria-label={title} {...props}>
      {children}
    </Button>
  )
}
export function Modal({
  title,
  description,
  children,
  close,
  wide = false,
}: {
  title: string
  description: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="backdrop" />
        <Dialog.Content className={clsx('modal', wide && 'wide')}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <Dialog.Close asChild>
            <IconButton className="dismiss" title="Close">
              <X />
            </IconButton>
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function ValueField({
  name,
  value,
  commit,
  kind = 'length',
  min = 0,
  max = 20000,
  foot = false,
  after,
  placeholder,
}: {
  name: string
  value: number | undefined
  commit: (v: number) => void
  kind?: 'length' | 'count' | 'rotation'
  min?: number
  max?: number
  foot?: boolean
  after?: ReactNode
  placeholder?: string
}) {
  const formatted =
    value === undefined ? '' : kind === 'length' ? (foot ? feet(value) : inches(value)) : String(value)
  const [text, setText] = useState(formatted)
  const [error, setError] = useState('')
  useEffect(() => {
    setText(formatted)
    setError('')
  }, [formatted])
  function finish() {
    if (text === formatted) {
      setError('')
      return
    }
    const n = kind === 'length' ? parseLength(text) : text.trim() ? Number(text) : NaN
    if (
      n === null ||
      !Number.isFinite(n) ||
      n < min ||
      n > max ||
      (kind === 'count' && !Number.isInteger(n))
    ) {
      setError(
        kind === 'length'
          ? `Enter ${min > 0 ? 'a positive ' : ''}length, e.g. 36" or 3' 1/2".`
          : `Enter ${min} to ${max}.`,
      )
      return
    }
    setText(kind === 'length' ? (foot ? feet(n) : inches(n)) : String(n))
    setError('')
    if (n !== value) commit(n)
  }
  return (
    <div className="field">
      <label>
        {name}
        <input
          value={text}
          aria-label={name}
          aria-invalid={!!error}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
            if (e.key === 'Escape') {
              e.stopPropagation()
              setText(formatted)
              setError('')
            }
          }}
        />
      </label>
      {after}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
type CheckedLengthProps = {
  doc: Project
  name: string
  code: string
  value: number
  onValue: (n: number) => void
  update: (fn: (p: Project) => void) => void
  min?: number
  foot?: boolean
  tolerance?: number
  spec?: boolean
}
export function CheckedLength({
  doc,
  name,
  code,
  value,
  onValue,
  update,
  min = 1 / 16,
  foot = true,
  tolerance = 0.5,
  spec = false,
}: CheckedLengthProps) {
  const [inspect, setInspect] = useState(false)
  const [reference, setReference] = useState('')
  const state = confidence(doc, code, value, tolerance, spec)
  const Icon = {
    Published: CircleDashed,
    Estimated: Circle,
    Measured: CircleDot,
    Checked: BadgeCheck,
    Recheck: TriangleAlert,
  }[state]
  const n = parseLength(reference)
  const valid = n !== null && n >= min
  return (
    <>
      <ValueField
        name={name}
        value={value}
        min={min}
        foot={foot}
        commit={onValue}
        after={
          <button
            type="button"
            className={'verify ' + state}
            aria-label={`${name}: ${state}. Check measurement`}
            title={`${state} · Check against a tape reading`}
            onClick={() => {
              const prev = doc.checks[code]?.independent
              setReference(prev === undefined ? '' : inches(prev))
              setInspect(true)
            }}
          >
            <Icon size={15} />
          </button>
        }
      />
      {inspect && (
        <Modal
          title={`Check ${name.toLowerCase()}`}
          description="Use a separate reading, not the number you entered to draw the model."
          close={() => setInspect(false)}
        >
          <div className="reading">
            <div>
              <small>Model</small>
              <strong>{feet(value)}</strong>
            </div>
            <div>
              <small>Target</small>
              <strong>± {inches(tolerance)}</strong>
            </div>
            <div>
              <small>Difference</small>
              <strong>{valid ? inches(Math.abs(n - value)) : '—'}</strong>
            </div>
          </div>
          <label className="stacked">
            Independent tape or laser reading
            <input
              autoFocus
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={`e.g. ${feet(value)}`}
            />
          </label>
          <p className="hint">
            {!reference
              ? 'Without a second reading, mark only as measured.'
              : !valid
                ? 'Enter a valid measurement.'
                : Math.abs(n - value) > tolerance
                  ? 'Outside target. Recheck the model and the measurement.'
                  : 'Within the target for this dimension.'}
          </p>
          <div className="dialog-actions">
            <Button
              variant="ghost"
              onClick={() => {
                update((p) => {
                  delete p.checks[code]
                })
                setInspect(false)
              }}
            >
              Reset status
            </Button>
            <Button
              variant="primary"
              disabled={!!reference && !valid}
              onClick={() => {
                update((p) => {
                  p.checks[code] = { value, independent: valid ? n : undefined }
                })
                setInspect(false)
              }}
            >
              {reference ? 'Record check' : 'Mark measured'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}
