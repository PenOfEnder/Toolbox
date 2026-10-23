import {
  mergePdfs,
  splitPdf,
  pdfToImages,
  rotatePdf,
  removePages,
  watermarkPdf,
  numberPdfPages,
  insertImageInPdf,
  pdfToMarkdown,
  comparePdfs,
  extractPages,
  sortPages,
  cropPdf,
  overlayPdfs,
  compressPdf,
  flattenPdf,
  extractPdfImages,
  imagesToPdf,
} from '../lib/pdf.js'
import { ocrPdf } from '../lib/ocr.js'
import { baseName } from '../lib/files.js'

const PDF_ACCEPT = 'application/pdf,.pdf'

const POSITIONS_WM = [
  { v: 'diagonal', l: 'Diagonal centrada' },
  { v: 'centro', l: 'Centro' },
  { v: 'sup-izq', l: 'Superior izquierda' },
  { v: 'sup-der', l: 'Superior derecha' },
  { v: 'inf-izq', l: 'Inferior izquierda' },
  { v: 'inf-der', l: 'Inferior derecha' },
]

export const pdfTools = [
  {
    slug: 'pdf-unir',
    name: 'Unir PDFs',
    desc: 'Combina varios documentos en uno solo, respetando el orden en que los cargues.',
    cat: 'pdf',
    accept: 'application/pdf,.pdf',
    multiple: true,
    opts: [],
    async run(files, _o, p) {
      const blob = await mergePdfs(files)
      p?.(1)
      return [{ name: 'documentos-unidos.pdf', blob, before: files.reduce((s, f) => s + f.size, 0) }]
    },
  },

  {
    slug: 'pdf-dividir',
    name: 'Dividir PDF',
    desc: 'Separa un documento en páginas sueltas o en los rangos que indiques.',
    cat: 'pdf',
    accept: 'application/pdf,.pdf',
    multiple: false,
    opts: [
      {
        kind: 'select',
        id: 'mode',
        label: 'Modo',
        def: 'pages',
        options: [
          { v: 'pages', l: 'Un archivo por página' },
          { v: 'ranges', l: 'Rangos personalizados' },
        ],
      },
      { kind: 'text', id: 'ranges', label: 'Rangos (ej: 1-3,5,8-)', def: '', placeholder: '1-3,5,8-', when: { mode: 'ranges' } },
    ],
    async run([f], o, p) {
      const parts = await splitPdf(f, o.mode, o.ranges)
      p?.(1)
      return parts.map((r) => ({ ...r, before: f.size }))
    },
  },

  {
    slug: 'pdf-imagenes',
    name: 'PDF a imágenes',
    desc: 'Renderiza cada página del PDF como PNG o JPEG.',
    cat: 'pdf',
    accept: 'application/pdf,.pdf',
    multiple: false,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'png', options: [{ v: 'png', l: 'PNG (con transparencia)' }, { v: 'jpg', l: 'JPEG (fondo blanco)' }] },
      { kind: 'select', id: 'scale', label: 'Resolución', def: '2', options: [{ v: '1', l: '72 ppp — pantalla' }, { v: '2', l: '144 ppp — doble' }, { v: '3', l: '216 ppp — triple' }, { v: '4', l: '288 ppp — alta' }] },
    ],
    async run([f], o, p) {
      const pages = await pdfToImages(f, { scale: Number(o.scale), format: o.format })
      p?.(1)
      const stem = baseName(f.name)
      return pages.map((r) => ({ name: `${stem}-${r.name}`, blob: r.blob }))
    },
  },

  {
    slug: 'pdf-rotar',
    name: 'Rotar PDF',
    desc: 'Gira todas las páginas o solo las que indiques, sin perder calidad.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      {
        kind: 'select',
        id: 'angle',
        label: 'Giro',
        def: '90',
        options: [
          { v: '90', l: '90° horario' },
          { v: '180', l: '180°' },
          { v: '270', l: '270° horario' },
        ],
      },
      { kind: 'text', id: 'ranges', label: 'Páginas (ej: 1-3,5; vacío = todas)', def: '', placeholder: 'vacío = todas' },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await rotatePdf(f, o.angle, o.ranges)
        out.push({ name: `${baseName(f.name)}-rotado.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-eliminar',
    name: 'Eliminar páginas',
    desc: 'Quita las páginas que indiques y conserva el resto en un solo PDF.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: false,
    opts: [{ kind: 'text', id: 'ranges', label: 'Páginas a eliminar (ej: 2,4,6-8)', def: '', placeholder: '2,4,6-8' }],
    async run([f], o, p) {
      const blob = await removePages(f, o.ranges)
      p?.(1)
      return [{ name: `${baseName(f.name)}-sin-paginas.pdf`, blob, before: f.size }]
    },
  },

  {
    slug: 'pdf-marca-agua',
    name: 'Marca de agua (PDF)',
    desc: 'Pone un texto sobre cada página con la opacidad, tamaño y posición que elijas.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      { kind: 'text', id: 'text', label: 'Texto', def: 'CONFIDENCIAL', placeholder: 'CONFIDENCIAL' },
      { kind: 'range', id: 'size', label: 'Tamaño', min: 10, max: 96, step: 1, def: 36, unit: 'pt' },
      { kind: 'range', id: 'opacity', label: 'Opacidad', min: 5, max: 100, step: 1, def: 25, unit: '%' },
      { kind: 'select', id: 'position', label: 'Posición', def: 'diagonal', options: POSITIONS_WM },
      { kind: 'select', id: 'color', label: 'Color', def: 'gris', options: [{ v: 'gris', l: 'Gris' }, { v: 'negro', l: 'Negro' }, { v: 'blanco', l: 'Blanco' }] },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await watermarkPdf(f, o)
        out.push({ name: `${baseName(f.name)}-marcado.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-numeros',
    name: 'Números de página',
    desc: 'Añade la numeración en la posición y formato que prefieras.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      { kind: 'text', id: 'format', label: 'Formato ({n} = número, {total} = total)', def: '{n} de {total}', placeholder: '{n} de {total}' },
      { kind: 'range', id: 'size', label: 'Tamaño', min: 6, max: 30, step: 1, def: 10, unit: 'pt' },
      {
        kind: 'select',
        id: 'position',
        label: 'Posición',
        def: 'bottom-center',
        options: [
          { v: 'bottom-center', l: 'Abajo al centro' },
          { v: 'bottom-right', l: 'Abajo a la derecha' },
          { v: 'bottom-left', l: 'Abajo a la izquierda' },
          { v: 'top-center', l: 'Arriba al centro' },
          { v: 'top-right', l: 'Arriba a la derecha' },
          { v: 'top-left', l: 'Arriba a la izquierda' },
        ],
      },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await numberPdfPages(f, o)
        out.push({ name: `${baseName(f.name)}-numerado.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-insertar',
    name: 'Insertar imagen en PDF',
    desc: 'Pega un logo, sello o firma sobre un PDF: elige página, posición y tamaño.',
    cat: 'pdf',
    accept: 'application/pdf,.pdf,image/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'position', label: 'Posición', def: 'inf-der', options: POSITIONS_WM.filter((p) => p.v !== 'diagonal') },
      { kind: 'range', id: 'widthPct', label: 'Ancho de la imagen', min: 5, max: 100, step: 1, def: 25, unit: '% del ancho' },
      { kind: 'range', id: 'opacity', label: 'Opacidad', min: 10, max: 100, step: 1, def: 100, unit: '%' },
      { kind: 'number', id: 'page', label: 'Página (0 = todas)', min: 0, max: 9999, def: 1 },
    ],
    async run(files, o, p) {
      const pdfs = files.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      const imgs = files.filter((f) => !pdfs.includes(f))
      if (!pdfs.length) throw new Error('Carga al menos un PDF.')
      if (imgs.length !== 1) throw new Error('Carga exactamente una imagen (el logo, sello o firma).')
      const out = []
      for (let i = 0; i < pdfs.length; i++) {
        const blob = await insertImageInPdf(pdfs[i], imgs[0], o)
        out.push({ name: `${baseName(pdfs[i].name)}-con-imagen.pdf`, blob, before: pdfs[i].size })
        p?.((i + 1) / pdfs.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-ocr',
    name: 'OCR de PDF (texto seleccionable)',
    desc: 'Reconoce el texto de PDF escaneados con Tesseract y añade una capa invisible para buscar y copiar.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: false,
    opts: [
      {
        kind: 'select',
        id: 'lang',
        label: 'Idioma del documento',
        def: 'spa',
        options: [
          { v: 'spa', l: 'Español' },
          { v: 'eng', l: 'Inglés' },
          { v: 'both', l: 'Español + inglés' },
        ],
      },
      { kind: 'range', id: 'minConf', label: 'Ignorar palabras con confianza bajo', min: 0, max: 95, step: 5, def: 50, unit: '%' },
    ],
    async run([f], o, p) {
      const langs = o.lang === 'both' ? ['spa', 'eng'] : o.lang
      const blob = await ocrPdf(f, { langs, minConf: o.minConf }, p)
      p?.(1)
      return [{ name: `${baseName(f.name)}-ocr.pdf`, blob, before: f.size }]
    },
  },

  {
    slug: 'pdf-markdown',
    name: 'PDF a Markdown',
    desc: 'Extrae el texto estructurado (títulos y listas por el tamaño de letra) a un archivo .md. Sin IA ni servidor.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [],
    async run(files, _o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const md = await pdfToMarkdown(f)
        out.push({ name: `${baseName(f.name)}.md`, blob: new Blob([md], { type: 'text/markdown' }), text: md.trim().split('\n')[0]?.slice(0, 80) })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-comparar',
    name: 'Comparar PDFs',
    desc: 'Compara dos versiones página por página y marca en rojo lo que cambió.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [],
    async run(files, o, p) {
      if (files.length !== 2) throw new Error('Carga exactamente dos PDF: la versión A y la versión B.')
      const { diffs, report } = await comparePdfs(files[0], files[1], p)
      p?.(1)
      return [
        ...diffs.map((d) => ({ ...d, text: 'página con diferencias' })),
        { name: 'resumen.txt', blob: new Blob([report], { type: 'text/plain' }), text: report.replace(/\n/g, ' · ') },
      ]
    },
  },

  {
    slug: 'pdf-extraer',
    name: 'Extraer páginas',
    desc: 'Copia las páginas que elijas a un PDF nuevo, dejando el original intacto.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: false,
    opts: [{ kind: 'text', id: 'ranges', label: 'Páginas a extraer (ej: 1-3,5)', def: '', placeholder: '1-3,5' }],
    async run([f], o, p) {
      const blob = await extractPages(f, o.ranges)
      p?.(1)
      return [{ name: `${baseName(f.name)}-paginas.pdf`, blob, before: f.size }]
    },
  },

  {
    slug: 'pdf-ordenar',
    name: 'Ordenar páginas',
    desc: 'Reordena las páginas con el orden que escribas; las no listadas quedan fuera.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: false,
    opts: [
      {
        kind: 'text',
        id: 'order',
        label: 'Nuevo orden (ej: 3,1,2 · 6-1 invierte)',
        def: '',
        placeholder: '3,1,2 o 6-1',
      },
    ],
    async run([f], o, p) {
      const blob = await sortPages(f, o.order)
      p?.(1)
      return [{ name: `${baseName(f.name)}-ordenado.pdf`, blob, before: f.size }]
    },
  },

  {
    slug: 'pdf-recortar',
    name: 'Recortar PDF',
    desc: 'Quita sobrantes recortando todas las páginas los milímetros que indiques por lado.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      { kind: 'number', id: 'top', label: 'Margen superior (mm)', min: 0, max: 500, def: 0 },
      { kind: 'number', id: 'right', label: 'Margen derecho (mm)', min: 0, max: 500, def: 0 },
      { kind: 'number', id: 'bottom', label: 'Margen inferior (mm)', min: 0, max: 500, def: 0 },
      { kind: 'number', id: 'left', label: 'Margen izquierdo (mm)', min: 0, max: 500, def: 0 },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await cropPdf(f, o)
        out.push({ name: `${baseName(f.name)}-recortado.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-overlay',
    name: 'Superponer PDF',
    desc: 'Pega un PDF sobre otro (hoja membretada, sello, pie de página): carga primero el base y encima el superpuesto.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      { kind: 'select', id: 'position', label: 'Posición', def: 'centro', options: POSITIONS_WM.filter((p) => p.v !== 'diagonal') },
      { kind: 'range', id: 'widthPct', label: 'Ancho del superpuesto', min: 5, max: 100, step: 1, def: 100, unit: '% del ancho' },
      { kind: 'range', id: 'opacity', label: 'Opacidad', min: 5, max: 100, step: 1, def: 100, unit: '%' },
      { kind: 'number', id: 'page', label: 'Página base (0 = todas)', min: 0, max: 9999, def: 0 },
    ],
    async run(files, o, p) {
      if (files.length !== 2) throw new Error('Carga exactamente dos PDF: el documento base y el que se superpondrá.')
      const blob = await overlayPdfs(files[0], files[1], o)
      p?.(1)
      return [{ name: `${baseName(files[0].name)}-superpuesto.pdf`, blob, before: files[0].size }]
    },
  },

  {
    slug: 'pdf-comprimir',
    name: 'Comprimir PDF',
    desc: 'Reduce mucho el tamaño renderizando el texto a imagen: deja de ser seleccionable, ideal para subir a la web.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      {
        kind: 'select',
        id: 'dpi',
        label: 'Resolución',
        def: '150',
        options: [
          { v: '96', l: '96 ppp — mínimo tamaño' },
          { v: '150', l: '150 ppp — equilibrado' },
          { v: '200', l: '200 ppp — buena calidad' },
          { v: '300', l: '300 ppp — impresión' },
        ],
      },
      { kind: 'range', id: 'quality', label: 'Calidad JPEG', min: 30, max: 95, step: 5, def: 75, unit: '%' },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await compressPdf(f, { dpi: o.dpi, quality: o.quality }, (x) => p?.((i + x) / files.length))
        out.push({ name: `${baseName(f.name)}-comprimido.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-texto',
    name: 'Añadir texto al PDF',
    desc: 'Escribe un texto visible sobre una o todas las páginas, con la posición, tamaño y color que elijas.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [
      { kind: 'text', id: 'text', label: 'Texto', def: '', placeholder: 'Firmado el 23/10/2026' },
      { kind: 'range', id: 'size', label: 'Tamaño', min: 6, max: 72, step: 1, def: 18, unit: 'pt' },
      { kind: 'select', id: 'position', label: 'Posición', def: 'inf-der', options: POSITIONS_WM.filter((p) => p.v !== 'diagonal') },
      { kind: 'select', id: 'color', label: 'Color', def: 'negro', options: [{ v: 'negro', l: 'Negro' }, { v: 'gris', l: 'Gris' }, { v: 'blanco', l: 'Blanco' }] },
      { kind: 'number', id: 'page', label: 'Página (0 = todas)', min: 0, max: 9999, def: 0 },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await watermarkPdf(f, { ...o, opacity: 100 })
        out.push({ name: `${baseName(f.name)}-texto.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-aplanar',
    name: 'Aplanar PDF',
    desc: 'Fija los campos de formulario para que no se puedan editar ni mover. Si no hay formularios, el PDF sale igual.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: true,
    opts: [],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const blob = await flattenPdf(f)
        out.push({ name: `${baseName(f.name)}-aplanado.pdf`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'pdf-extraer-imagenes',
    name: 'Extraer imágenes del PDF',
    desc: 'Saca todas las fotos, logos e ilustraciones incrustadas del documento como archivos PNG.',
    cat: 'pdf',
    accept: PDF_ACCEPT,
    multiple: false,
    opts: [],
    async run([f], o, p) {
      const imgs = await extractPdfImages(f, p)
      p?.(1)
      return imgs.map((r) => ({ ...r, before: f.size }))
    },
  },

  {
    slug: 'pdf-captura',
    name: 'Captura de pantalla a PDF',
    desc: 'Elige una pantalla, ventana o pestaña y guárdala como PDF, sin instalar nada.',
    cat: 'pdf',
    icon: 'pantalla',
    noInput: true,
    inputHint: 'Al pulsar Convertir, el navegador te pedirá elegir qué pantalla, ventana o pestaña capturar.',
    opts: [
      {
        kind: 'select',
        id: 'size',
        label: 'Página de salida',
        def: 'a4',
        options: [
          { v: 'a4', l: 'A4 (centrada)' },
          { v: 'real', l: 'Tamaño de la captura' },
        ],
      },
    ],
    async run(_f, o, p) {
      p?.(0.3)
      const blob = await snapToPdf(() => navigator.mediaDevices.getDisplayMedia({ video: true }), o.size === 'a4')
      p?.(1)
      return [{ name: 'captura-pantalla.pdf', blob }]
    },
  },

  {
    slug: 'pdf-camara',
    name: 'Cámara a PDF (escáner)',
    desc: 'Haz una foto con la cámara y guárdala como PDF: sirve para escanear documentos con el móvil o la webcam.',
    cat: 'pdf',
    icon: 'camara',
    noInput: true,
    inputHint: 'Al pulsar Convertir, el navegador pedirá permiso para usar la cámara.',
    opts: [
      {
        kind: 'select',
        id: 'size',
        label: 'Página de salida',
        def: 'real',
        options: [
          { v: 'a4', l: 'A4 (centrada)' },
          { v: 'real', l: 'Tamaño de la foto' },
        ],
      },
    ],
    async run(_f, o, p) {
      p?.(0.3)
      const blob = await snapToPdf(
        () => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
        o.size === 'a4'
      )
      p?.(1)
      return [{ name: 'documento.pdf', blob }]
    },
  },
]

// Captura un frame del stream (pantalla o cámara) y lo convierte en PDF.
async function snapToPdf(openStream, fit) {
  if (!navigator.mediaDevices) throw new Error('Este navegador no permite capturas directas.')
  let stream
  try {
    stream = await openStream()
  } catch (e) {
    const n = e?.name
    throw new Error(
      n === 'NotAllowedError'
        ? 'Permiso denegado: autoriza el acceso cuando el navegador lo pida.'
        : n === 'NotFoundError'
          ? 'No se encontró ninguna pantalla o cámara disponible.'
          : n === 'NotSupportedError' || n === 'TypeError'
            ? 'Este navegador no soporta la captura. Usa Chrome, Edge o Firefox actualizados.'
            : e?.message || String(e)
    )
  }
  try {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    await video.play().catch(() => {})
    const end = Date.now() + 3000
    while (!video.videoWidth && Date.now() < end) await new Promise((r) => setTimeout(r, 50))
    if (!video.videoWidth) throw new Error('No se pudo leer la imagen de la captura.')
    const c = document.createElement('canvas')
    c.width = video.videoWidth
    c.height = video.videoHeight
    c.getContext('2d').drawImage(video, 0, 0)
    const png = await new Promise((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo generar la imagen.'))), 'image/png')
    )
    return await imagesToPdf([png], { fit })
  } finally {
    stream.getTracks().forEach((t) => t.stop())
  }
}
