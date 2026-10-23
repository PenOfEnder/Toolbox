import Icon from './Icon.jsx'

const SENALES = [
  {
    t: 'Sube gratis, paga para descargar',
    d: 'Te dejan convertir sin problema y recién al tocar «Descargar» aparece el muro de pago. Es el patrón más común: el trabajo ya lo hiciste, así que ceden.',
  },
  {
    t: 'Cuenta obligatoria después de subir',
    d: 'Piden registro o inicio de sesión justo cuando tu archivo ya está en su servidor. Si no aceptas, no lo descargas.',
  },
  {
    t: 'Suscripción con prueba automática',
    d: 'Ofrecen «7 días gratis» y piden tarjeta desde el primer paso. Si olvidas cancelar, cobran sin avisar.',
  },
  {
    t: 'Marca de agua en el resultado',
    d: 'El archivo sale con un texto o logo encima, y eliminarlo solo se puede pagando.',
  },
  {
    t: 'Límite inventado por archivo',
    d: '«Gratis hasta 5 MB» sin razón técnica. La limitación no es de la tecnología, es de su modelo de negocio.',
  },
  {
    t: 'Botón de descarga falso',
    d: 'Descargas que abren pestañas, piden instalar una extensión o redirigen a publicidad antes de entregar el archivo.',
  },
  {
    t: 'Conversión lenta a propósito',
    d: 'Una cola artificial que dura minutos de más, con un botón de «turbo» de pago al lado.',
  },
  {
    t: 'Tus archivos quedan alojados',
    d: 'El archivo se sube y se guarda varios días en su infraestructura, aunque nunca lo pidas. Ahí es donde pagan ancho de banda.',
  },
]

const TABLA = [
  ['Dónde ocurre la conversión', 'En sus servidores', 'En tu navegador'],
  ['Costo por archivo', 'Pago, moneda o suscripción', 'Q0'],
  ['Tu archivo', 'Se sube y se almacena', 'Nunca sale de tu equipo'],
  ['Límite de tamaño', 'El que ellos decidan', 'La RAM de tu máquina'],
  ['Cuenta necesaria', 'Casi siempre', 'Ninguna'],
  ['Marca de agua', 'Frecuente', 'Ninguna'],
  ['Velocidad', 'Su cola compartida', 'Tu propio hardware'],
  ['Qué gana el sitio', 'Tu tarjeta o tus datos', 'Nada — no hay negocio'],
]

export default function Privacy() {
  return (
    <div>
      <section className="border-b border-hairline">
        <div className="mx-auto max-w-[1200px] px-6 pt-20 pb-16">
          <p className="t-eyebrow mb-5">Por qué esto es gratis</p>
          <h1 className="t-h-lg text-[34px] sm:text-[42px] max-w-[20ch]">
            Cómo reconocer un conversor que te va a cobrar.
          </h1>
          <p className="mt-6 max-w-[64ch] text-[16px] leading-7 text-body">
            La mayoría de los conversores de archivos gratuitos no lo son. Este es el
            modelo: te dejan subir, hacen la conversión en su servidor —que cuesta
            dinero real por cada gigabyte— y luego te cobran para entregar el resultado.
            Aquí están las señales, sin nombrar a nadie porque el patrón es lo que importa.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <h2 className="t-eyebrow mb-6">Ocho señales de alerta</h2>
        <div className="grid gap-px bg-hairline border border-hairline rounded-xl overflow-hidden sm:grid-cols-2">
          {SENALES.map((s, i) => (
            <div key={s.t} className="bg-elevated p-6">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[12px] text-faint">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="t-h-md text-[16px]">{s.t}</h3>
              </div>
              <p className="mt-2.5 text-[14px] leading-5 text-body">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 pb-16">
        <h2 className="t-eyebrow mb-6">La diferencia de fondo</h2>
        <div className="border border-hairline rounded-xl overflow-hidden bg-elevated">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-hairline">
                <th className="px-5 py-3.5 t-eyebrow">Criterio</th>
                <th className="px-5 py-3.5 t-eyebrow">Conversor con muro de pago</th>
                <th className="px-5 py-3.5 t-eyebrow">RaccoonToolbox</th>
              </tr>
            </thead>
            <tbody>
              {TABLA.map(([k, a, b]) => (
                <tr key={k} className="border-b border-hairline last:border-0">
                  <td className="px-5 py-3.5 text-[14px] text-body align-top">{k}</td>
                  <td className="px-5 py-3.5 text-[14px] text-mute align-top">{a}</td>
                  <td className="px-5 py-3.5 text-[14px] text-ink font-medium align-top">
                    <span className="inline-flex items-start gap-2">
                      <Icon name="check" className="w-4 h-4 mt-0.5 text-link shrink-0" />
                      {b}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-10 border border-hairline rounded-xl bg-soft p-7 max-w-[74ch]">
          <h3 className="t-h-md text-[18px]">Entonces, ¿cuál es el truco?</h3>
          <p className="mt-3 text-[15px] leading-6 text-body">
            No hay truco: el modelo es opuesto. Un conversor online necesita servidores,
            almacenamiento temporal y ancho de banda, y eso se paga de alguna forma —
            casi siempre con tu tarjeta o con tus archivos. Aquí la conversión corre en
            tu propio navegador con WebAssembly, así que el costo marginal por archivo es
            cero y no hay nada que monetizar. El límite práctico no lo pone una empresa:
            lo pone la memoria de tu equipo.
          </p>
          <p className="mt-4 text-[15px] leading-6 text-body">
            Si una herramienta online te parece imprescindible, revisa su política de
            retención antes de subir algo con datos sensibles: muchos guardan las
            subidas varios días por defecto.
          </p>
        </div>

        <div className="mt-10">
          <a
            href="#/"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-ink text-canvas text-[15px] font-medium hover:opacity-90 transition-opacity"
          >
            <Icon name="back" className="w-4 h-4" />
            Ver las herramientas
          </a>
        </div>
      </section>
    </div>
  )
}
