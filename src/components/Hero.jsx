import { TOOLS } from '../tools/index.js'

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-hairline">
      <div className="mesh" />
      <div className="relative mx-auto max-w-[1200px] px-6 pt-24 pb-20 md:pt-32 md:pb-28">
        <p className="t-eyebrow mb-5">Sin servidor · Sin cuentas · Sin límites</p>
        <h1 className="t-display text-[40px] sm:text-[52px] md:text-[64px] max-w-[15ch]">
          Convierte tus archivos sin subirlos.
        </h1>
        <p className="mt-6 max-w-[62ch] text-[17px] leading-7 text-body">
          Todo ocurre dentro de tu navegador con WebAssembly. Tus archivos nunca viajan
          por la red, no hay cola, no hay marca de agua y no hay versión de prueba que
          te cobre al final.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-3">
          <a
            href="#/t/imagen-formato"
            className="inline-flex items-center h-10 px-4 rounded-full bg-ink text-canvas text-[15px] font-medium hover:opacity-90 transition-opacity"
          >
            Empezar a convertir
          </a>
          <a
            href="#/evita"
            className="inline-flex items-center h-10 px-4 rounded-full bg-elevated border border-hairline text-ink text-[15px] font-medium hover:border-hairline-strong transition-colors"
          >
            Por qué esto es gratis
          </a>
        </div>

        <dl className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-px bg-hairline border border-hairline rounded-xl overflow-hidden">
          {[
            ['Herramientas', String(TOOLS.length)],
            ['Archivos subidos', '0'],
            ['Cuentas necesarias', '0'],
            ['Costo mensual', 'Q0'],
          ].map(([k, v]) => (
            <div key={k} className="bg-canvas px-5 py-5">
              <dd className="t-h-md text-[26px]">{v}</dd>
              <dt className="mt-1 text-[13px] text-mute">{k}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
