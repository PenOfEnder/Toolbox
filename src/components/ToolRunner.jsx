import { useEffect, useRef, useState } from 'react'
import { defaults } from '../tools/index.js'
import { formatBytes, download } from '../lib/files.js'
import Icon from './Icon.jsx'

function OptionField({ opt, value, set }) {
  const id = `opt-${opt.id}`
  if (opt.kind === 'check') {
    return (
      <label htmlFor={id} className="flex items-center gap-2.5 cursor-pointer select-none">
        <input
          id={id}
          type="checkbox"
          checked={!!value}
          onChange={(e) => set(e.target.checked)}
          className="w-4 h-4 rounded-[3px] border border-hairline-strong accent-[var(--ink)]"
        />
        <span className="text-[14px] text-body">{opt.label}</span>
      </label>
    )
  }
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] text-mute mb-1.5">
        {opt.label}
      </label>
      {opt.kind === 'select' ? (
        <select
          id={id}
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-full h-9 px-2.5 rounded-[6px] border border-hairline bg-elevated text-ink text-[14px] focus:outline-none focus:border-ink"
        >
          {opt.options.map((o) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
      ) : opt.kind === 'range' ? (
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="range"
            min={opt.min}
            max={opt.max}
            step={opt.step}
            value={value}
            onChange={(e) => set(Number(e.target.value))}
            className="flex-1"
          />
          <span className="font-mono text-[13px] text-ink tabular-nums w-16 text-right">
            {value}
            {opt.unit || ''}
          </span>
        </div>
      ) : (
        <input
          id={id}
          type={opt.kind}
          min={opt.min}
          max={opt.max}
          placeholder={opt.placeholder}
          value={value}
          onChange={(e) => set(opt.kind === 'number' ? Number(e.target.value) : e.target.value)}
          className="w-full h-9 px-2.5 rounded-[6px] border border-hairline bg-elevated text-ink text-[14px] font-mono focus:outline-none focus:border-ink"
        />
      )}
    </div>
  )
}

export default function ToolRunner({ tool }) {
  const [files, setFiles] = useState([])
  const [text, setText] = useState('')
  const [opts, setOpts] = useState(() => defaults(tool))
  const [phase, setPhase] = useState('idle') // idle | working | done
  const [prog, setProg] = useState(0)
  const [outs, setOuts] = useState([])
  const [err, setErr] = useState('')
  const [drag, setDrag] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => () => outs.forEach((o) => o.url && URL.revokeObjectURL(o.url)), [outs])

  const visibleOpts = (tool.opts || []).filter(
    (o) =>
      !o.when ||
      (typeof o.when === 'function' ? o.when(opts) : Object.entries(o.when).every(([k, v]) => opts[k] === v))
  )
  const hasInput = tool.noInput || files.length > 0 || (tool.text && text.trim().length > 0)

  async function onPick(list) {
    const picked = [...list].filter((f) => acceptMatch(tool.accept, f))
    if (!picked.length) {
      setErr('Ese tipo de archivo no aplica a esta herramienta.')
      return
    }
    setErr('')
    setPhase('idle')
    setFiles(tool.multiple ? [...files, ...picked] : picked.slice(0, 1))
  }

  // Botón "Pegar desde el portapapeles": convierte lo copiado (imagen o texto)
  // en un archivo y lo carga, sin pasar por el selector del sistema.
  async function pasteClipboard() {
    setErr('')
    try {
      const cands = []
      if (navigator.clipboard.read) {
        let items = []
        try {
          items = await navigator.clipboard.read()
        } catch {
          // permiso denegado: se intenta solo texto más abajo
        }
        for (const item of items) {
          for (const type of item.types) {
            if (type.startsWith('image/')) {
              const blob = await item.getType(type)
              const ext = type.split('/')[1].replace('jpeg', 'jpg')
              cands.push(new File([blob], `pegado.${ext}`, { type }))
            } else if (type.startsWith('text/') || type === 'application/json') {
              const t = await (await item.getType(type)).text()
              if (t.trim()) cands.push(new File([t], 'pegado.txt', { type: 'text/plain' }))
            }
          }
        }
      }
      if (!cands.length && navigator.clipboard.readText) {
        const t = await navigator.clipboard.readText()
        if (t.trim()) cands.push(new File([t], 'pegado.txt', { type: 'text/plain' }))
      }
      const pick = cands.find((c) => acceptMatch(tool.accept, c)) || cands[0]
      if (!pick) {
        setErr('El portapapeles está vacío o no contiene imagen ni texto. También puedes arrastrar un archivo.')
        return
      }
      if (tool.text && pick.type.startsWith('text/')) {
        setText(await pick.text())
        return
      }
      onPick([pick])
    } catch (e) {
      setErr(`No se pudo leer el portapapeles: ${e?.message || e}`)
    }
  }

  async function pasteText() {
    setErr('')
    try {
      const t = await navigator.clipboard.readText()
      if (!t.trim()) {
        setErr('El portapapeles no tiene texto.')
        return
      }
      setText(t)
    } catch (e) {
      setErr(`No se pudo leer el portapapeles: ${e?.message || e}`)
    }
  }

  async function onRun() {
    setErr('')
    setPhase('working')
    setProg(0)
    outs.forEach((o) => o.url && URL.revokeObjectURL(o.url))
    setOuts([])
    try {
      const inputs = tool.noInput
        ? []
        : tool.text && text.trim()
          ? [new File([text], 'pegado.txt', { type: 'text/plain' })]
          : tool.multiple
            ? files
            : files.slice(0, 1)
      if (!inputs.length && !tool.noInput) throw new Error('Carga un archivo o escribe un contenido primero.')

      const result = await tool.run(inputs, opts, setProg)
      setOuts(
        result.map((r) => ({
          ...r,
          url: r.text ? null : URL.createObjectURL(r.blob),
        }))
      )
      setProg(1)
      setPhase('done')
    } catch (e) {
      setErr(e?.message || String(e))
      setPhase('idle')
    }
  }

  function downloadAll() {
    outs.forEach((o, i) => setTimeout(() => download(o.blob, o.name), i * 250))
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] items-start">
      {/* ------------------------------ entrada ------------------------------ */}
      <div className="bg-elevated border border-hairline rounded-xl overflow-hidden">
        {tool.accept && (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              onPick(e.dataTransfer.files)
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
            className={`px-6 py-12 text-center cursor-pointer transition-colors ${
              drag ? 'bg-soft' : 'hover:bg-soft'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={tool.accept}
              multiple={tool.multiple}
              className="hidden"
              onChange={(e) => {
                onPick(e.target.files)
                e.target.value = ''
              }}
            />
            <span className="w-11 h-11 mx-auto grid place-items-center rounded-full border border-hairline bg-canvas text-ink">
              <Icon name="upload" className="w-5 h-5" />
            </span>
            <p className="mt-4 text-[15px] text-ink font-medium">
              {files.length
                ? `${files.length} archivo${files.length > 1 ? 's' : ''} cargado${files.length > 1 ? 's' : ''}`
                : 'Arrastra aquí o haz clic para elegir'}
            </p>
            <p className="mt-1.5 text-[13px] text-mute">
              {tool.multiple ? 'Puedes agregar varios archivos' : 'Un archivo por vez'}
              {' · '}
              procesado en tu equipo
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                pasteClipboard()
              }}
              className="mt-4 inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-hairline bg-canvas text-[13px] text-ink hover:bg-soft transition-colors"
            >
              <Icon name="pegar" className="w-3.5 h-3.5" />
              Pegar desde el portapapeles
            </button>
          </div>
        )}

        {!tool.accept && (
          <div className="px-6 py-12 text-center">
            <span className="w-11 h-11 mx-auto grid place-items-center rounded-full border border-hairline bg-canvas text-ink">
              <Icon name={tool.icon || 'zap'} className="w-5 h-5" />
            </span>
            <p className="mt-4 text-[15px] text-ink font-medium">{tool.name}</p>
            <p className="mt-1.5 text-[13px] text-mute max-w-sm mx-auto">
              {tool.inputHint || 'Sin archivos: la herramienta se ejecuta directamente.'}
            </p>
          </div>
        )}

        {files.length > 0 && (
          <ul className="divide-y divide-hairline border-t border-hairline">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">{f.name}</span>
                  <span className="font-mono text-[12px] text-mute">{formatBytes(f.size)}</span>
                </span>
                <button
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  aria-label={`Quitar ${f.name}`}
                  className="w-7 h-7 grid place-items-center rounded-[6px] border border-hairline text-mute hover:text-error hover:border-error transition-colors"
                >
                  <Icon name="x" className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {tool.text && (
          <div className="border-t border-hairline p-5">
            <div className="flex items-center justify-between gap-3 mb-2">
              <label className="block text-[13px] text-mute">{tool.textLabel || 'Texto'}</label>
              <button
                type="button"
                onClick={pasteText}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-hairline text-[12px] text-ink hover:bg-soft transition-colors shrink-0"
              >
                <Icon name="pegar" className="w-3.5 h-3.5" />
                Pegar desde el portapapeles
              </button>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={tool.multiple ? 6 : 8}
              spellCheck={false}
              placeholder="Pega aquí el contenido…"
              className="w-full rounded-[6px] border border-hairline bg-canvas text-ink font-mono text-[13px] leading-5 p-3 resize-y focus:outline-none focus:border-ink"
            />
          </div>
        )}

        {phase === 'working' && (
          <div className="border-t border-hairline px-5 py-4">
            <div className="flex items-center justify-between text-[13px] text-mute mb-2">
              <span>Procesando…</span>
              <span className="font-mono tabular-nums">
                {prog > 0 ? `${Math.round(prog * 100)}%` : 'cargando motor'}
              </span>
            </div>
            <div className="h-0.5 w-full bg-hairline rounded-full overflow-hidden">
              <div className="progressbar w-full" style={{ width: `${Math.max(2, prog * 100)}%` }} />
            </div>
          </div>
        )}

        {err && (
          <div className="border-t border-hairline px-5 py-4 bg-[var(--error)]/5">
            <p className="text-[14px] text-error">{err}</p>
          </div>
        )}

        {outs.length > 0 && (
          <div className="border-t border-hairline">
            {outs.length > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-b border-hairline">
                <span className="text-[13px] text-mute">{outs.length} archivos generados</span>
                <button
                  onClick={downloadAll}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[6px] bg-ink text-canvas text-[13px] font-medium hover:opacity-90 transition-opacity"
                >
                  <Icon name="download" className="w-3.5 h-3.5" />
                  Descargar todo
                </button>
              </div>
            )}
            <ul className="divide-y divide-hairline">
              {outs.map((o, i) => (
                <li key={i} className="flex items-center gap-4 px-5 py-4">
                  {o.url && o.blob.type.startsWith('image/') ? (
                    <img
                      src={o.url}
                      alt=""
                      className="w-14 h-14 object-contain rounded-[6px] border border-hairline checker shrink-0"
                    />
                  ) : (
                    <span className="w-14 h-14 grid place-items-center rounded-[6px] border border-hairline bg-soft text-ink font-mono text-[11px] shrink-0">
                      {o.name.split('.').pop().slice(0, 4).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink">{o.name}</span>
                    <span className="font-mono text-[12px] text-mute">
                      {formatBytes(o.blob.size)}
                      {o.before ? ` · antes ${formatBytes(o.before)}` : ''}
                      {o.before && o.blob.size < o.before
                        ? ` · −${Math.round((1 - o.blob.size / o.before) * 100)}%`
                        : ''}
                    </span>
                    {o.text && (
                      <code className="mt-1.5 block truncate font-mono text-[12px] text-link">
                        {o.text}
                      </code>
                    )}
                  </span>
                  <button
                    onClick={() => download(o.blob, o.name)}
                    aria-label={`Descargar ${o.name}`}
                    className="w-9 h-9 grid place-items-center rounded-full border border-hairline bg-canvas text-ink hover:bg-ink hover:text-canvas transition-colors shrink-0"
                  >
                    <Icon name="download" className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ------------------------------ opciones ----------------------------- */}
      <aside className="bg-elevated border border-hairline rounded-xl p-6 lg:sticky lg:top-20">
        <h2 className="t-eyebrow">Ajustes</h2>
        <div className="mt-5 space-y-5">
          {visibleOpts.length ? (
            visibleOpts.map((o) => (
              <OptionField key={o.id} opt={o} value={opts[o.id]} set={(v) => setOpts({ ...opts, [o.id]: v })} />
            ))
          ) : (
            <p className="text-[14px] text-mute">Sin ajustes: la conversión es directa.</p>
          )}
        </div>
        <button
          onClick={onRun}
          disabled={phase === 'working' || !hasInput}
          className="mt-7 w-full inline-flex items-center justify-center gap-2 h-10 rounded-full bg-ink text-canvas text-[15px] font-medium disabled:opacity-35 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          {phase === 'working' ? 'Procesando…' : 'Convertir'}
        </button>
        <p className="mt-4 flex items-start gap-2 text-[12px] leading-4 text-mute">
          <Icon name="lock" className="w-3.5 h-3.5 mt-px shrink-0" />
          <span>El archivo se procesa en tu navegador y no se envía a ningún servidor.</span>
        </p>
      </aside>
    </div>
  )
}

function acceptMatch(accept, file) {
  if (!accept || accept === '*/*') return true
  const specs = accept.split(',').map((s) => s.trim().toLowerCase())
  const name = file.name.toLowerCase()
  const type = (file.type || '').toLowerCase()
  return specs.some((s) => {
    if (s.startsWith('.')) return name.endsWith(s)
    if (s.endsWith('/*')) return type.startsWith(s.slice(0, -1))
    return type === s
  })
}
