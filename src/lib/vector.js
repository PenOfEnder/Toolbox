// Vectorización de mapas de bits (PNG/JPG/WebP → SVG) con ImageTracer:
// JS puro, sin WASM ni servidor. Es un trazado por capas de color, no IA.
let tracerPromise = null
function tracer() {
  if (!tracerPromise) tracerPromise = import('imagetracerjs').then((m) => m.default || m)
  return tracerPromise
}
let optimizerPromise = null
function optimizer() {
  // SVGO (build browser, cargado perezosamente) comprime el trazado final.
  if (!optimizerPromise) optimizerPromise = import('svgo/browser').then((m) => m.optimize).catch(() => null)
  return optimizerPromise
}

// ltres/qtres: tolerancia de la curva (más = menos nodos). pathomit: descarta
// trazos con pocos puntos (ruido). side: píxeles máximos al trazar: menos
// píxeles = menos nodos = menos lag en Illustrator/Inkscape/Figma.
const DETAIL = {
  baja: { ltres: 3, qtres: 3, pathomit: 24, mincolorratio: 0.03, blurradius: 3, blurdelta: 48, side: 900 },
  media: { ltres: 1.5, qtres: 1.5, pathomit: 16, mincolorratio: 0.02, blurradius: 2, blurdelta: 32, side: 1200 },
  alta: { ltres: 0.5, qtres: 0.5, pathomit: 2, mincolorratio: 0, blurradius: 0, blurdelta: 20, side: 1600 },
}

const hex2 = (n) => n.toString(16).padStart(2, '0')

// ImageTracer emite un <path> por cada mancha (cientos o miles en una foto),
// casi todos con el mismo color. Unirlos en un solo <path> por color deja el
// SVG con pocas formas y los editores dejan de ir a cuentagotas.
function mergePaths(svg, origW, origH) {
  const re = /<path fill="rgb\((\d+),(\d+),(\d+)\)"[^>]*?d="([^"]*)"\s*\/>/g
  const groups = new Map()
  let m
  while ((m = re.exec(svg))) {
    const key = hex2(+m[1]) + hex2(+m[2]) + hex2(+m[3])
    groups.set(key, (groups.get(key) || '') + m[4])
  }
  if (!groups.size) return svg
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)
  const paths = [...groups]
    .map(([c, d]) => `<path fill="#${c}" d="${d.trim()}"/>`)
    .join('')
  // Se conservan las dimensiones originales de la imagen aunque se trace a
  // menor resolución: el viewBox escala el dibujo al tamaño real.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${origW}" height="${origH}" viewBox="0 0 ${vb ? vb[1] : origW} ${vb ? vb[2] : origH}">${paths}</svg>`
}

export async function vectorizeImage(file, { colors = 16, detail = 'media' } = {}) {
  const { loadImage, newCanvas } = await import('./image.js')
  const IT = await tracer()
  const img = await loadImage(file)
  let ow = img.naturalWidth || img.width
  let oh = img.naturalHeight || img.height
  if (!ow || !oh) throw new Error('No se pudo leer la imagen.')
  const cfg = DETAIL[detail] || DETAIL.media
  const k = Math.min(1, cfg.side / Math.max(ow, oh))
  const w = Math.max(1, Math.round(ow * k))
  const h = Math.max(1, Math.round(oh * k))
  const c = newCanvas(w, h)
  const ctx = c.getContext('2d')
  // Fondo blanco: las zonas transparentes se trazarían como negro.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  const imgd = ctx.getImageData(0, 0, w, h)
  const svg = IT.imagedataToSVG(imgd, {
    numberofcolors: Number(colors),
    colorquantcycles: 3,
    strokewidth: 0, // solo rellenos: sin contorno no hay doble dibujo al editar
    viewbox: true,
    scale: 1,
    ltres: cfg.ltres,
    qtres: cfg.qtres,
    pathomit: cfg.pathomit,
    mincolorratio: cfg.mincolorratio,
    blurradius: cfg.blurradius,
    blurdelta: cfg.blurdelta,
  })
  if (!svg || !svg.includes('<svg')) throw new Error('No se pudo vectorizar la imagen. Prueba con menos colores.')
  let out = mergePaths(svg, ow, oh)
  const optimize = await optimizer()
  if (optimize) {
    try {
      const res = optimize(out, {
        multipass: true,
        plugins: [
          {
            name: 'preset-default',
            params: {
              overrides: {
                convertPathData: { floatPrecision: 1, transformPrecision: 1 },
                cleanupNumericValues: { floatPrecision: 1 },
              },
            },
          },
        ],
      })
      if (res && res.data && res.data.includes('<svg')) out = res.data
    } catch {
      // sin optimizar; el SVG unido ya funciona
    }
  }
  return new Blob([out], { type: 'image/svg+xml' })
}
