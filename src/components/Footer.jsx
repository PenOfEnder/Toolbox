import { Logo } from './Nav.jsx'

export default function Footer() {
  return (
    <footer className="border-t border-hairline mt-24">
      <div className="mx-auto max-w-[1200px] px-6 py-16 grid gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Logo className="w-6 h-6" />
            <span className="t-label text-[15px] text-ink">RaccoonToolbox</span>
          </div>
          <p className="mt-4 max-w-[42ch] text-[14px] leading-5 text-body">
            Herramientas de conversión que corren en tu propio navegador. Sin servidor,
            sin telemetría y sin cuenta.
          </p>
        </div>
        <div>
          <h4 className="t-eyebrow">Motor</h4>
          <ul className="mt-4 space-y-2 text-[14px] text-body">
            <li>FFmpeg compilado a WebAssembly</li>
            <li>pdf-lib y PDF.js</li>
            <li>Canvas y Web Crypto nativos</li>
          </ul>
        </div>
        <div>
          <h4 className="t-eyebrow">Límites</h4>
          <ul className="mt-4 space-y-2 text-[14px] text-body">
            <li>Procesado local: depende de tu RAM</li>
            <li>Archivos de ~2 GB como tope práctico</li>
            <li>Sin cola, sin esperas</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-hairline">
        <div className="mx-auto max-w-[1200px] px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-[13px] text-mute">
          <span>Hecho en Guatemala. Gratis para siempre.</span>
          <span className="font-mono">v1.0 · procesamiento 100% local</span>
        </div>
      </div>
    </footer>
  )
}
