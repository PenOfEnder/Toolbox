import Papa from 'papaparse'
import { load as yamlLoad, dump as yamlDump } from 'js-yaml'

// ---------------------------------------------------------------- JSON / YAML
export function jsonToYaml(text) {
  return yamlDump(JSON.parse(text), { noRefs: true, lineWidth: 100 })
}

export function yamlToJson(text) {
  return JSON.stringify(yamlLoad(text), null, 2)
}

// -------------------------------------------------------------- JSON / CSV
// Aplana un solo nivel de anidamiento para que la tabla sea legible.
function cell(v) {
  if (v == null) return ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export function jsonToCsv(text, delimiter = ',') {
  const data = JSON.parse(text)
  const rows = Array.isArray(data) ? data : [data]
  if (!rows.length) return ''
  const keys = []
  for (const r of rows) {
    if (r && typeof r === 'object' && !Array.isArray(r)) {
      for (const k of Object.keys(r)) if (!keys.includes(k)) keys.push(k)
    } else {
      if (!keys.includes('value')) keys.push('value')
      break
    }
  }
  const flat = rows.map((r) =>
    r && typeof r === 'object' && !Array.isArray(r)
      ? keys.map((k) => cell(r[k]))
      : [cell(r)]
  )
  return Papa.unparse({ fields: keys, data: flat }, { delimiter })
}

export function delimitedToJson(text, delimiter = ',') {
  const { data, errors } = Papa.parse(text.trim(), {
    delimiter,
    header: true,
    dynamicTyping: true,
    skipEmptyLines: 'greedy',
  })
  if (errors.length && !data.length) throw new Error(errors[0].message)
  return JSON.stringify(data, null, 2)
}

export function jsonToDelimited(text, delimiter = ',') {
  const data = JSON.parse(text)
  const rows = Array.isArray(data) ? data : [data]
  if (!rows.length) return ''
  const flat = rows.map((r) =>
    r && typeof r === 'object' && !Array.isArray(r)
      ? Object.entries(r).map(([, v]) => cell(v))
      : [cell(r)]
  )
  return Papa.unparse({ data: flat }, { delimiter })
}

// ------------------------------------------------------------------ Base64
export async function fileToBase64(file) {
  const buf = new Uint8Array(await file.arrayBuffer())
  let bin = ''
  const CH = 0x8000
  for (let i = 0; i < buf.length; i += CH) {
    bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH))
  }
  return btoa(bin)
}

export function base64ToBytes(b64) {
  const clean = b64.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// -------------------------------------------------------------------- Hash
export async function hashBytes(algo, data) {
  const buf = await crypto.subtle.digest(
    algo,
    data instanceof Uint8Array ? data : new TextEncoder().encode(data)
  )
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
