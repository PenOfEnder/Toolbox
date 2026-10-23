import workerUrl from '@ffmpeg/ffmpeg/worker?worker&url'

// Core single-thread (~32 MB): no exige SharedArrayBuffer, así que no hay que
// configurar cabeceras COOP/COEP en el host. Funciona en hosting estático tal cual.
// Debe ser el build "esm": el worker lo carga con import(), y el "umd" no tiene
// exportaciones — solo asigna una global — así que .default saldría undefined.
const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm'

let pending = null
let reporter = () => {}

// El core se trae por fetch y se convierte en blob: importar módulos cross-origin
// falla en algunos navegadores. cache:'force-cache' mantiene la descarga de 32 MB
// en el caché HTTP entre sesiones.
async function localUrl(url, mime) {
  const res = await fetch(url, { cache: 'force-cache' })
  if (!res.ok) throw new Error(`No se pudo descargar el motor (${res.status})`)
  return URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: mime }))
}

export function onFFmpegProgress(cb) {
  reporter = cb
}

export function getFFmpeg() {
  if (!pending) {
    pending = (async () => {
      const { FFmpeg } = await import('@ffmpeg/ffmpeg')
      const ff = new FFmpeg()
      ff.on('progress', ({ progress }) => {
        if (Number.isFinite(progress)) reporter(Math.min(1, Math.max(0, progress)))
      })
      await ff.load({
        classWorkerURL: workerUrl,
        coreURL: await localUrl(`${CORE}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await localUrl(`${CORE}/ffmpeg-core.wasm`, 'application/wasm'),
      })
      return ff
    })().catch((e) => {
      pending = null
      throw e
    })
  }
  return pending
}

const MIMES = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  png: 'image/png',
  jpg: 'image/jpeg',
  txt: 'text/plain',
}

/**
 * Escribe las entradas, corre ffmpeg y devuelve el archivo de salida como Blob.
 * `inputs`: [{ name, blob }] — `args`: argv de ffmpeg — `output`: nombre de salida.
 */
export async function ffConvert({ inputs, args, output, onProgress }) {
  const ff = await getFFmpeg()
  reporter = onProgress || (() => {})
  const written = []
  try {
    for (const f of inputs) {
      await ff.writeFile(f.name, new Uint8Array(await f.blob.arrayBuffer()))
      written.push(f.name)
    }
    const code = await ff.exec(args)
    if (code !== 0) throw new Error(`FFmpeg terminó con error (código ${code})`)
    const data = await ff.readFile(output)
    return new Blob([data instanceof Uint8Array ? data : new Uint8Array(data)], {
      type: MIMES[output.split('.').pop()] || 'application/octet-stream',
    })
  } finally {
    reporter = () => {}
    for (const n of [...written, output]) {
      try {
        await ff.deleteFile(n)
      } catch {
        /* no existía */
      }
    }
  }
}
