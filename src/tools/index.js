import { imagenTools } from './imagen.js'
import { svgTools } from './svg.js'
import { videoTools, audioTools } from './media.js'
import { pdfTools } from './pdf.js'
import { dataTools } from './datos.js'
import { zipTools } from './zip.js'

export const CATEGORIES = [
  { id: 'archivos', label: 'Archivos', icon: 'archivo', blurb: 'Comprimir y abrir ZIP' },
  { id: 'imagen', label: 'Imagen', icon: 'imagen', blurb: 'Formatos, HEIC, QR, vectorizar y fondo' },
  { id: 'svg', label: 'SVG', icon: 'svg', blurb: 'Rasterizado, optimización y data URIs' },
  { id: 'video', label: 'Video', icon: 'video', blurb: 'Recodificación, compresión, unión y GIF' },
  { id: 'audio', label: 'Audio', icon: 'audio', blurb: 'Recodificación y recorte' },
  { id: 'pdf', label: 'PDF', icon: 'pdf', blurb: 'Unión, edición, compresión, OCR y capturas' },
  { id: 'datos', label: 'Datos', icon: 'datos', blurb: 'JSON, YAML, CSV, XML, Base64 y hash' },
]

export const TOOLS = [
  ...zipTools,
  ...imagenTools,
  ...svgTools,
  ...videoTools,
  ...audioTools,
  ...pdfTools,
  ...dataTools,
]

export const findTool = (slug) => TOOLS.find((t) => t.slug === slug)

export function defaults(tool) {
  const o = {}
  for (const opt of tool.opts || []) o[opt.id] = opt.def
  return o
}

export function catOf(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0]
}
