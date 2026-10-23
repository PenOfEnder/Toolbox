export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(`No se pudo leer la imagen «${file.name}»`))
    }
    img.src = url
  })
}

export function toBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('El navegador no pudo generar ese formato'))),
      type,
      quality == null ? undefined : quality / 100
    )
  )
}

export function newCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

// Los SVG sin width/height explícitos no cargan en <img>; hay que medirlos
// por viewBox y volcarlos al canvas con un tamaño concreto.
export function svgSize(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  if (doc.querySelector('parsererror')) throw new Error('El SVG no es válido')
  const el = doc.documentElement
  const vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number)
  let w = parseFloat(el.getAttribute('width'))
  let h = parseFloat(el.getAttribute('height'))
  if (!w || !h || !isFinite(w) || !isFinite(h)) {
    if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      w = vb[2]
      h = vb[3]
    } else {
      w = w || 512
      h = h || 512
    }
  }
  return { w, h, vb }
}

export async function rasterizeSVG(text, targetW) {
  const { w, h, vb } = svgSize(text)
  const width = Math.max(1, Math.round(targetW || w))
  const height = Math.max(1, Math.round((width * h) / w))

  // Asegura viewBox para que el escalado sea predecible.
  let source = text
  if (!vb.length) source = source.replace(/<svg\b/i, `<svg viewBox="0 0 ${w} ${h}"`)

  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('El navegador no pudo rasterizar el SVG'))
      i.src = url
    })
    const c = newCanvas(width, height)
    c.getContext('2d').drawImage(img, 0, 0, width, height)
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  bmp: 'image/bmp',
}

export const EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
}
