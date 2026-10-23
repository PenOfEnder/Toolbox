// pdf-lib (~400 KB) solo lo necesitan las herramientas PDF: se carga bajo demanda.
let pdfLibPromise = null
function pdfLib() {
  if (!pdfLibPromise) pdfLibPromise = import('pdf-lib')
  return pdfLibPromise
}

// Debe ser same-origin: el navegador bloquea Worker cross-origin. Vite emite el
// archivo como asset y reescribe la URL.
let pdfjsPromise = null
export async function pdfjs() {
  if (!pdfjsPromise) {
    // Build "legacy" de pdfjs: es el recomendado para máxima compatibilidad y
    // decodifica sin depender de WebCodecs. Junto con isImageDecoderSupported:
    // false (ver openPdf) evita el camino que puede colgar la decodificación en
    // pestañas ocultas o equipos sin GPU.
    pdfjsPromise = import('pdfjs-dist/legacy/build/pdf.mjs').then((m) => {
      const url = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href
      // pdfjs crea su propio worker con un blob y eso se cuelga con Vite (la lista
      // de operadores nunca llega y render() espera para siempre); al pasárselo
      // explícito sí funciona.
      m.GlobalWorkerOptions.workerPort = new Worker(url, { type: 'module' })
      return m
    })
  }
  return pdfjsPromise
}

// WebCodecs (ImageDecoder) depende del compositor/GPU: en pestañas ocultas o
// equipos sin aceleración la decodificación no llega y render() espera para
// siempre. Se usa el decodificador propio de pdfjs, más lento pero fiable.
async function openPdf(lib, data) {
  return lib.getDocument({ data, isImageDecoderSupported: false }).promise
}

async function bytes(file) {
  return new Uint8Array(await file.arrayBuffer())
}

const blobOf = (doc, type = 'application/pdf') => new Blob([doc], { type })

async function isJpeg(file) {
  const b = await bytes(file)
  return b[0] === 0xff && b[1] === 0xd8
}
async function isPng(file) {
  const b = await bytes(file)
  return b[0] === 0x89 && b[1] === 0x50
}

export async function mergePdfs(files) {
  const { PDFDocument } = await pdfLib()
  const out = await PDFDocument.create()
  for (const f of files) {
    const src = await PDFDocument.load(await bytes(f), { ignoreEncryption: true })
    const pages = await out.copyPages(src, src.getPageIndices())
    pages.forEach((p) => out.addPage(p))
  }
  return blobOf(await out.save())
}

// modo 'pages' = un archivo por página. modo 'ranges' = rangos "1-3,5,8-"
export async function splitPdf(file, mode, ranges = '') {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const total = src.getPageCount()

  if (mode === 'pages') {
    const out = []
    for (let i = 0; i < total; i++) {
      const doc = await PDFDocument.create()
      const [p] = await doc.copyPages(src, [i])
      doc.addPage(p)
      out.push({ name: `pagina-${i + 1}.pdf`, blob: blobOf(await doc.save()) })
    }
    return out
  }

  const groups = parseRanges(ranges, total)
  if (!groups.length) throw new Error('Escribe al menos un rango, por ejemplo 1-3,5,8-')
  const out = []
  for (const g of groups) {
    const doc = await PDFDocument.create()
    const copied = await doc.copyPages(src, g)
    copied.forEach((p) => doc.addPage(p))
    out.push({ name: `parte-${g[0] + 1}-${g[g.length - 1] + 1}.pdf`, blob: blobOf(await doc.save()) })
  }
  return out
}

export function parseRanges(str, total) {
  const groups = []
  for (const chunk of str.split(',')) {
    const t = chunk.trim()
    if (!t) continue
    const m = t.match(/^(\d+)?\s*-\s*(\d+)?$|^(\d+)$/)
    if (!m) throw new Error(`Rango inválido: «${t}»`)
    let from
    let to
    if (m[3]) {
      from = Number(m[3])
      to = from
    } else {
      from = m[1] ? Number(m[1]) : 1
      to = m[2] ? Number(m[2]) : total
    }
    from = Math.max(1, from)
    to = Math.min(total, to)
    if (from > to) throw new Error(`Rango invertido: «${t}»`)
    const idx = []
    for (let i = from - 1; i < to; i++) idx.push(i)
    groups.push(idx)
  }
  return groups
}

export async function imagesToPdf(files, { margin = 0, fit = true } = {}) {
  const { PDFDocument } = await pdfLib()
  const out = await PDFDocument.create()
  for (const f of files) {
    let embedded
    if (await isJpeg(f)) embedded = await out.embedJpg(await bytes(f))
    else if (await isPng(f)) embedded = await out.embedPng(await bytes(f))
    else {
      // pdf-lib no admite WebP/AVIF: se rasteriza a PNG por canvas.
      const { loadImage, toBlob, newCanvas } = await import('./image.js')
      const img = await loadImage(f)
      const c = newCanvas(img.naturalWidth, img.naturalHeight)
      c.getContext('2d').drawImage(img, 0, 0)
      embedded = await out.embedPng(await toBlob(c, 'image/png'))
    }
    let { width, height } = embedded.scale(1)
    const m = Math.max(0, Math.min(margin, Math.min(width, height) / 2 - 1))
    if (fit) {
      // A4 apaisado si la imagen es más ancha que alta.
      const landscape = width > height
      const pw = landscape ? 841.89 : 595.28
      const ph = landscape ? 595.28 : 841.89
      const boxW = pw - m * 2
      const boxH = ph - m * 2
      const scale = Math.min(boxW / width, boxH / height, 1)
      width *= scale
      height *= scale
      const page = out.addPage([pw, ph])
      page.drawImage(embedded, {
        x: (pw - width) / 2,
        y: (ph - height) / 2,
        width,
        height,
      })
    } else {
      const page = out.addPage([width + m * 2, height + m * 2])
      page.drawImage(embedded, { x: m, y: m, width, height })
    }
  }
  return blobOf(await out.save())
}

export async function pdfToImages(file, { scale = 2, format = 'png' } = {}) {
  const lib = await pdfjs()
  const doc = await openPdf(lib, await bytes(file))
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png'
  const out = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale })
    const c = document.createElement('canvas')
    c.width = Math.ceil(viewport.width)
    c.height = Math.ceil(viewport.height)
    const ctx = c.getContext('2d')
    if (format === 'jpg') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, c.width, c.height)
    }
    await page.render({ canvasContext: ctx, viewport }).promise
    const blob = await new Promise((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo exportar la página'))), mime, 0.92)
    )
    out.push({ name: `pagina-${String(i).padStart(2, '0')}.${format}`, blob })
    page.cleanup()
  }
  // v6 de pdfjs quitó destroy() de PDFDocumentProxy; queda cleanup().
  await doc.cleanup()
  return out
}

/* ------------------------------ edición con pdf-lib ------------------------------ */

export async function rotatePdf(file, angle, ranges = '') {
  const { PDFDocument, degrees } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const idx = ranges.trim() ? parseRanges(ranges, src.getPageCount()).flat() : src.getPageIndices()
  if (!idx.length) throw new Error('Ese rango no incluye páginas.')
  for (const i of idx) {
    const page = src.getPage(i)
    page.setRotation(degrees((page.getRotation().angle + Number(angle)) % 360))
  }
  return blobOf(await src.save())
}

export async function removePages(file, ranges) {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const total = src.getPageCount()
  const drop = new Set(parseRanges(ranges, total).flat())
  if (!drop.size) throw new Error('Escribe al menos una página a eliminar, por ejemplo 2,4,6-8.')
  if (drop.size >= total) throw new Error('No puedes eliminar todas las páginas.')
  const out = await PDFDocument.create()
  const pages = await out.copyPages(src, src.getPageIndices().filter((i) => !drop.has(i)))
  pages.forEach((p) => out.addPage(p))
  return blobOf(await out.save())
}

// Coloca texto rotado o recto centrado en una coordenada (x, y = centro del texto).
function drawCentered(page, text, font, size, cx, cy, rot, opts) {
  const a = ((rot.angle || 0) * Math.PI) / 180
  const ux = Math.cos(a)
  const uy = Math.sin(a)
  const vx = -uy
  const vy = ux
  const w = font.widthOfTextAtSize(text, size)
  page.drawText(text, {
    x: cx - ux * (w / 2) - vx * (size * 0.35),
    y: cy - uy * (w / 2) - vy * (size * 0.35),
    size,
    font,
    rotate: rot,
    ...opts,
  })
}

export async function watermarkPdf(file, { text, size, opacity, position, color, page: pageNo = 0 }) {
  if (!String(text).trim()) throw new Error('Escribe el texto de la marca de agua.')
  const { PDFDocument, StandardFonts, rgb, degrees } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const font = await src.embedFont(StandardFonts.HelveticaBold)
  const c = color === 'negro' ? rgb(0, 0, 0) : color === 'blanco' ? rgb(1, 1, 1) : rgb(0.55, 0.55, 0.55)
  const m = size * 0.6
  const total = src.getPageCount()
  const targets = pageNo > 0 ? [pageNo - 1].filter((i) => i >= 0 && i < total) : src.getPageIndices()
  if (!targets.length) throw new Error(`Ese documento no tiene la página ${pageNo}.`)
  for (const i of targets) {
    const page = src.getPage(i)
    const { width: pw, height: ph } = page.getSize()
    const w = font.widthOfTextAtSize(text, size)
    const opts = { font, opacity: opacity / 100, color: c }
    if (position === 'diagonal') drawCentered(page, text, font, size, pw / 2, ph / 2, degrees(45), opts)
    else if (position === 'centro') drawCentered(page, text, font, size, pw / 2, ph / 2, degrees(0), opts)
    else {
      const top = position.startsWith('sup')
      const left = position.endsWith('izq')
      page.drawText(text, {
        x: left ? m : pw - m - w,
        y: top ? ph - m - size * 0.72 : m,
        size,
        ...opts,
      })
    }
  }
  return blobOf(await src.save())
}

export async function numberPdfPages(file, { format, size, position }) {
  const { PDFDocument, StandardFonts, rgb } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const font = await src.embedFont(StandardFonts.Helvetica)
  const total = src.getPageCount()
  const m = size * 2
  src.getPages().forEach((page, i) => {
    const label = format.replace(/\{n\}/g, String(i + 1)).replace(/\{total\}/g, String(total))
    if (!label) return
    const { width: pw, height: ph } = page.getSize()
    const w = font.widthOfTextAtSize(label, size)
    const [row, col] = position.split('-')
    let x = (pw - w) / 2
    if (col === 'right') x = pw - m - w
    if (col === 'left') x = m
    page.drawText(label, {
      x,
      y: row === 'top' ? ph - m - size * 0.72 : m,
      size,
      font,
      color: rgb(0, 0, 0),
      opacity: 0.85,
    })
  })
  return blobOf(await src.save())
}

// Inserta una imagen (firma, logo, sello) en una página o en todas.
export async function insertImageInPdf(pdfFile, imageFile, { position, widthPct, opacity, page }) {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(pdfFile), { ignoreEncryption: true })
  const raw = await bytes(imageFile)
  let embedded
  if (imageFile.type === 'image/png') embedded = await src.embedPng(raw)
  else if (imageFile.type === 'image/jpeg') embedded = await src.embedJpg(raw)
  else {
    const { loadImage, toBlob, newCanvas } = await import('./image.js')
    const img = await loadImage(imageFile)
    const c = newCanvas(img.naturalWidth, img.naturalHeight)
    c.getContext('2d').drawImage(img, 0, 0)
    embedded = await src.embedPng(await toBlob(c, 'image/png'))
  }
  const total = src.getPageCount()
  const sel = Number(page)
  const targets =
    !Number.isFinite(sel) || sel === 0
      ? src.getPageIndices()
      : [sel - 1].filter((i) => i >= 0 && i < total)
  if (!targets.length) throw new Error(`Ese documento no tiene la página ${page}.`)
  for (const i of targets) {
    const pg = src.getPage(i)
    const { width: pw, height: ph } = pg.getSize()
    const w = (pw * widthPct) / 100
    const h = (w * embedded.height) / embedded.width
    const margin = pw * 0.04
    let x = (pw - w) / 2
    let y = (ph - h) / 2
    if (position !== 'centro') {
      const top = position.startsWith('sup')
      const left = position.endsWith('izq')
      x = left ? margin : pw - margin - w
      y = top ? ph - margin - h : margin
    }
    pg.drawImage(embedded, { x, y, width: w, height: h, opacity: opacity / 100 })
  }
  return blobOf(await src.save())
}

/* --------------------------- lectura con pdfjs (texto / diff) --------------------------- */

// Heurística simple: tamaño de letra → títulos, viñetas → listas. Sin IA.
export async function pdfToMarkdown(file) {
  const lib = await pdfjs()
  const doc = await openPdf(lib, await bytes(file))
  const md = []
  let prevType = ''
  const add = (type, s) => {
    if (type !== prevType && md.length) md.push('')
    md.push(s)
    prevType = type
  }
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const tc = await page.getTextContent()
    const lines = new Map()
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue
      const y = Math.round(it.transform[5] / 3) * 3
      const size = Math.abs(it.transform[3]) || it.height || 10
      const l = lines.get(y) || { size: 0, text: '' }
      l.size = Math.max(l.size, size)
      l.text += (l.text && !l.text.endsWith(' ') && !it.str.startsWith(' ') ? ' ' : '') + it.str
      lines.set(y, l)
    }
    const sorted = [...lines.entries()].sort((a, b) => b[0] - a[0]).map(([, v]) => v)
    const sizes = sorted.map((l) => l.size).sort((a, b) => a - b)
    const median = sizes[Math.floor(sizes.length / 2)] || 12
    prevType = ''
    if (i > 1) md.push('')
    for (const l of sorted) {
      const t = l.text.trim()
      if (!t) continue
      if (l.size >= median * 1.9) add('h', `# ${t}`)
      else if (l.size >= median * 1.3) add('h', `## ${t}`)
      else if (/^[•·▪‣*-]\s/.test(t)) add('li', `- ${t.replace(/^[•·▪‣*-]\s+/, '')}`)
      else add('p', t)
    }
    page.cleanup()
  }
  await doc.cleanup()
  return md.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

// Renderiza ambas versiones y devuelve imágenes con las diferencias marcadas en rojo.
export async function comparePdfs(fileA, fileB, onProgress) {
  const lib = await pdfjs()
  const [da, db] = [
    await openPdf(lib, await bytes(fileA)),
    await openPdf(lib, await bytes(fileB)),
  ]
  const n = Math.max(da.numPages, db.numPages)
  const diffs = []
  let same = 0
  const renderTo = async (doc, i, w, h) => {
    const page = await doc.getPage(i)
    const vp = page.getViewport({ scale: 1.5 })
    const c = document.createElement('canvas')
    c.width = Math.ceil(w)
    c.height = Math.ceil(h)
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    const transform = w !== vp.width || h !== vp.height ? [w / vp.width, 0, 0, h / vp.height, 0, 0] : undefined
    await page.render({ canvasContext: ctx, viewport: vp, transform }).promise
    page.cleanup()
    return ctx.getImageData(0, 0, c.width, c.height)
  }
  const common = Math.min(da.numPages, db.numPages)
  for (let i = 1; i <= common; i++) {
    const va = (await da.getPage(i)).getViewport({ scale: 1.5 })
    const ia = await renderTo(da, i, va.width, va.height)
    const ib = await renderTo(db, i, va.width, va.height)
    const W = ia.width
    const H = ia.height
    const out = new ImageData(W, H)
    let diffPx = 0
    for (let k = 0; k < ia.data.length; k += 4) {
      const d =
        Math.abs(ia.data[k] - ib.data[k]) + Math.abs(ia.data[k + 1] - ib.data[k + 1]) + Math.abs(ia.data[k + 2] - ib.data[k + 2])
      if (d > 36) {
        out.data[k] = 255
        out.data[k + 1] = 60
        out.data[k + 2] = 60
        out.data[k + 3] = 255
        diffPx++
      } else {
        const g = (ia.data[k] * 0.3 + ia.data[k + 1] * 0.59 + ia.data[k + 2] * 0.11) * 0.82 + 40
        out.data[k] = out.data[k + 1] = out.data[k + 2] = g
        out.data[k + 3] = 255
      }
    }
    if (diffPx > W * H * 0.0004) {
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      c.getContext('2d').putImageData(out, 0, 0)
      const blob = await new Promise((res, rej) =>
        c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo generar la imagen de diferencias'))), 'image/png')
      )
      diffs.push({ name: `pagina-${String(i).padStart(2, '0')}-diferencias.png`, blob })
    } else same++
    onProgress?.(i / n)
  }
  const soloA = da.numPages > common ? da.numPages - common : 0
  const soloB = db.numPages > common ? db.numPages - common : 0
  const report = [
    `Páginas comparadas: ${common}`,
    `Idénticas: ${same}`,
    `Con diferencias: ${diffs.length}${diffs.length ? ` (${diffs.map((d) => d.name.match(/\d+/)[0]).join(', ')})` : ''}`,
    soloA ? `Solo en el archivo A: ${soloA} página(s)` : '',
    soloB ? `Solo en el archivo B: ${soloB} página(s)` : '',
  ]
    .filter(Boolean)
    .join('\n')
  return { diffs, report }
}

/* --------------------- edición y utilidades (lote PDF24) --------------------- */

export async function extractPages(file, ranges) {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const idx = parseRanges(ranges, src.getPageCount()).flat()
  if (!idx.length) throw new Error('Escribe qué páginas extraer, por ejemplo 1-3,5.')
  const out = await PDFDocument.create()
  const pages = await out.copyPages(src, idx)
  pages.forEach((p) => out.addPage(p))
  return blobOf(await out.save())
}

// Igual que parseRanges pero mantiene el orden, admite páginas repetidas y
// rangos invertidos (6-1 = del 6 al 1, para invertir el documento entero).
export function parseOrder(str, total) {
  const seq = []
  for (const chunk of String(str).split(',')) {
    const t = chunk.trim()
    if (!t) continue
    const m = t.match(/^(\d+)?\s*-\s*(\d+)?$|^(\d+)$/)
    if (!m) throw new Error(`Orden inválido: «${t}»`)
    let from
    let to
    if (m[3]) {
      from = Number(m[3])
      to = from
    } else {
      from = m[1] ? Number(m[1]) : 1
      to = m[2] ? Number(m[2]) : total
    }
    from = Math.max(1, from)
    to = Math.min(total, to)
    if (from <= to) for (let i = from - 1; i < to; i++) seq.push(i)
    else for (let i = from - 1; i >= to - 1; i--) seq.push(i)
  }
  return seq
}

export async function sortPages(file, order) {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const seq = parseOrder(order, src.getPageCount())
  if (!seq.length) throw new Error('Escribe el nuevo orden, por ejemplo 3,1,2 o 6-1 para invertir.')
  const out = await PDFDocument.create()
  const pages = await out.copyPages(src, seq)
  pages.forEach((p) => out.addPage(p))
  return blobOf(await out.save())
}

export async function cropPdf(file, { top = 0, right = 0, bottom = 0, left = 0 }) {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  const MM = 2.834645669291339
  const t = Number(top) * MM
  const r = Number(right) * MM
  const b = Number(bottom) * MM
  const l = Number(left) * MM
  if (t + r + b + l <= 0) throw new Error('Indica al menos un margen de recorte en milímetros.')
  for (const page of src.getPages()) {
    const { x, y, width, height } = page.getCropBox()
    const nw = width - l - r
    const nh = height - t - b
    if (nw <= 6 || nh <= 6) throw new Error('Los márgenes son demasiado grandes para el tamaño de página.')
    page.setCropBox(x + l, y + b, nw, nh)
  }
  return blobOf(await src.save())
}

// Pega un PDF sobre otro: la página i del superpuesto va sobre la página i del
// base (si el superpuesto tiene una sola página, esa va en todas).
export async function overlayPdfs(baseFile, overFile, { position = 'centro', widthPct = 100, opacity = 100, page = 0 } = {}) {
  const { PDFDocument } = await pdfLib()
  const out = await PDFDocument.load(await bytes(baseFile), { ignoreEncryption: true })
  const ov = await PDFDocument.load(await bytes(overFile), { ignoreEncryption: true })
  const emb = await out.embedPdf(ov, ov.getPageIndices())
  if (!emb.length) throw new Error('El PDF superpuesto no tiene páginas.')
  const total = out.getPageCount()
  const targets = page > 0 ? [page - 1].filter((i) => i >= 0 && i < total) : out.getPageIndices()
  if (!targets.length) throw new Error(`El documento base no tiene la página ${page}.`)
  for (const i of targets) {
    const base = out.getPage(i)
    const { width: pw, height: ph } = base.getSize()
    const src = emb[i % emb.length]
    const w = (pw * widthPct) / 100
    const h = (w * src.height) / src.width
    const margin = pw * 0.04
    let x = (pw - w) / 2
    let y = (ph - h) / 2
    if (position !== 'centro') {
      const top = position.startsWith('sup')
      const left = position.endsWith('izq')
      x = left ? margin : pw - margin - w
      y = top ? ph - margin - h : margin
    }
    base.drawPage(src, { x, y, width: w, height: h, opacity: opacity / 100 })
  }
  return blobOf(await out.save())
}

// Compresión real pero con pérdida: renderiza cada página a JPEG al DPI y
// calidad indicados. El texto deja de ser seleccionable.
export async function compressPdf(file, { dpi = 150, quality = 75 }, onProgress) {
  const lib = await pdfjs()
  const doc = await openPdf(lib, await bytes(file))
  const { PDFDocument } = await pdfLib()
  const out = await PDFDocument.create()
  const scale = Number(dpi) / 72
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const vp = page.getViewport({ scale: 1 })
    const vs = page.getViewport({ scale })
    const c = document.createElement('canvas')
    c.width = Math.ceil(vs.width)
    c.height = Math.ceil(vs.height)
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
    await page.render({ canvasContext: ctx, viewport: vs }).promise
    const jpg = await new Promise((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error(`No se pudo comprimir la página ${i}`))), 'image/jpeg', quality / 100)
    )
    const emb = await out.embedJpg(await jpg.arrayBuffer())
    const pg = out.addPage([vp.width, vp.height])
    pg.drawImage(emb, { x: 0, y: 0, width: vp.width, height: vp.height })
    page.cleanup()
    onProgress?.(i / doc.numPages)
  }
  await doc.cleanup()
  return blobOf(await out.save())
}

// Aplana los campos del formulario AcroForm en el contenido de la página.
export async function flattenPdf(file) {
  const { PDFDocument } = await pdfLib()
  const src = await PDFDocument.load(await bytes(file), { ignoreEncryption: true })
  src.getForm().flatten()
  return blobOf(await src.save())
}

// Convierte un objeto de imagen de pdfjs (ImageBitmap, RGB/RGBA/1bpp) a PNG.
async function imageObjToPng(img, K) {
  try {
    const w = img.width
    const h = img.height
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (img.bitmap && typeof img.bitmap.close === 'function') {
      ctx.drawImage(img.bitmap, 0, 0) // pdfjs 6 entrega ImageBitmap ya decodificado
    } else if (img.data && typeof img.data.close === 'function') {
      ctx.drawImage(img.data, 0, 0)
    } else {
      const src = img.data
      const rgba = new Uint8ClampedArray(w * h * 4)
      if (img.kind === K.RGBA_32BPP) {
        rgba.set(src.subarray(0, rgba.length))
      } else if (img.kind === K.RGB_24BPP) {
        for (let k = 0, p = 0; p < w * h; k += 3, p += 4) {
          rgba[p] = src[k]
          rgba[p + 1] = src[k + 1]
          rgba[p + 2] = src[k + 2]
          rgba[p + 3] = 255
        }
      } else if (img.kind === K.GRAYSCALE_1BPP) {
        const stride = Math.ceil(w / 8)
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const v = src[y * stride + (x >> 3)] & (0x80 >> (x & 7)) ? 255 : 0
            const p = (y * w + x) * 4
            rgba[p] = rgba[p + 1] = rgba[p + 2] = v
            rgba[p + 3] = 255
          }
        }
      } else {
        return null
      }
      ctx.putImageData(new ImageData(rgba, w, h), 0, 0)
    }
    return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'))
  } catch {
    return null
  }
}

// Extrae las imágenes incrustadas (fotos, logos) como PNG usando pdfjs.
export async function extractPdfImages(file, onProgress) {
  const lib = await pdfjs()
  const doc = await openPdf(lib, await bytes(file))
  const K = lib.ImageKind || { GRAYSCALE_1BPP: 1, RGB_24BPP: 2, RGBA_32BPP: 3 }
  const OPS = lib.OPS
  const IMG_OPS = [
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintImageMaskXObject,
    OPS.paintImageXObjectRepeat,
    OPS.paintImageMaskXObjectRepeat,
  ].filter((n) => typeof n === 'number')
  const out = []
  const seen = new Set()

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const ops = await page.getOperatorList()
    const inline = []
    const ids = []
    for (let j = 0; j < ops.fnArray.length; j++) {
      if (!IMG_OPS.includes(ops.fnArray[j])) continue
      const a = ops.argsArray[j]
      if (!a || !a.length) continue
      const arg = a[0]
      if (typeof arg === 'string') {
        if (!ids.includes(arg) && !seen.has(arg)) ids.push(arg)
      } else if (arg && arg.width) {
        inline.push(arg) // imagen inline: pdfjs ya la entrega decodificada
      }
    }
    const imgs = [...inline]
    for (const id of ids) {
      // pdfjs resuelve la imagen bajo demanda; el callback llega sin necesidad de
      // renderizar la página (verificado: bitmap 64x64 en ~7 ms).
      const img = await new Promise((res) => {
        let done = false
        const fin = (v) => {
          if (!done) {
            done = true
            res(v || null)
          }
        }
        try {
          page.objs.get(id, fin)
        } catch {
          fin(null)
        }
        setTimeout(() => fin(null), 5000)
      })
      if (img) {
        imgs.push(img)
        seen.add(id)
      }
    }
    for (const img of imgs) {
      if (!img || !img.width) continue
      const blob = await imageObjToPng(img, K)
      if (!blob) continue
      out.push({ name: `pagina-${i}-imagen-${out.length + 1}.png`, blob })
    }
    page.cleanup()
    onProgress?.(i / doc.numPages)
  }
  await doc.cleanup()
  if (!out.length) throw new Error('Este PDF no contiene imágenes incrustadas (solo texto o vectores).')
  return out
}
