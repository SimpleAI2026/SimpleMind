import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')

function readJson(rel) {
  return JSON.parse(readFileSync(join(rootDir, rel), 'utf8'))
}

describe('MV3 extension manifest contract', () => {
  it('keeps permissions to storage only and scopes host_permissions to SimpleChat cloud requests', () => {
    const manifest = readJson('extension/manifest.json')
    expect(manifest.manifest_version).toBe(3)
    expect(manifest.permissions).toEqual(['storage'])
    expect(manifest.host_permissions).toEqual([
      'https://*/*',
      'http://localhost/*',
      'http://127.0.0.1/*',
    ])
    expect(manifest.host_permissions).not.toContain('http://*/*')
    expect(manifest.host_permissions).not.toContain('<all_urls>')
    expect(manifest.permissions).not.toContain('tabs')
    expect(manifest.permissions).not.toContain('activeTab')
    expect(manifest.permissions).not.toContain('scripting')
    expect(manifest.description).not.toMatch(/No API keys/i)
    expect(manifest.description).toMatch(/Gemini Nano|Built-in AI/)
    expect(manifest.description).toMatch(/SimpleChat/)
    expect(manifest.description).toMatch(/OpenAI-compatible/)
  })

  it('uses local MV3 service worker and default CSP without eval or remote scripts', () => {
    const manifest = readJson('extension/manifest.json')
    expect(manifest.background).toEqual({ service_worker: 'background.js', type: 'module' })
    if (manifest.content_security_policy) {
      expect(JSON.stringify(manifest.content_security_policy)).not.toContain('unsafe-eval')
      expect(JSON.stringify(manifest.content_security_policy)).not.toMatch(/https?:\/\//)
    }
    const bg = readFileSync(join(rootDir, 'extension/background.js'), 'utf8')
    expect(bg).not.toMatch(/https?:\/\//)
    expect(bg).not.toMatch(/\beval\s*\(|new Function\s*\(/)
  })
})
