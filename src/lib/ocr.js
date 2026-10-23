import { pdfjs } from './pdf.js'

const blobOf = (doc) => new Blob([doc], { type: 'application/pdf' })
const bytes = (f) => f.arrayBuffer()

// v7 no puebla data.words ni data.blocks, pero sí emite TSV con bbox por palabra.
function wordsFromTsv(tsv) {
  const out = []
  if (!tsv) return out
  const lines = tsv.split('\n')
  for (let i = 1; i < lines.length; i++) {
    const p = lines[i].split('\t')
    if (p.length < 12 || p[0] !== '5') continue // nivel 5 = palabra
    const conf = Number(p[10])
    const text = (p[11] || '').trim()
    if (!(conf >= 0) || !text) continue
    const left = Number(p[6])
    const top = Number(p[7])
    out.push({
      text,
      confidence: conf,
      bbox: { x0: left, y0: top, x1: left + Number(p[8]), y1: top + Number(p[9]) },
    })
  }
  return out
}

// v5: data.words · v6+: anidado en blocks · v7: solo TSV.
function collectWords(data) {
  if (Array.isArray(data.words) && data.words.length) return data.words
  const nested = []
  for (const blk of data.blocks || [])
    for (const para of blk.paragraphs || [])
      for (const line of para.lines || [])
        for (const w of line.words || []) nested.push(w)
  if (nested.length) return nested
  return wordsFromTsv(data.tsv)
}

/**
 * OCR en el navegador: renderiza cada página y añade una capa de texto invisible
 * (renderMode 3) con las palabras reconocidas, para poder buscar y copiar.
 */
export async function ocrPdf(file, { langs, minConf }, onProgress) {
  const [lib, tess, pdfLibMod] = [await pdfjs(), await import('tesseract.js'), await import('pdf-lib')]
  const { PDFDocument, StandardFonts, rgb } = pdfLibMod

  const srcData = new Uint8Array(await bytes(file))
  const out = await PDFDocument.load(srcData, { ignoreEncryption: true })
  const doc = await lib.getDocument({ data: srcData.slice() }).promise
  const total = doc.numPages

  let pageIdx = -1
  const worker = await tess.createWorker(langs, 1, {
    logger: (m) => {
      if (typeof m.progress !== 'number') return
      if (m.status === 'recognizing text' && pageIdx >= 0) {
        onProgress?.(0.15 + 0.85 * (pageIdx + m.progress) / total)
      } else if (pageIdx < 0) {
        onProgress?.(Math.min(0.12, m.progress * 0.12))
      }
    },
  })

  try {
    const font = await out.embedFont(StandardFonts.Helvetica)
    for (let i = 1; i <= total; i++) {
      pageIdx = i - 1
      const page = await doc.getPage(i)
      const vp = page.getViewport({ scale: 2 })
      const c = document.createElement('canvas')
      c.width = Math.ceil(vp.width)
      c.height = Math.ceil(vp.height)
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, c.width, c.height)
      await page.render({ canvasContext: ctx, viewport: vp }).promise
      const { data } = await worker.recognize(c, {}, { blocks: true, tsv: true })
      const target = out.getPage(i - 1)
      for (const w of collectWords(data)) {
        if (!w.text || (w.confidence ?? 0) < minConf) continue
        const [x0, y0] = vp.convertToPdfPoint(w.bbox.x0, w.bbox.y0)
        const [x1, y1] = vp.convertToPdfPoint(w.bbox.x1, w.bbox.y1)
        const x = Math.min(x0, x1)
        const bottom = Math.min(y0, y1)
        const top = Math.max(y0, y1)
        const fs = (top - bottom) / 0.93
        if (!(fs > 1 && fs < 300)) continue
        target.drawText(w.text, {
          x,
          y: bottom + fs * 0.2,
          size: fs,
          font,
          color: rgb(0, 0, 0),
          // pdf-lib no expone renderMode: con opacidad 0 queda invisible
          // en pantalla pero el texto sigue siendo seleccionable y buscable.
          opacity: 0,
        })
      }
      page.cleanup()
      onProgress?.(0.15 + 0.85 * (i / total))
    }
    return blobOf(await out.save())
  } finally {
    await worker.terminate()
  }
}
