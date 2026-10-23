import { loadImage, toBlob, newCanvas, MIME, EXT } from '../lib/image.js'
import { imagesToPdf } from '../lib/pdf.js'
import { vectorizeImage } from '../lib/vector.js'
import { baseName } from '../lib/files.js'

const QUALITY = {
  kind: 'range',
  id: 'quality',
  label: 'Calidad',
  min: 10,
  max: 100,
  step: 1,
  def: 85,
  unit: '%',
}

const FMT_OPTIONS = [
  { v: 'webp', l: 'WebP' },
  { v: 'png', l: 'PNG' },
  { v: 'jpeg', l: 'JPEG' },
  { v: 'avif', l: 'AVIF' },
]

// JPEG no tiene canal alfa: hay que rellenar el fondo antes de dibujar.
async function drawTo(img, w, h, flatten) {
  const c = newCanvas(w, h)
  const ctx = c.getContext('2d')
  if (flatten) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return c
}

export const imagenTools = [
  {
    slug: 'imagen-formato',
    name: 'Convertir imagen',
    desc: 'Cambia el formato de una o varias imágenes: PNG, JPEG, WebP y AVIF.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'webp', options: FMT_OPTIONS },
      QUALITY,
    ],
    async run(files, o, p) {
      const ext = EXT[MIME[o.format]]
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const img = await loadImage(f)
        const c = await drawTo(img, img.naturalWidth, img.naturalHeight, o.format === 'jpeg')
        out.push({ name: `${baseName(f.name)}.${ext}`, blob: await toBlob(c, MIME[o.format], o.quality) })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-comprimir',
    name: 'Comprimir imagen',
    desc: 'Reduce el peso bajando la calidad y opcionalmente limitando el ancho.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'webp', options: FMT_OPTIONS },
      QUALITY,
      { kind: 'number', id: 'maxw', label: 'Ancho máximo (0 = sin límite)', min: 0, max: 12000, def: 0, unit: 'px' },
    ],
    async run(files, o, p) {
      const ext = EXT[MIME[o.format]]
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const img = await loadImage(f)
        let { naturalWidth: w, naturalHeight: h } = img
        if (o.maxw > 0 && w > o.maxw) {
          h = Math.round((h * o.maxw) / w)
          w = o.maxw
        }
        const c = await drawTo(img, w, h, o.format === 'jpeg')
        out.push({
          name: `${baseName(f.name)}.${ext}`,
          blob: await toBlob(c, MIME[o.format], o.quality),
          before: f.size,
        })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-redimensionar',
    name: 'Redimensionar imagen',
    desc: 'Cambia el tamaño en píxeles o porcentaje, con proporción opcional.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'unit', label: 'Unidad', def: 'px', options: [{ v: 'px', l: 'Píxeles' }, { v: '%', l: 'Porcentaje' }] },
      { kind: 'number', id: 'w', label: 'Ancho', min: 1, max: 12000, def: 1280, unit: '' },
      { kind: 'number', id: 'h', label: 'Alto', min: 1, max: 12000, def: 720, unit: '', when: (o) => o.unit === '%' || !o.lock },
      { kind: 'check', id: 'lock', label: 'Mantener proporción', def: true },
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'png', options: FMT_OPTIONS },
      { kind: 'range', id: 'quality', label: 'Calidad (solo para lossy)', min: 10, max: 100, step: 1, def: 92, unit: '%' },
    ],
    async run(files, o, p) {
      const ext = EXT[MIME[o.format]]
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const img = await loadImage(f)
        const ratio = img.naturalHeight / img.naturalWidth
        let w
        let h
        if (o.unit === '%') {
          w = Math.round((img.naturalWidth * o.w) / 100)
          h = Math.round((img.naturalHeight * o.h) / 100)
        } else {
          w = o.w
          h = o.lock ? Math.round(o.w * ratio) : o.h
        }
        const c = await drawTo(img, w, h, o.format === 'jpeg')
        out.push({ name: `${baseName(f.name)}-${w}x${h}.${ext}`, blob: await toBlob(c, MIME[o.format], o.quality) })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-rotar',
    name: 'Rotar y voltear',
    desc: 'Gira la imagen o la refleja en horizontal y vertical.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'angle', label: 'Giro', def: '90', options: [{ v: '0', l: 'Sin giro' }, { v: '90', l: '90° horario' }, { v: '180', l: '180°' }, { v: '270', l: '270° horario' }] },
      { kind: 'check', id: 'flipH', label: 'Voltear horizontal', def: false },
      { kind: 'check', id: 'flipV', label: 'Voltear vertical', def: false },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const img = await loadImage(f)
        const swap = o.angle === '90' || o.angle === '270'
        const w = swap ? img.naturalHeight : img.naturalWidth
        const h = swap ? img.naturalWidth : img.naturalHeight
        const c = newCanvas(w, h)
        const ctx = c.getContext('2d')
        ctx.translate(w / 2, h / 2)
        ctx.rotate((Number(o.angle) * Math.PI) / 180)
        ctx.scale(o.flipH ? -1 : 1, o.flipV ? -1 : 1)
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
        out.push({ name: `${baseName(f.name)}-rotada.png`, blob: await toBlob(c, 'image/png') })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-recortar',
    name: 'Recortar imagen',
    desc: 'Corta un área por píxeles desde la esquina superior izquierda.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'number', id: 'x', label: 'X (desde la izquierda)', min: 0, max: 12000, def: 0, unit: 'px' },
      { kind: 'number', id: 'y', label: 'Y (desde arriba)', min: 0, max: 12000, def: 0, unit: 'px' },
      { kind: 'number', id: 'w', label: 'Ancho (0 = hasta el borde)', min: 0, max: 12000, def: 0, unit: 'px' },
      { kind: 'number', id: 'h', label: 'Alto (0 = hasta el borde)', min: 0, max: 12000, def: 0, unit: 'px' },
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'png', options: FMT_OPTIONS },
      QUALITY,
    ],
    async run(files, o, p) {
      const ext = EXT[MIME[o.format]]
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const img = await loadImage(f)
        const x = Math.min(Math.max(0, o.x), img.naturalWidth - 1)
        const y = Math.min(Math.max(0, o.y), img.naturalHeight - 1)
        const w = Math.min(o.w > 0 ? o.w : img.naturalWidth - x, img.naturalWidth - x)
        const h = Math.min(o.h > 0 ? o.h : img.naturalHeight - y, img.naturalHeight - y)
        const c = newCanvas(w, h)
        const ctx = c.getContext('2d')
        if (o.format === 'jpeg') {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, w, h)
        }
        ctx.drawImage(img, x, y, w, h, 0, 0, w, h)
        out.push({
          name: `${baseName(f.name)}-crop.${ext}`,
          blob: await toBlob(c, MIME[o.format], o.quality),
          before: f.size,
        })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-quitar-fondo',
    name: 'Quitar fondo',
    desc: 'Elimina el fondo de una foto con IA local (modelo de ~40 MB que se descarga una vez y después trabaja sin conexión).',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      {
        kind: 'select',
        id: 'model',
        label: 'Modelo',
        def: 'isnet_quint8',
        options: [
          { v: 'isnet_quint8', l: 'Rápido (~40 MB, 1ª vez)' },
          { v: 'isnet_fp16', l: 'Más calidad (~80 MB, 1ª vez)' },
        ],
      },
    ],
    async run(files, o, p) {
      // v1.7 exporta removeBackground con nombre, sin default
      const mod = await import('@imgly/background-removal')
      const removeBg = mod.removeBackground || mod.default
      if (typeof removeBg !== 'function') throw new Error('No se pudo cargar el módulo de quitar fondo.')
      const out = []
      for (let i = 0; i < files.length; i++) {
        const blob = await removeBg(files[i], {
          model: o.model,
          progress: (_key, cur, tot) => {
            if (tot > 0) p?.(Math.min(0.4, (cur / tot) * 0.4) + (0.6 * i) / files.length)
          },
        })
        out.push({
          name: `${baseName(files[i].name)}-sin-fondo.png`,
          blob,
          before: files[i].size,
        })
        p?.(0.4 + (0.6 * (i + 1)) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-marca-agua',
    name: 'Marca de agua (imagen)',
    desc: 'Escribe un texto sobre cada foto con la posición, opacidad y color que elijas.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'text', id: 'text', label: 'Texto', def: 'CONFIDENCIAL', placeholder: 'CONFIDENCIAL' },
      { kind: 'range', id: 'size', label: 'Tamaño del texto', min: 2, max: 20, step: 1, def: 6, unit: '% del alto' },
      { kind: 'range', id: 'opacity', label: 'Opacidad', min: 5, max: 100, step: 1, def: 40, unit: '%' },
      {
        kind: 'select',
        id: 'position',
        label: 'Posición',
        def: 'centro',
        options: [
          { v: 'centro', l: 'Centro' },
          { v: 'sup-izq', l: 'Superior izquierda' },
          { v: 'sup-der', l: 'Superior derecha' },
          { v: 'inf-izq', l: 'Inferior izquierda' },
          { v: 'inf-der', l: 'Inferior derecha' },
        ],
      },
      { kind: 'select', id: 'color', label: 'Color', def: 'blanco', options: [{ v: 'blanco', l: 'Blanco' }, { v: 'negro', l: 'Negro' }] },
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'png', options: FMT_OPTIONS },
      QUALITY,
    ],
    async run(files, o, p) {
      if (!String(o.text).trim()) throw new Error('Escribe el texto de la marca de agua.')
      const ext = EXT[MIME[o.format]]
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const img = await loadImage(f)
        const w = img.naturalWidth
        const h = img.naturalHeight
        const c = newCanvas(w, h)
        const ctx = c.getContext('2d')
        if (o.format === 'jpeg') {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, w, h)
        }
        ctx.drawImage(img, 0, 0)
        const fs = Math.max(10, (h * o.size) / 100)
        const margin = fs * 0.5
        ctx.globalAlpha = o.opacity / 100
        ctx.fillStyle = o.color === 'blanco' ? '#ffffff' : '#000000'
        ctx.font = `bold ${fs}px system-ui, -apple-system, sans-serif`
        const top = o.position.startsWith('sup')
        const left = o.position.endsWith('izq')
        if (o.position === 'centro') {
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(o.text, w / 2, h / 2)
        } else {
          ctx.textAlign = left ? 'left' : 'right'
          ctx.textBaseline = top ? 'top' : 'bottom'
          ctx.fillText(o.text, left ? margin : w - margin, top ? margin : h - margin)
        }
        out.push({
          name: `${baseName(f.name)}-marca.${ext}`,
          blob: await toBlob(c, MIME[o.format], o.quality),
          before: f.size,
        })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-pdf',
    name: 'Imágenes a PDF',
    desc: 'Une varias imágenes en un solo documento PDF, una por página.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'check', id: 'fit', label: 'Ajustar a página A4', def: true },
      { kind: 'range', id: 'margin', label: 'Margen', min: 0, max: 60, step: 1, def: 0, unit: 'px' },
    ],
    async run(files, o, p) {
      const blob = await imagesToPdf(files, { fit: o.fit, margin: o.margin })
      p?.(1)
      return [{ name: 'imagenes.pdf', blob }]
    },
  },

  {
    slug: 'imagen-vectorizar',
    name: 'Vectorizar imagen → SVG',
    desc: 'Convierte PNG, JPG o WebP en SVG editable (trazado por capas de color). Brilla en logos, iconos, planos y dibujos; en fotos sale estilo póster. El resultado sale optimizado (pocas formas, sin contornos) para no lagiar en editores.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      {
        kind: 'select',
        id: 'colors',
        label: 'Colores',
        def: '16',
        options: [
          { v: '2', l: '2 — blanco y negro' },
          { v: '4', l: '4' },
          { v: '8', l: '8' },
          { v: '16', l: '16' },
          { v: '32', l: '32 — máximo detalle' },
        ],
      },
      {
        kind: 'select',
        id: 'detail',
        label: 'Detalle del trazo',
        def: 'media',
        options: [
          { v: 'baja', l: 'Ligero — pocos nodos, ideal para editar' },
          { v: 'media', l: 'Equilibrado' },
          { v: 'alta', l: 'Fiel — más nodos, más pesado' },
        ],
      },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        p?.(i / files.length)
        const blob = await vectorizeImage(files[i], { colors: o.colors, detail: o.detail })
        out.push({ name: `${baseName(files[i].name)}-vector.svg`, blob })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-heic',
    name: 'HEIC → JPG',
    desc: 'Convierte fotos HEIC/HEIF (iPhone) a JPG o PNG legibles en cualquier parte.',
    cat: 'imagen',
    accept: '.heic,.heif,image/heic,image/heif',
    multiple: true,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'jpg', options: [
        { v: 'jpg', l: 'JPG' },
        { v: 'png', l: 'PNG (sin pérdida)' },
      ] },
      { ...QUALITY, when: { format: 'jpg' } },
    ],
    async run(files, o, p) {
      const heic2any = (await import('heic2any')).default
      const out = []
      for (let i = 0; i < files.length; i++) {
        p?.(i / files.length)
        // Un HEIC puede contener varias imágenes: heic2any devuelve array en ese caso.
        let converted = await heic2any({
          blob: files[i],
          toType: o.format === 'png' ? 'image/png' : 'image/jpeg',
          quality: o.format === 'png' ? 1 : o.quality / 100,
        })
        if (!Array.isArray(converted)) converted = [converted]
        converted.forEach((blob, j) => {
          const suffix = converted.length > 1 ? `-${j + 1}` : ''
          out.push({ name: `${baseName(files[i].name)}${suffix}.${o.format === 'png' ? 'png' : 'jpg'}`, blob })
        })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'imagen-combinar',
    name: 'Combinar imágenes',
    desc: 'Une varias imágenes en una sola: en fila, en columna o en cuadrícula.',
    cat: 'imagen',
    accept: 'image/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'layout', label: 'Disposición', def: 'fila', options: [
        { v: 'fila', l: 'En fila (horizontal)' },
        { v: 'columna', l: 'En columna (vertical)' },
        { v: 'grid', l: 'Cuadrícula' },
      ] },
      { kind: 'range', id: 'gap', label: 'Separación (px)', min: 0, max: 40, step: 2, def: 8 },
      { kind: 'number', id: 'cols', label: 'Columnas (solo cuadrícula)', min: 2, max: 8, def: 2, when: { layout: 'grid' } },
      { kind: 'select', id: 'bg', label: 'Fondo', def: 'blanco', options: [
        { v: 'blanco', l: 'Blanco' },
        { v: 'negro', l: 'Negro' },
        { v: 'transparente', l: 'Transparente' },
      ] },
    ],
    async run(files, o, p) {
      if (files.length < 2) throw new Error('Carga al menos dos imágenes para combinar.')
      const imgs = []
      for (let i = 0; i < files.length; i++) {
        p?.((i / files.length) * 0.6)
        imgs.push(await loadImage(files[i]))
      }
      const d = imgs.map((im) => ({ w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }))
      const gap = Number(o.gap) || 0
      const cells = []
      let W
      let H
      if (o.layout === 'fila') {
        W = d.reduce((s, x) => s + x.w, 0) + gap * (imgs.length - 1)
        H = Math.max(...d.map((x) => x.h))
        let x = 0
        d.forEach((sz, i) => {
          cells.push({ x, y: (H - sz.h) / 2, w: sz.w, h: sz.h })
          x += sz.w + gap
        })
      } else if (o.layout === 'columna') {
        W = Math.max(...d.map((x) => x.w))
        H = d.reduce((s, x) => s + x.h, 0) + gap * (imgs.length - 1)
        let y = 0
        d.forEach((sz) => {
          cells.push({ x: (W - sz.w) / 2, y, w: sz.w, h: sz.h })
          y += sz.h + gap
        })
      } else {
        const cols = Math.min(Math.max(2, Number(o.cols) || 2), imgs.length)
        const rows = Math.ceil(imgs.length / cols)
        const cw = Math.max(...d.map((x) => x.w))
        const ch = Math.max(...d.map((x) => x.h))
        W = cols * cw + gap * (cols - 1)
        H = rows * ch + gap * (rows - 1)
        imgs.forEach((_, i) => {
          const cx = i % cols
          const cy = Math.floor(i / cols)
          cells.push({ x: cx * (cw + gap), y: cy * (ch + gap), w: d[i].w, h: d[i].h })
        })
      }
      const c = newCanvas(W, H)
      const ctx = c.getContext('2d')
      if (o.bg !== 'transparente') {
        ctx.fillStyle = o.bg === 'negro' ? '#000000' : '#ffffff'
        ctx.fillRect(0, 0, W, H)
      }
      imgs.forEach((im, i) => {
        const cell = cells[i]
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(im, cell.x + (cell.w - d[i].w) / 2, cell.y + (cell.h - d[i].h) / 2, d[i].w, d[i].h)
      })
      p?.(0.9)
      const blob = await toBlob(c, 'image/png')
      p?.(1)
      return [{ name: 'combinada.png', blob }]
    },
  },

  {
    slug: 'imagen-qr',
    name: 'Código QR',
    desc: 'Genera un código QR desde texto o una URL, en PNG o vector listo para imprimir.',
    cat: 'imagen',
    text: true,
    textLabel: 'Texto o URL del QR',
    inputHint: 'Escribe el contenido del QR y genera la imagen.',
    opts: [
      { kind: 'select', id: 'format', label: 'Formato', def: 'png', options: [
        { v: 'png', l: 'PNG (imagen)' },
        { v: 'svg', l: 'SVG (vectorial)' },
      ] },
      { kind: 'range', id: 'size', label: 'Tamaño (px)', min: 128, max: 1024, step: 64, def: 512, when: { format: 'png' } },
      { kind: 'select', id: 'margin', label: 'Margen', def: '2', options: [
        { v: '0', l: 'Sin margen' },
        { v: '2', l: 'Normal' },
        { v: '4', l: 'Amplio' },
      ] },
    ],
    async run(files, o, p) {
      const text = await files[0].text()
      if (!text.trim()) throw new Error('Escribe el contenido del QR.')
      const QRCode = (await import('qrcode')).default
      const opts = { margin: Number(o.margin), errorCorrectionLevel: 'M' }
      p?.(0.3)
      if (o.format === 'svg') {
        const svg = await QRCode.toString(text, { ...opts, type: 'svg' })
        p?.(1)
        return [{ name: 'codigo-qr.svg', blob: new Blob([svg], { type: 'image/svg+xml' }) }]
      }
      const dataUrl = await QRCode.toDataURL(text, {
        ...opts,
        width: Number(o.size),
        color: { dark: '#000000', light: '#ffffff' },
      })
      const blob = await (await fetch(dataUrl)).blob()
      p?.(1)
      return [{ name: 'codigo-qr.png', blob }]
    },
  },
]
