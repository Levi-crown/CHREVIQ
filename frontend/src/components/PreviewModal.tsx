import { useEffect, useState } from 'react'
import { Check, Copy, Download, X } from 'lucide-react'
import type { QRConfig, QRPreviewResponse } from '../types'

interface PreviewModalProps {
  open: boolean
  onClose: () => void
  preview: QRPreviewResponse | null
  config: QRConfig
  onDownload: (format: 'png' | 'svg') => void
}

export function PreviewModal({
  open,
  onClose,
  preview,
  config,
  onDownload,
}: PreviewModalProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !preview) return null

  async function handleCopyPayload() {
    if (!preview) return
    try {
      await navigator.clipboard.writeText(preview.payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      <div
        className="lg-surface relative w-full max-w-lg p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="btn-secondary !w-11 !h-11 !p-0 absolute top-5 right-5 flex items-center justify-center cursor-pointer"
          aria-label="Close preview"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-[13px] font-mono text-[var(--p-muted)] mb-1">
          Your QR code
        </p>
        <h2
          id="preview-modal-title"
          className="font-display text-xl text-[var(--p-ink)] pr-14 truncate"
        >
          {preview.label}
        </h2>

        <div className="mt-5 flex justify-center">
          <div
            className={`lg-qr-frame w-72 h-72 sm:w-80 sm:h-80 p-4 flex items-center justify-center ${
              config.bg_color === 'transparent' ? 'checker-bg' : ''
            }`}
          >
            <div
              className="qr-svg-host w-full h-full rounded-lg overflow-hidden"
              dangerouslySetInnerHTML={{ __html: preview.svg }}
            />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="lg-tile py-2.5 px-2">
            <dt className="text-[13px] text-[var(--p-muted)]">Damage-proof</dt>
            <dd className="mt-0.5 text-sm font-mono font-medium text-[var(--p-ink)]">
              Level {preview.error_correction}
            </dd>
          </div>
          <div className="lg-tile py-2.5 px-2">
            <dt className="text-[13px] text-[var(--p-muted)]">Contrast</dt>
            <dd
              className={`mt-0.5 text-sm font-mono font-medium ${
                preview.contrast_ok
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {preview.contrast_ratio}:1
            </dd>
          </div>
          <div className="lg-tile py-2.5 px-2">
            <dt className="text-[13px] text-[var(--p-muted)]">Version</dt>
            <dd className="mt-0.5 text-sm font-mono font-medium text-[var(--p-ink)]">
              v{preview.version}
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[13px] font-medium text-[var(--p-muted)]">
              What’s inside
            </span>
            <button
              type="button"
              onClick={handleCopyPayload}
              className="text-[13px] font-medium text-[var(--p-action)] hover:underline inline-flex items-center gap-1.5 min-h-[32px] px-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied payload' : 'Copy payload'}
            </button>
          </div>
          <pre className="lg-control p-3 text-[13px] font-mono text-[var(--p-ink)] overflow-x-auto max-h-24 whitespace-pre-wrap break-all m-0">
            {preview.payload}
          </pre>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onDownload('png')}
            className="btn-primary flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={() => onDownload('svg')}
            className="btn-secondary flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download SVG</span>
          </button>
        </div>
      </div>
    </div>
  )
}
