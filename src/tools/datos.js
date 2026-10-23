import {
  jsonToYaml,
  yamlToJson,
  jsonToDelimited,
  delimitedToJson,
  fileToBase64,
  base64ToBytes,
  hashBytes,
} from '../lib/data.js'
import { baseName } from '../lib/files.js'

const FORMATS = [
  { v: 'json', l: 'JSON' },
  { v: 'yaml', l: 'YAML' },
  { v: 'csv', l: 'CSV' },
  { v: 'tsv', l: 'TSV' },
]

const EXT = { json: 'json', yaml: 'yaml', csv: 'csv', tsv: 'tsv' }
const MIME = { json: 'application/json', yaml: 'text/yaml', csv: 'text/csv', tsv: 'text/tab-separated-values' }

function detect(text) {
  const t = text.trimStart()
  if (t.startsWith('{') || t.startsWith('[')) return 'json'
  if (t.includes('\t')) return 'tsv'
  return 'csv'
}

function toValue(text, from) {
  if (from === 'json') return JSON.parse(text)
  if (from === 'yaml') return JSON.parse(yamlToJson(text))
  return JSON.parse(delimitedToJson(text, from === 'tsv' ? '\t' : ','))
}

function fromValue(value, to) {
  if (to === 'json') return JSON.stringify(value, null, 2)
  if (to === 'yaml') return jsonToYaml(JSON.stringify(value))
  return jsonToDelimited(JSON.stringify(value), to === 'tsv' ? '\t' : ',')
}

export const dataTools = [
  {
    slug: 'datos-formato',
    name: 'JSON ↔ YAML ↔ CSV',
    desc: 'Convierte datos estructurados entre JSON, YAML, CSV y TSV.',
    cat: 'datos',
    accept: '.json,.yaml,.yml,.csv,.tsv,.txt',
    multiple: false,
    text: true,
    textLabel: 'Pega aquí tus datos',
    opts: [
      { kind: 'select', id: 'to', label: 'Convertir a', def: 'yaml', options: FORMATS },
      {
        kind: 'select',
        id: 'from',
        label: 'Formato de origen',
        def: 'auto',
        options: [{ v: 'auto', l: 'Detectar automáticamente' }, ...FORMATS],
      },
    ],
    async run([f], o) {
      const raw = f ? await f.text() : ''
      const from = o.from === 'auto' ? detect(raw) : o.from
      const out = fromValue(toValue(raw, from), o.to)
      const name = f ? `${baseName(f.name)}.${EXT[o.to]}` : `datos.${EXT[o.to]}`
      return [{ name, blob: new Blob([out], { type: MIME[o.to] }) }]
    },
  },

  {
    slug: 'datos-base64',
    name: 'Base64',
    desc: 'Codifica un archivo o texto a Base64, y decodifica de vuelta a archivo.',
    cat: 'datos',
    accept: '*/*',
    multiple: false,
    text: true,
    textLabel: 'Texto (opcional — tiene prioridad sobre el archivo)',
    opts: [
      {
        kind: 'select',
        id: 'dir',
        label: 'Dirección',
        def: 'encode',
        options: [
          { v: 'encode', l: 'Codificar → Base64' },
          { v: 'decode', l: 'Decodificar → archivo' },
        ],
      },
    ],
    async run([f], o, p) {
      p?.(0.2)
      if (o.dir === 'encode') {
        if (f) {
          const b64 = await fileToBase64(f)
          return [{ name: `${baseName(f.name)}.base64.txt`, blob: new Blob([b64], { type: 'text/plain' }) }]
        }
        throw new Error('Carga un archivo o escribe un texto para codificar.')
      }
      const src = f ? await f.text() : ''
      if (!src.trim()) throw new Error('Pega un texto Base64 o carga un archivo que lo contenga.')
      const bytes = base64ToBytes(src)
      // Adivina el tipo por magia para que el descargado abra bien.
      const magic = String.fromCharCode(...bytes.slice(0, 8))
      const type = magic.startsWith('\x89PNG') ? 'image/png'
        : magic.startsWith('\xff\xd8') ? 'image/jpeg'
        : magic.startsWith('%PDF') ? 'application/pdf'
        : magic.startsWith('RIFF') ? 'image/webp'
        : 'application/octet-stream'
      const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'application/pdf': 'pdf', 'image/webp': 'webp' }[type] || 'bin'
      p?.(1)
      return [{ name: `descifrado.${ext}`, blob: new Blob([bytes], { type }) }]
    },
  },

  {
    slug: 'datos-hash',
    name: 'Hash SHA',
    desc: 'Calcula el resumen criptográfico de un archivo o texto para verificar integridad.',
    cat: 'datos',
    accept: '*/*',
    multiple: false,
    text: true,
    textLabel: 'Texto (opcional — tiene prioridad sobre el archivo)',
    opts: [
      {
        kind: 'select',
        id: 'algo',
        label: 'Algoritmo',
        def: 'SHA-256',
        options: [
          { v: 'SHA-1', l: 'SHA-1 (rápido, obsoleto)' },
          { v: 'SHA-256', l: 'SHA-256 (recomendado)' },
          { v: 'SHA-384', l: 'SHA-384' },
          { v: 'SHA-512', l: 'SHA-512' },
        ],
      },
    ],
    async run([f], o, p) {
      p?.(0.3)
      if (f) {
        const buf = new Uint8Array(await f.arrayBuffer())
        const hex = await hashBytes(o.algo, buf)
        return [{ name: `${baseName(f.name)}.hash.txt`, blob: new Blob([`${hex}  ${f.name}\n`], { type: 'text/plain' }), text: hex }]
      }
      throw new Error('Carga un archivo o escribe un texto.')
    },
  },

  {
    slug: 'datos-xml',
    name: 'XML ↔ JSON',
    desc: 'Convierte XML a JSON y JSON a XML sin salir del navegador.',
    cat: 'datos',
    accept: '.xml,.json,.txt',
    multiple: false,
    text: true,
    textLabel: 'Pega aquí tu XML o JSON',
    opts: [
      { kind: 'select', id: 'to', label: 'Convertir a', def: 'json', options: [
        { v: 'json', l: 'JSON' },
        { v: 'xml', l: 'XML' },
      ] },
      { kind: 'select', id: 'mode', label: 'Estilo JSON', def: 'sin-attr', when: { to: 'json' }, options: [
        { v: 'sin-attr', l: 'Limpio (sin atributos)' },
        { v: 'attr', l: 'Con atributos (@)' },
      ] },
    ],
    async run([f], o) {
      const raw = f ? await f.text() : ''
      if (!raw.trim()) throw new Error('Carga un archivo XML/JSON o escribe el contenido.')
      const { XMLParser, XMLBuilder } = await import('fast-xml-parser')
      const base = f ? baseName(f.name) : 'datos'
      if (o.to === 'json') {
        const parser = new XMLParser({
          ignoreAttributes: o.mode !== 'attr',
          attributeNamePrefix: '@',
          allowBooleanAttributes: true,
          trimValues: true,
        })
        let obj
        try {
          obj = parser.parse(raw)
        } catch (e) {
          throw new Error(`El XML no es válido: ${e?.message || e}`)
        }
        return [{ name: `${base}.json`, blob: new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }) }]
      }
      let obj
      try {
        obj = JSON.parse(raw)
      } catch {
        throw new Error('El contenido no es JSON válido.')
      }
      const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        format: true,
        indentBy: '  ',
      })
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(obj)}\n`
      return [{ name: `${base}.xml`, blob: new Blob([xml], { type: 'application/xml' }) }]
    },
  },
]
