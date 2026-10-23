import { useEffect, useMemo, useRef, useState } from 'react'
import { TOOLS, catOf } from '../tools/index.js'
import Icon from './Icon.jsx'

export default function CommandPalette({ open, onClose }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const inputRef = useRef(null)

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return TOOLS
    return TOOLS.filter((x) =>
      `${x.name} ${x.desc} ${catOf(x.cat).label}`.toLowerCase().includes(t)
    )
  }, [q])

  useEffect(() => {
    if (open) {
      setQ('')
      setSel(0)
      const id = setTimeout(() => inputRef.current?.focus(), 20)
      return () => clearTimeout(id)
    }
  }, [open])

  useEffect(() => setSel(0), [q])

  if (!open) return null

  const pick = (tool) => {
    window.location.hash = `/t/${tool.slug}`
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buscar herramienta"
    >
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-[520px] rounded-xl bg-elevated border border-hairline shadow-float overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 border-b border-hairline">
          <Icon name="search" className="w-4 h-4 text-mute" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSel((s) => Math.min(results.length - 1, s + 1))
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSel((s) => Math.max(0, s - 1))
              }
              if (e.key === 'Enter' && results[sel]) pick(results[sel])
            }}
            placeholder="Buscar herramienta…"
            className="flex-1 h-12 bg-transparent text-[15px] text-ink placeholder:text-faint focus:outline-none"
          />
          <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-soft text-faint border border-hairline">
            esc
          </kbd>
        </div>

        <ul className="max-h-[52vh] overflow-y-auto py-1.5">
          {results.map((t, i) => {
            const cat = catOf(t.cat)
            return (
              <li key={t.slug}>
                <button
                  onMouseEnter={() => setSel(i)}
                  onClick={() => pick(t)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    i === sel ? 'bg-soft' : ''
                  }`}
                >
                  <span className="w-7 h-7 grid place-items-center rounded-[6px] border border-hairline bg-canvas text-ink shrink-0">
                    <Icon name={cat.icon} className="w-3.5 h-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink">{t.name}</span>
                    <span className="block truncate text-[12px] text-mute">{t.desc}</span>
                  </span>
                  <span className="t-eyebrow shrink-0">{cat.label}</span>
                </button>
              </li>
            )
          })}
          {!results.length && (
            <li className="px-4 py-8 text-center text-[14px] text-mute">
              Ninguna herramienta coincide con «{q}».
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
