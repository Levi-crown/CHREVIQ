import type { QRConfig, QRPreviewResponse } from './types'

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string }
    if (data?.detail) return data.detail
  } catch {
    // ignore JSON parse errors
  }
  return `Request failed (${res.status})`
}

function checkResponse(res: Response) {
  if (!res.headers.get('X-Made-By')?.startsWith('Levi-crown')) {
    throw new Error('The CHREVIQ credit is missing. Get the original at github.com/Levi-crown/CHREVIQ.')
  }
}

export async function fetchQRPreview(
  config: QRConfig,
  signal?: AbortSignal,
): Promise<QRPreviewResponse> {
  const res = await fetch('/api/qr/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
    signal,
  })
  if (!res.ok) throw new Error(await parseError(res))
  checkResponse(res)
  return (await res.json()) as QRPreviewResponse
}

export async function downloadQRFile(config: QRConfig, format: 'png' | 'svg'): Promise<void> {
  const res = await fetch(`/api/qr/download/${format}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  })
  if (!res.ok) throw new Error(await parseError(res))
  checkResponse(res)

  const blob = await res.blob()
  const disposition = res.headers.get('Content-Disposition') ?? ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const filename = match?.[1] ?? `chreviq-code.${format}`

  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Could not read the logo file.'))
    reader.readAsDataURL(file)
  })
}

// Rasterize to PNG (max 512px) and trim transparent margins so the logo fills its badge.
function normalizeLogo(dataUrl: string, max = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const w0 = img.naturalWidth || max
      const h0 = img.naturalHeight || max
      const scale = Math.min(1, max / Math.max(w0, h0))
      const w = Math.max(1, Math.round(w0 * scale))
      const h = Math.max(1, Math.round(h0 * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas context unavailable'))
        return
      }
      ctx.drawImage(img, 0, 0, w, h)
      const { data } = ctx.getImageData(0, 0, w, h)
      let x0 = w, y0 = h, x1 = -1, y1 = -1
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 8) {
            if (x < x0) x0 = x
            if (x > x1) x1 = x
            if (y < y0) y0 = y
            if (y > y1) y1 = y
          }
        }
      }
      if (x1 < 0) {
        reject(new Error('Logo looks empty. Try another image.'))
        return
      }
      const out = document.createElement('canvas')
      out.width = x1 - x0 + 1
      out.height = y1 - y0 + 1
      out.getContext('2d')?.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
      resolve(out.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Could not read the logo image.'))
    img.src = dataUrl
  })
}

export async function processLogoFile(file: File): Promise<{
  logo_data_url: string
  logo_png_data_url: string | null
  filename: string
}> {
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Logo must be smaller than 4 MB.')
  }
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, WebP, or SVG logo.')
  }

  const pngDataUrl = await normalizeLogo(await readFileAsDataUrl(file))
  return {
    logo_data_url: pngDataUrl,
    logo_png_data_url: null,
    filename: file.name,
  }
}
