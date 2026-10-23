import { zipSync, unzipSync } from 'fflate'
import { baseName, extOf } from '../lib/files.js'

const OUT_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  json: 'application/json',
  xml: 'application/xml',
  csv: 'text/csv',
  yaml: 'text/yaml',
  yml: 'text/yaml',
  txt: 'text/plain',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  zip: 'application/zip',
}
const mimeOf = (name) => OUT_MIME[extOf(name)] || 'application/octet-stream'

// Zips viejos traen rutas con "\" y ocasionalmente ".."; al mostrar/descargar
// queremos solo un nombre de archivo plano.
const safeName = (p) =>
  p
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s && s !== '..')
    .join('/') || 'archivo'

export const zipTools = [
  {
    slug: 'zip-comprimir',
    name: 'Comprimir a ZIP',
    desc: 'Empaca varios archivos en un solo .zip, sin subir nada.',
    cat: 'archivos',
    accept: '*/*',
    multiple: true,
    opts: [
      {
        kind: 'range',
        id: 'level',
        label: 'Compresión (0 = guardar tal cual, 9 = máxima)',
        min: 0,
        max: 9,
        step: 1,
        def: 6,
      },
    ],
    async run(files, o, p) {
      const data = {}
      for (let i = 0; i < files.length; i++) {
        data[files[i].name] = new Uint8Array(await files[i].arrayBuffer())
        p?.(((i + 1) / files.length) * 0.9)
      }
      const zip = zipSync(data, { level: o.level })
      p?.(1)
      const name = files.length === 1 ? `${baseName(files[0].name)}.zip` : 'archivos.zip'
      return [
        {
          name,
          blob: new Blob([zip], { type: 'application/zip' }),
          before: files.reduce((s, f) => s + f.size, 0),
        },
      ]
    },
  },

  {
    slug: 'zip-descomprimir',
    name: 'Abrir ZIP',
    desc: 'Extrae todos los archivos de un .zip en tu navegador.',
    cat: 'archivos',
    accept: '.zip',
    multiple: false,
    opts: [],
    async run([f], o, p) {
      let entries
      try {
        entries = unzipSync(new Uint8Array(await f.arrayBuffer()))
      } catch {
        throw new Error('Ese archivo no es un ZIP válido (o está dañado).')
      }
      const names = Object.keys(entries)
      const out = []
      names.forEach((n, i) => {
        if (!n.endsWith('/')) out.push({ name: safeName(n), blob: new Blob([entries[n]], { type: mimeOf(n) }) })
        p?.((i + 1) / names.length)
      })
      if (!out.length) throw new Error('El ZIP no contiene archivos.')
      return out
    },
  },
]
