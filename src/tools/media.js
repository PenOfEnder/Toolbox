import { ffConvert } from '../lib/ffmpeg.js'
import { baseName, extOf } from '../lib/files.js'

const BITRATE = { v: '192k', l: '192 kbps' }
const BITRATES = [
  { v: '64k', l: '64 kbps' },
  { v: '96k', l: '96 kbps' },
  BITRATE,
  { v: '256k', l: '256 kbps' },
  { v: '320k', l: '320 kbps' },
]

const VIDEO_FORMATS = [
  { v: 'mp4', l: 'MP4 (H.264 — el más compatible)' },
  { v: 'webm', l: 'WebM (VP9)' },
  { v: 'mov', l: 'MOV (QuickTime)' },
  { v: 'mkv', l: 'MKV (Matroska)' },
  { v: 'avi', l: 'AVI' },
]

const AUDIO_FORMATS = [
  { v: 'mp3', l: 'MP3' },
  { v: 'm4a', l: 'M4A (AAC)' },
  { v: 'ogg', l: 'OGG (Vorbis)' },
  { v: 'opus', l: 'Opus' },
  { v: 'flac', l: 'FLAC (sin pérdida)' },
  { v: 'wav', l: 'WAV (PCM sin pérdida)' },
]

function videoCodec(format, crf) {
  if (format === 'webm') return ['-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0']
  if (format === 'avi')
    return ['-c:v', 'mpeg4', '-q:v', String(Math.max(2, Math.min(31, Math.round(crf / 3))))]
  return [
    '-c:v',
    'libx264',
    '-crf',
    String(crf),
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
  ]
}

function audioCodec(format, bitrate) {
  switch (format) {
    case 'mp3':
      return ['-c:a', 'libmp3lame', '-b:a', bitrate]
    case 'm4a':
    case 'aac':
      return ['-c:a', 'aac', '-b:a', bitrate]
    case 'ogg':
      return ['-c:a', 'libvorbis', '-q:a', '5']
    case 'opus':
      return ['-c:a', 'libopus', '-b:a', bitrate]
    case 'wav':
      return ['-c:a', 'pcm_s16le']
    case 'flac':
      return ['-c:a', 'flac']
    default:
      return []
  }
}

const inName = (f, fallback) => `in.${extOf(f.name) || fallback}`
const progress = (p) => (v) => p?.(v * 0.98)

export const videoTools = [
  {
    slug: 'video-convertir',
    name: 'Convertir video',
    desc: 'Recodifica un video a MP4, WebM, MOV, MKV o AVI.',
    cat: 'video',
    accept: 'video/*',
    multiple: false,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp4', options: VIDEO_FORMATS },
      { kind: 'range', id: 'crf', label: 'Calidad (CRF: menor = mejor y más pesado)', min: 16, max: 34, step: 1, def: 24 },
      { kind: 'select', id: 'bitrate', label: 'Audio', def: '192k', options: BITRATES },
    ],
    async run([f], o, p) {
      const input = inName(f, 'mp4')
      const output = `out.${o.format}`
      const blob = await ffConvert({
        inputs: [{ name: input, blob: f }],
        args: ['-i', input, ...videoCodec(o.format, o.crf), ...audioCodec(o.format, o.bitrate), output],
        output,
        onProgress: progress(p),
      })
      p?.(1)
      return [{ name: `${baseName(f.name)}.${o.format}`, blob, before: f.size }]
    },
  },

  {
    slug: 'video-comprimir',
    name: 'Comprimir video',
    desc: 'Reduce el peso bajando el bitrate y opcionalmente escalando la resolución.',
    cat: 'video',
    accept: 'video/*',
    multiple: false,
    opts: [
      { kind: 'select', id: 'height', label: 'Resolución', def: '720', options: [{ v: '0', l: 'Mantener' }, { v: '1080', l: '1080p' }, { v: '720', l: '720p' }, { v: '480', l: '480p' }, { v: '360', l: '360p' }] },
      { kind: 'range', id: 'crf', label: 'Calidad (CRF)', min: 18, max: 36, step: 1, def: 28 },
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp4', options: VIDEO_FORMATS.slice(0, 2) },
    ],
    async run([f], o, p) {
      const input = inName(f, 'mp4')
      const output = `out.${o.format}`
      const args = ['-i', input]
      if (o.height !== '0') args.push('-vf', `scale=-2:${o.height}`)
      args.push(...videoCodec(o.format, o.crf), ...audioCodec(o.format, '128k'), output)
      const blob = await ffConvert({ inputs: [{ name: input, blob: f }], args, output, onProgress: progress(p) })
      p?.(1)
      return [{ name: `${baseName(f.name)}.${o.format}`, blob, before: f.size }]
    },
  },

  {
    slug: 'video-audio',
    name: 'Extraer audio del video',
    desc: 'Separa la pista de audio y la guarda como MP3, M4A, OGG, Opus, FLAC o WAV.',
    cat: 'video',
    accept: 'video/*,audio/*',
    multiple: false,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de audio', def: 'mp3', options: AUDIO_FORMATS },
      { kind: 'select', id: 'bitrate', label: 'Bitrate (ignorado en FLAC/WAV)', def: '192k', options: BITRATES },
    ],
    async run([f], o, p) {
      const input = inName(f, 'mp4')
      const output = `out.${o.format}`
      const blob = await ffConvert({
        inputs: [{ name: input, blob: f }],
        args: ['-i', input, '-vn', ...audioCodec(o.format, o.bitrate), output],
        output,
        onProgress: progress(p),
      })
      p?.(1)
      return [{ name: `${baseName(f.name)}.${o.format}`, blob, before: f.size }]
    },
  },

  {
    slug: 'video-gif',
    name: 'Video a GIF',
    desc: 'Genera un GIF optimizado con paleta de colores a partir de un video.',
    cat: 'video',
    accept: 'video/*',
    multiple: false,
    opts: [
      { kind: 'range', id: 'fps', label: 'Fotogramas por segundo', min: 4, max: 30, step: 1, def: 12, unit: 'fps' },
      { kind: 'range', id: 'width', label: 'Ancho', min: 160, max: 1280, step: 20, def: 480, unit: 'px' },
      { kind: 'number', id: 'maxsec', label: 'Duración máxima (0 = todo el video)', min: 0, max: 600, def: 10, unit: 's' },
    ],
    async run([f], o, p) {
      const input = inName(f, 'mp4')
      const output = 'out.gif'
      const args = ['-i', input]
      if (o.maxsec > 0) args.push('-t', String(o.maxsec))
      args.push(
        '-filter_complex',
        `[0:v]fps=${o.fps},scale=${o.width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`,
        '-loop',
        '0',
        output
      )
      const blob = await ffConvert({ inputs: [{ name: input, blob: f }], args, output, onProgress: progress(p) })
      p?.(1)
      return [{ name: `${baseName(f.name)}.gif`, blob, before: f.size }]
    },
  },
  {
    slug: 'video-recortar',
    name: 'Recortar video',
    desc: 'Corta un fragmento marcando el segundo de inicio y el de fin.',
    cat: 'video',
    accept: 'video/*',
    multiple: false,
    opts: [
      { kind: 'number', id: 'start', label: 'Inicio', min: 0, max: 86400, def: 0, unit: 's' },
      { kind: 'number', id: 'end', label: 'Fin', min: 1, max: 86400, def: 10, unit: 's' },
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp4', options: VIDEO_FORMATS },
      { kind: 'range', id: 'crf', label: 'Calidad (CRF)', min: 16, max: 34, step: 1, def: 24 },
    ],
    async run([f], o, p) {
      if (o.end <= o.start) throw new Error('El fin debe ser mayor que el inicio.')
      const input = inName(f, 'mp4')
      const output = `out.${o.format}`
      const blob = await ffConvert({
        inputs: [{ name: input, blob: f }],
        args: [
          '-ss',
          String(o.start),
          '-i',
          input,
          '-t',
          String(o.end - o.start),
          ...videoCodec(o.format, o.crf),
          ...audioCodec(o.format, '192k'),
          output,
        ],
        output,
        onProgress: progress(p),
      })
      p?.(1)
      return [{ name: `${baseName(f.name)}-recortado.${o.format}`, blob, before: f.size }]
    },
  },

  {
    slug: 'video-silenciar',
    name: 'Silenciar video',
    desc: 'Quita el audio del video conservando la imagen sin recodificar.',
    cat: 'video',
    accept: 'video/*',
    multiple: false,
    opts: [{ kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp4', options: VIDEO_FORMATS }],
    async run([f], o, p) {
      const input = inName(f, 'mp4')
      const output = `out.${o.format}`
      // -c:v copy copia la imagen tal cual (rápido y sin pérdida); -an quita el audio.
      const blob = await ffConvert({
        inputs: [{ name: input, blob: f }],
        args: ['-i', input, '-c:v', 'copy', '-an', output],
        output,
        onProgress: progress(p),
      })
      p?.(1)
      return [{ name: `${baseName(f.name)}-sin-audio.${o.format}`, blob, before: f.size }]
    },
  },

  {
    slug: 'video-unir',
    name: 'Unir videos',
    desc: 'Une varios videos en uno solo, en el orden en que los cargues.',
    cat: 'video',
    accept: 'video/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp4', options: VIDEO_FORMATS },
      { kind: 'select', id: 'size', label: 'Resolución (normaliza todos)', def: '720', options: [
        { v: '480', l: '480p' },
        { v: '720', l: '720p' },
        { v: '1080', l: '1080p' },
      ] },
      { kind: 'range', id: 'crf', label: 'Calidad (CRF)', min: 16, max: 34, step: 1, def: 24 },
    ],
    async run(files, o, p) {
      if (files.length < 2) throw new Error('Carga al menos dos videos para unir.')
      const inputs = files.map((f, i) => ({ name: `in${i}.${extOf(f.name) || 'mp4'}`, blob: f }))
      const [w, h] = { 480: [854, 480], 720: [1280, 720], 1080: [1920, 1080] }[o.size] || [1280, 720]
      // El filtro concat exige igualdad de tamaño, fps y audio: se normaliza todo
      // (fondo con letterbox) antes de unir.
      let fc = ''
      inputs.forEach((_, i) => {
        fc += `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${i}];`
        // aformat normaliza frecuencia y canales (mono→stereo, 5.1→stereo, etc.)
        fc += `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo[a${i}];`
      })
      inputs.forEach((_, i) => {
        fc += `[v${i}][a${i}]`
      })
      fc += `concat=n=${inputs.length}:v=1:a=1[va]`
      const args = []
      inputs.forEach((inp) => args.push('-i', inp.name))
      args.push(
        '-filter_complex',
        fc,
        '-map',
        '[va]',
        ...videoCodec(o.format, o.crf),
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        `out.${o.format}`
      )
      const blob = await ffConvert({
        inputs,
        args,
        output: `out.${o.format}`,
        onProgress: progress(p),
      })
      p?.(1)
      return [{ name: `unido.${o.format}`, blob, before: files.reduce((s, f) => s + f.size, 0) }]
    },
  },
]

export const audioTools = [
  {
    slug: 'audio-convertir',
    name: 'Convertir audio',
    desc: 'Recodifica audio a MP3, M4A, OGG, Opus, FLAC o WAV.',
    cat: 'audio',
    accept: 'audio/*,video/*',
    multiple: true,
    opts: [
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp3', options: AUDIO_FORMATS },
      { kind: 'select', id: 'bitrate', label: 'Bitrate (ignorado en FLAC/WAV)', def: '192k', options: BITRATES },
    ],
    async run(files, o, p) {
      const out = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const input = inName(f, 'mp3')
        const output = `out-${i}.${o.format}`
        const blob = await ffConvert({
          inputs: [{ name: input, blob: f }],
          args: ['-i', input, ...audioCodec(o.format, o.bitrate), output],
          output,
          onProgress: progress(p),
        })
        out.push({ name: `${baseName(f.name)}.${o.format}`, blob, before: f.size })
        p?.((i + 1) / files.length)
      }
      return out
    },
  },

  {
    slug: 'audio-recortar',
    name: 'Recortar audio',
    desc: 'Corta un fragmento marcando el segundo de inicio y el de fin.',
    cat: 'audio',
    accept: 'audio/*,video/*',
    multiple: false,
    opts: [
      { kind: 'number', id: 'start', label: 'Inicio', min: 0, max: 86400, def: 0, unit: 's' },
      { kind: 'number', id: 'end', label: 'Fin', min: 1, max: 86400, def: 30, unit: 's' },
      { kind: 'select', id: 'format', label: 'Formato de salida', def: 'mp3', options: AUDIO_FORMATS },
    ],
    async run([f], o, p) {
      if (o.end <= o.start) throw new Error('El fin debe ser mayor que el inicio.')
      const input = inName(f, 'mp3')
      const output = `out.${o.format}`
      const blob = await ffConvert({
        inputs: [{ name: input, blob: f }],
        // -t tras el input evita la ambigüedad de -to con búsqueda rápida.
        args: ['-ss', String(o.start), '-i', input, '-t', String(o.end - o.start), ...audioCodec(o.format, '192k'), output],
        output,
        onProgress: progress(p),
      })
      p?.(1)
      return [{ name: `${baseName(f.name)}-recortada.${o.format}`, blob, before: f.size }]
    },
  },
]
