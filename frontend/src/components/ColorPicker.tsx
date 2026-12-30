import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

interface ColorPickerProps {
  label: string
  value: string
  onChange: (value: string) => void
  presets: string[]
  allowTransparent?: boolean
}

export function ColorPicker({
  label,
  value,
  onChange,
  presets,
  allowTransparent = false,
}: ColorPickerProps) {
  const [open, setOpen] = useState(false)
  const [hexDraft, setHexDraft] = useState(value)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerId = useId()
  const hexId = useId()

  useEffect(() => {
    setHexDraft(value)
  }, [value])

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const isTransparent = value === 'transparent'

  function commitHex(next: string) {
    setHexDraft(next)
    const trimmed = next.trim()
    if (allowTransparent && trimmed.toLowerCase() === 'transparent') {
      onChange('transparent')
      return
    }
    if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
      onChange(trimmed.toUpperCase())
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <label
        htmlFor={triggerId}
        className="block text-[13px] font-medium text-[var(--p-muted)] mb-1.5"
      >
        {label}
      </label>

      <button
        id={triggerId}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="lg-control w-full h-11 px-3 flex items-center justify-between gap-2 cursor-pointer"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-5 h-5 rounded-full shrink-0 border border-black/15 dark:border-white/25 ${
              isTransparent ? 'checker-bg' : ''
            }`}
            style={isTransparent ? undefined : { backgroundColor: value }}
          />
          <span className="text-[13px] font-mono text-[var(--p-ink)] truncate">
            {isTransparent ? 'Transparent' : value.toUpperCase()}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[var(--p-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className="lg-surface absolute z-40 mt-2 left-0 w-60 p-3.5"
          role="dialog"
          aria-label={`${label} palette`}
        >
          <div className="text-[13px] font-medium text-[var(--p-muted)] mb-2.5">Swatches</div>
          <div className="grid grid-cols-6 gap-2 mb-3">
            {allowTransparent && (
              <button
                type="button"
                aria-label="Transparent background"
                title="Transparent"
                onClick={() => {
                  onChange('transparent')
                  setOpen(false)
                }}
                className={`checker-bg w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-transform hover:scale-110 ${
                  isTransparent
                    ? 'ring-2 ring-[var(--p-action)] ring-offset-2 ring-offset-transparent border-[var(--p-action)]'
                    : 'border-black/15 dark:border-white/25'
                }`}
              >
                {isTransparent && <Check className="w-3.5 h-3.5 text-[var(--p-action)]" />}
              </button>
            )}
            {presets.map((swatch) => {
              const selected = value.toUpperCase() === swatch.toUpperCase()
              const lightSwatch =
                swatch.toUpperCase() === '#FFFFFF' ||
                swatch.toUpperCase() === '#F8FAFC' ||
                swatch.toUpperCase() === '#EEF0F3'
              return (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Select color ${swatch}`}
                  title={swatch}
                  onClick={() => {
                    onChange(swatch)
                    setOpen(false)
                  }}
                  className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-transform hover:scale-110 ${
                    selected
                      ? 'ring-2 ring-[var(--p-action)] ring-offset-2 ring-offset-transparent border-white'
                      : 'border-black/15 dark:border-white/20'
                  }`}
                  style={{ backgroundColor: swatch }}
                >
                  {selected && (
                    <Check
                      className={`w-3.5 h-3.5 ${lightSwatch ? 'text-slate-900' : 'text-white'}`}
                    />
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2 pt-2.5 border-t border-[var(--glass-hairline)]">
            <label
              className="relative w-9 h-9 rounded-md overflow-hidden border border-[var(--control-border)] shrink-0 cursor-pointer"
              aria-label={`Custom color wheel for ${label}`}
            >
              <input
                type="color"
                value={isTransparent ? '#FFFFFF' : value}
                onChange={(e) => onChange(e.target.value.toUpperCase())}
                className="absolute -inset-2 w-14 h-14 cursor-pointer border-0 p-0"
              />
            </label>
            <div className="flex-1">
              <label htmlFor={hexId} className="sr-only">
                Hex code for {label}
              </label>
              <input
                id={hexId}
                type="text"
                value={hexDraft}
                onChange={(e) => commitHex(e.target.value)}
                placeholder="#0B0C0E"
                className="lg-control w-full h-9 px-2.5 text-[13px] font-mono"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
