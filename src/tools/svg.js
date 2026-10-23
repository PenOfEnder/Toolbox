import { rasterizeSVG, svgSize, toBlob, MIME, EXT } from '../lib/image.js'
import { imagesToPdf } from '../lib/pdf.js'
import { baseName } from '../lib/files.js'

function utf8ToB64(str) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(str)))
}
function b64ToUtf8(b64) {
  return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))
}

// Minificador conservador: solo toca cosas que nunca cambian el dibujo.
// Colapsa espacios únicamente entre etiquetas, así <text> conserva sus espacios.
export function minifySvg(text, { comments = true, dims = true } = {}) {
  let s = text.trim()
  if (comments) {
    s = s.replace(/<!--[\s\S]*?-->/g, '')
    s = s.replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    s = s.replace(/<title[\s\S]*?<\/title>/gi, '')
    s = s.replace(/<desc[\s\S]*?<\/desc>/gi, '')
  }
  s = s.replace(/>\s+</g, '><')
  if (dims) {
    const root = s.match(/<svg[^>]*>/i)
    // width/height del raíz son redundantes cuando existe viewBox.
    if (root && /viewBox\s*=/i.test(root[0])) {
      s = s.replace(root[0], root[0].replace(/\s(?:width|height)\s*=\s*"[^"]*"/gi, ''))
    }
  }
  return s.trim()
}

export const svgTools = [
  {
    slug: 'svg-raster',
    name: 'SVG a imagen',
    desc: 'Convierte un SVG vectorial a PNG, WebP o JPEG a cualquier resolución.',
    cat: 'svg',
    accept: '.svg,image/svg+xml',
    multiple: true,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'png', options: [{ v: 'png', l: 'PNG (con transparencia)' }, { v: 'webp', l: 'WebP' }, { v: 'jpeg', l: 'JPEG (fondo blanco)' }] },
      { kind: 'number', id: 'width', label: 'Ancho de salida (0 = el del archivo)', min: 0, max: 8000, def: 0, unit: 'px' },
      { kind: 'range', id: 'quality', label: 'Calidad (solo lossy)', min: 10, max: 100, step: 1, def: 92, unit: '%' },
    ],
    async run(files, o, p) {
      const ext = EXT[MIME[o.format]]
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const text = await f.text()
        const target = o.width > 0 ? o.width : svgSize(text).w
        const c = await rasterizeSVG(text, target)
        if (o.format === 'jpeg') {
          const ctx = c.getContext('2d')
          ctx.globalCompositeOperation = 'destination-over'
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, c.width, c.height)
        }
        out.push({ name: `${baseName(f.name)}.${ext}`, blob: await toBlob(c, MIME[o.format], o.quality) })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'svg-pdf',
    name: 'SVG a PDF',
    desc: 'Empaqueta SVGs en un PDF. Se rasteriza alto para que salga nítido.',
    cat: 'svg',
    accept: '.svg,image/svg+xml',
    multiple: true,
    opts: [
      { kind: 'range', id: 'density', label: 'Densidad de render', min: 1, max: 6, step: 1, def: 3, unit: 'x' },
      { kind: 'check', id: 'fit', label: 'Ajustar a página A4', def: true },
    ],
    async run(files, o, p) {
      // imagesToPdf necesita PNG/JPEG: se rasteriza cada SVG antes de embeberlo.
      const pngs = []
      for (let i = 0; i < files.length; i++) {
        const text = await files[i].text()
        const c = await rasterizeSVG(text, svgSize(text).w * o.density)
        const blob = await toBlob(c, 'image/png')
        pngs.push(new File([blob], `${baseName(files[i].name)}.png`, { type: 'image/png' }))
        p?.((i + 1) / (files.length + 1))
      }
      const pdf = await imagesToPdf(pngs, { fit: o.fit })
      p?.(1)
      return [{ name: 'svg.pdf', blob: pdf }]
    },
  },

  {
    slug: 'svg-optimizar',
    name: 'Optimizar SVG',
    desc: 'Elimina comentarios, metadatos y espacios sobrantes sin tocar el dibujo.',
    cat: 'svg',
    accept: '.svg,image/svg+xml',
    multiple: true,
    opts: [
      { kind: 'check', id: 'comments', label: 'Quitar comentarios, title, desc y metadata', def: true },
      { kind: 'check', id: 'dims', label: 'Quitar width/height del raíz (si hay viewBox)', def: true },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const before = await f.text()
        const after = minifySvg(before, o)
        out.push({
          name: `${baseName(f.name)}.min.svg`,
          blob: new Blob([after], { type: 'image/svg+xml' }),
          before: f.size,
        })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'svg-datauri',
    name: 'SVG a data URI',
    desc: 'Convierte un SVG a data:image/svg+xml embebible en CSS o HTML, y al revés.',
    cat: 'svg',
    accept: '.svg,image/svg+xml,.txt',
    multiple: false,
    opts: [
      {
        kind: 'select',
        id: 'dir',
        label: 'Dirección',
        def: 'to-uri',
        options: [
          { v: 'to-uri', l: 'Archivo SVG → data URI' },
          { v: 'to-file', l: 'Data URI → archivo SVG' },
        ],
      },
    ],
    async run(files, o) {
      const text = await files[0].text()
      if (o.dir === 'to-uri') {
        const uri = `data:image/svg+xml;base64,${utf8ToB64(text.trim())}`
        return [
          { name: `${baseName(files[0].name)}.txt`, blob: new Blob([uri], { type: 'text/plain' }) },
        ]
      }
      const decoded = text.includes('base64,')
        ? b64ToUtf8(text.slice(text.indexOf('base64,') + 7).trim())
        : decodeURIComponent(text.slice(text.indexOf(',') + 1))
      return [
        { name: `${baseName(files[0].name)}.svg`, blob: new Blob([decoded], { type: 'image/svg+xml' }) },
      ]
    },
  },
]
