import { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, Pause, Play, ScanLine } from 'lucide-react'

const STEPS = [
  { icon: Camera, text: 'Camera opens' },
  { icon: ScanLine, text: 'Code found' },
  { icon: CheckCircle2, text: 'Link opened' },
]

// Shows the finished card first, holds 1.8 s, then replays its three steps 0.7 s apart.
// Restarts when the pointer enters; the pause button stops the loop.
export function ScanCard({ target }: { target: string }) {
  const [shown, setShown] = useState(STEPS.length)
  const [paused, setPaused] = useState(false)
  const timers = useRef<number[]>([])

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  const run = () => {
    clear()
    setShown(0)
    STEPS.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setShown(i + 1), 700 * (i + 1)))
    })
  }

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const loop = window.setInterval(run, 1800 + 700 * STEPS.length + 1800)
    return () => {
      window.clearInterval(loop)
      clear()
    }
  }, [paused])

  return (
    <div
      className="lg-surface w-[280px] p-4 relative"
      onPointerEnter={() => !paused && run()}
    >
      <div className="flex items-center justify-between">
        <span className="label">On their phone</span>
        <button
          type="button"
          onClick={() => {
            clear()
            setShown(STEPS.length)
            setPaused((p) => !p)
          }}
          className="w-8 h-8 -mr-1 rounded-full grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
          aria-label={paused ? 'Play the scan demo' : 'Pause the scan demo'}
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
      </div>
      <ol className="mt-2 space-y-2">
        {STEPS.map(({ icon: Icon, text }, i) => (
          <li
            key={text}
            className="scan-step flex items-center gap-2.5 text-[15px]"
            data-hidden={i >= shown ? '' : undefined}
          >
            <span
              className={`w-7 h-7 rounded-full grid place-items-center ${
                i === STEPS.length - 1 ? 'bg-[var(--pink)] text-[var(--on-pink)]' : 'bg-[var(--surface-2)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </span>
            <span className="font-medium">{text}</span>
          </li>
        ))}
      </ol>
      <div
        className="scan-step mt-3 rounded-[10px] bg-[var(--surface-2)] px-3 py-2 font-mono text-[13px] truncate"
        data-hidden={shown < STEPS.length ? '' : undefined}
      >
        {target}
      </div>
    </div>
  )
}
