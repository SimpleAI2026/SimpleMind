import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

const outDir = resolve(process.argv[2] || 'dist')
// 优化前入口 gzip 为 385.33 kB；拆分后实测约 154 kB，预留余量。
const ENTRY_GZIP_BUDGET_KB = 200

const forbidden = [
  'sc-builtin-ai-status',
  'SimpleChatElement',
  'smm-mind-map-container',
  'jsonrepair',
  'Unexpected end of json string',
  '{{REPLACE:cardData BEGIN}}',
]

function fail(message) {
  console.error('Bundle check failed: ' + message)
  process.exit(1)
}

const htmlPath = join(outDir, 'index.html')
if (!existsSync(htmlPath)) fail(htmlPath + ' does not exist; run the build first')

function listJs(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return listJs(path)
    return entry.isFile() && entry.name.endsWith('.js') ? [path] : []
  })
}

const html = readFileSync(htmlPath, 'utf8')
const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0])
const entryTag = scripts.find((tag) => /\btype=["']module["']/.test(tag))
const entrySrc = entryTag?.match(/\bsrc=["']([^"']+)["']/)?.[1]
if (!entrySrc) fail('module entry not found in index.html')

const entryPath = join(outDir, entrySrc.replace(/^\.?\//, ''))
if (!existsSync(entryPath)) fail('entry file not found: ' + entryPath)

const files = listJs(join(outDir, 'assets'))
const contents = new Map(files.map((file) => [file, readFileSync(file, 'utf8')]))
const name = (file) => relative(outDir, file).split(sep).join('/')
const gzipKb = (file) => gzipSync(readFileSync(file)).length / 1000

// Follow static imports only; dynamic import() boundaries are intentionally excluded.
const initial = new Set()
function visit(file) {
  if (initial.has(file)) return
  initial.add(file)
  const source = contents.get(file) ?? readFileSync(file, 'utf8')
  const staticImport = /(?:\bimport\s*|\bexport\s*[^'";]*?\bfrom\s*)["'](\.{1,2}\/[^"']+)["']|\bimport\s*[^'";()]*?\bfrom\s*["'](\.{1,2}\/[^"']+)["']/g
  for (const match of source.matchAll(staticImport)) {
    const dependency = resolve(dirname(file), match[1] || match[2])
    if (existsSync(dependency)) visit(dependency)
  }
}
visit(entryPath)

for (const link of html.matchAll(/<link\b[^>]*>/g)) {
  if (!/\brel=["']modulepreload["']/.test(link[0])) continue
  const href = link[0].match(/\bhref=["']([^"']+)["']/)?.[1]
  if (href) {
    const path = join(outDir, href.replace(/^\.?\//, ''))
    if (existsSync(path)) visit(path)
  }
}

for (const file of initial) {
  const source = readFileSync(file, 'utf8')
  for (const marker of forbidden) {
    if (source.includes(marker)) fail(name(file) + ' is loaded at startup and contains forbidden marker: ' + marker)
  }
}

const entryGzip = gzipKb(entryPath)
const initialGzip = [...initial].reduce((sum, file) => sum + gzipKb(file), 0)
if (entryGzip > ENTRY_GZIP_BUDGET_KB || initialGzip > ENTRY_GZIP_BUDGET_KB) {
  fail('startup gzip ' + initialGzip.toFixed(2) + ' kB exceeds budget ' + ENTRY_GZIP_BUDGET_KB + ' kB')
}

function requireLazyChunk(label, predicate) {
  const matches = files.filter((file) => !initial.has(file) && predicate(file, contents.get(file)))
  if (!matches.length) fail('missing independent lazy chunk: ' + label)
  return matches
}

const editor = requireLazyChunk('EditorView', (file, source) =>
  /(?:^|\/)EditorView-[^/]+\.js$/.test(name(file)) && source.includes('mindMapContainer'))
const engine = requireLazyChunk('simple-mind-map', (_file, source) => source.includes('smm-mind-map-container'))
const chat = requireLazyChunk('SimpleChat', (_file, source) => source.includes('sc-builtin-ai-status'))
const ai = requireLazyChunk('libai/jsonrepair', (_file, source) => source.includes('Unexpected end of json string'))

if (chat.some((file) => editor.includes(file) || engine.includes(file))) {
  fail('SimpleChat runtime must be separate from the editor chunk')
}

console.log('Bundle check passed: ' + outDir)
for (const [label, group] of [
  ['entry', [entryPath]],
  ['editor', editor],
  ['simplechat', chat],
  ['builtin-ai', ai],
]) {
  for (const file of group) {
    const size = readFileSync(file).length / 1000
    console.log('  ' + label + ': ' + name(file) + ' ' + size.toFixed(2) + ' kB / gzip ' + gzipKb(file).toFixed(2) + ' kB')
  }
}
console.log('  startup gzip total: ' + initialGzip.toFixed(2) + ' kB (budget ' + ENTRY_GZIP_BUDGET_KB + ' kB)')
