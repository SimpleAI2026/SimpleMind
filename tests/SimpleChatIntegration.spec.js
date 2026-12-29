import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('simple-mind-map', () => ({
  default: class {
    constructor(options) {
      this.options = options
      this.view = { scale: 1, setScale() {}, reset() {} }
      this.execCommand = vi.fn()
      this.renderer = { root: null, activeNodeList: [] }
    }
    on() {}
    getData() { return { data: { uid: 'integration' }, root: { data: { text: '主题' }, children: [] } } }
    setThemeConfig() {}
    setTheme() {}
    resize() {}
    destroy() {}
  },
}))

vi.mock('../src/utils.js', async (importOriginal) => ({
  ...(await importOriginal()),
  showError: vi.fn(),
}))

import EditorView from '../src/views/EditorView.vue'
import vendorManifest from '../src/vendor/simplechat/simplechat.manifest.json'

const CHAT_SHARED_AI_LS_KEY = 'simplemind-simplechat:ai-settings'
const CHAT_SHARED_APPEARANCE_LS_KEY = 'simplemind-simplechat:settings'
const CHAT_AI_MIGRATED_FLAG = 'simplemind-simplechat-ai-settings-migrated'
const CHAT_LEGACY_MIGRATED_FLAG = 'simplemind-simplechat-settings-migrated'
const GLOBAL_AI_LS_KEY = 'simplechat:global-ai-settings'

function clearChatRuntimeStorage() {
  for (const key of [
    CHAT_SHARED_AI_LS_KEY,
    CHAT_SHARED_APPEARANCE_LS_KEY,
    CHAT_AI_MIGRATED_FLAG,
    CHAT_LEGACY_MIGRATED_FLAG,
    GLOBAL_AI_LS_KEY,
    'simplechat:settings',
    'simplemind-ai-panel-open',
    'simplechat:sidebar-width',
  ]) {
    localStorage.removeItem(key)
  }
  for (let i = localStorage.length - 1; i >= 0; i -= 1) {
    const k = localStorage.key(i)
    if (k && k.startsWith('simplemind-chat-')) localStorage.removeItem(k)
  }
}

function installMatchMedia() {
  if (typeof window.matchMedia === 'function') return
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })
}

function saveChatSettings(el, { base, key, model, remember }) {
  const sr = el.shadowRoot
  sr.querySelector('[data-act="settings"]')?.click()
  const baseInput = sr.querySelector('input[data-field="apiBaseUrl"]')
  const keyInput = sr.querySelector('input[data-field="apiKey"]')
  const modelInput = sr.querySelector('input[data-field="model"]')
  const rememberInput = sr.querySelector('input[data-field="rememberKey"]')
  if (base !== undefined) baseInput.value = base
  if (key !== undefined) keyInput.value = key
  if (model !== undefined) modelInput.value = model
  if (remember !== undefined) rememberInput.checked = remember
  const providerRadio = sr.querySelector('input[data-field="provider"][value="openai"]')
  if (providerRadio) providerRadio.checked = true
  sr.querySelector('[data-act="settings-save"]').click()
}

function saveChatAppearance(el, { themeId, toolBg }) {
  const sr = el.shadowRoot
  sr.querySelector('[data-act="settings"]')?.click()
  if (themeId !== undefined) {
    const radio = sr.querySelector(`input[data-field="themeId"][value="${themeId}"]`)
    radio.checked = true
    radio.dispatchEvent(new Event('change', { bubbles: true }))
  }
  if (toolBg !== undefined) {
    const colorInput = sr.querySelector('input[data-field="toolBg"]')
    colorInput.value = toolBg
    colorInput.dispatchEvent(new Event('input', { bubbles: true }))
    colorInput.dispatchEvent(new Event('change', { bubbles: true }))
  }
  sr.querySelector('[data-act="settings-save"]').click()
}

async function mountRealEditor() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div />' } },
      { path: '/map', name: 'editor', component: EditorView },
    ],
  })
  await router.push('/map')
  await router.isReady()
  const wrapper = mount(EditorView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, state: wrapper.vm.$.setupState }
}

describe('editor with the real SimpleChat runtime', () => {
  let prevMatchMedia

  beforeEach(() => {
    prevMatchMedia = window.matchMedia
    installMatchMedia()
    clearChatRuntimeStorage()
  })

  afterEach(() => {
    window.matchMedia = prevMatchMedia
    clearChatRuntimeStorage()
    document.body.innerHTML = ''
  })

  it('ships a vendor bundle matching its manifest hashes and commit metadata', () => {
    const dir = resolve(process.cwd(), 'src/vendor/simplechat')
    const js = readFileSync(resolve(dir, 'simplechat.min.js'))
    const dts = readFileSync(resolve(dir, 'simplechat.min.d.ts'))
    const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
    expect(vendorManifest.name).toBe('simplechat')
    expect(typeof vendorManifest.version).toBe('string')
    expect(vendorManifest.sourceCommit).toMatch(/^[0-9a-f]{40}$/)
    expect(vendorManifest.sha256).toBe(sha256(js))
    expect(vendorManifest.files['simplechat.min.js']).toBe(sha256(js))
    expect(vendorManifest.files['simplechat.min.d.ts']).toBe(sha256(dts))
    expect(dts.toString('utf8')).not.toContain('@simplechat/')
  })

  it('loads the vendored chat on first open, exports helpers, and restores the saved width', async () => {
    localStorage.setItem('simplechat:sidebar-width', '520')
    const { wrapper, state } = await mountRealEditor()
    expect(wrapper.find('simple-chat').exists()).toBe(false)

    await wrapper.find('.ai-panel-edge-toggle').trigger('click')
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').exists()).toBe(true)
    })
    await flushPromises()
    expect(customElements.get('simple-chat')).toBeTruthy()
    expect(state.aiPanelWidth).toBe(520)
    expect(wrapper.find('simple-chat').attributes('storage-key')).toBe('simplemind-chat-integration')
    expect(state.simpleChatFeatures).toEqual({ githubLink: false })

    const vendor = await import('../src/vendor/simplechat/index.js')
    expect(vendor.clampSidebarWidth(1000)).toBe(720)
    expect(vendor.SC_WIDTH_MIN).toBe(320)
    expect(vendor.SC_WIDTH_MAX).toBe(720)
    expect(typeof vendor.loadSidebarWidth).toBe('function')
    expect(typeof vendor.saveSidebarWidth).toBe('function')
    expect(typeof vendor.listThemes).toBe('function')
    expect(typeof vendor.getTheme).toBe('function')
    expect(typeof vendor.getThemeCss).toBe('function')
    expect(typeof vendor.DEFAULT_MODEL).toBe('string')
    expect(typeof vendor.SimpleChatElement).toBe('function')
    expect(Object.getOwnPropertyDescriptor(vendor.SimpleChatElement.prototype, 'settingsStorageKey')?.set).toBeTypeOf('function')
    wrapper.unmount()
  })

  it('migrates legacy shared :settings into :ai-settings before real <simple-chat> mounts', async () => {
    localStorage.setItem(CHAT_SHARED_APPEARANCE_LS_KEY, JSON.stringify({
      apiBaseUrl: 'https://upgrade-old.example/v1',
      model: 'upgrade-old-model',
      apiKey: 'sk-upgrade-from-old-shared',
      rememberKey: true,
      provider: 'openai',
      themeId: 'ocean',
    }))
    localStorage.setItem(CHAT_LEGACY_MIGRATED_FLAG, '1')

    const { wrapper, state } = await mountRealEditor()
    expect(wrapper.find('simple-chat').exists()).toBe(false)
    const migrated = JSON.parse(localStorage.getItem(CHAT_SHARED_AI_LS_KEY))
    expect(migrated).toMatchObject({
      apiBaseUrl: 'https://upgrade-old.example/v1',
      model: 'upgrade-old-model',
      apiKey: 'sk-upgrade-from-old-shared',
      provider: 'openai',
      rememberKey: true,
    })
    expect(migrated).not.toHaveProperty('themeId')

    await state.openAiPanel()
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').exists()).toBe(true)
    })
    await flushPromises()
    const el = wrapper.find('simple-chat').element
    expect(el.engine.config.apiKey).toBe('sk-upgrade-from-old-shared')
    expect(el.engine.config.apiBaseUrl).toBe('https://upgrade-old.example/v1')
    expect(el.engine.config.model).toBe('upgrade-old-model')
    expect(el.engine.config.provider).toBe('openai')
    wrapper.unmount()
  })

  it('shares ⚙ settings and session keys across maps while isolating storage-key history and reusing element', async () => {
    const { wrapper, state } = await mountRealEditor()
    expect(wrapper.find('simple-chat').exists()).toBe(false)

    await state.openAiPanel()
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').exists()).toBe(true)
    })
    await flushPromises()
    await nextTick()

    const el = wrapper.find('simple-chat').element
    expect(el.getAttribute('settings-storage-key')).toBe('simplemind-simplechat')
    expect(el.settingsStorageKey).toBe('simplemind-simplechat')
    const engineBefore = el.engine
    const storageKeyA = el.getAttribute('storage-key')

    saveChatSettings(el, {
      base: 'https://shared-cloud.example.com/v1',
      key: 'sk-shared-remembered',
      model: 'shared-model-x',
      remember: true,
    })

    expect(localStorage.getItem(CHAT_SHARED_AI_LS_KEY)).toContain('sk-shared-remembered')
    expect(JSON.parse(localStorage.getItem(CHAT_SHARED_AI_LS_KEY))).toMatchObject({
      apiBaseUrl: 'https://shared-cloud.example.com/v1',
      model: 'shared-model-x',
      apiKey: 'sk-shared-remembered',
      rememberKey: true,
    })
    expect(localStorage.getItem(GLOBAL_AI_LS_KEY)).toBeNull()
    expect(el.engine.config.apiKey).toBe('sk-shared-remembered')
    expect(el.engine.config.apiBaseUrl).toBe('https://shared-cloud.example.com/v1')
    expect(el.engine.config.provider).toBe('openai')
    expect(el.provider).toBe('openai')

    saveChatAppearance(el, { themeId: 'ocean', toolBg: '#112233' })
    expect(JSON.parse(localStorage.getItem(CHAT_SHARED_AI_LS_KEY))).toMatchObject({
      apiBaseUrl: 'https://shared-cloud.example.com/v1',
      model: 'shared-model-x',
      apiKey: 'sk-shared-remembered',
      rememberKey: true,
    })
    const appearanceAfterSave = JSON.parse(localStorage.getItem(CHAT_SHARED_APPEARANCE_LS_KEY))
    expect(appearanceAfterSave.themeId).toBe('ocean')
    expect(appearanceAfterSave.toolStyle?.bg).toBe('#112233')
    expect(localStorage.getItem(CHAT_SHARED_APPEARANCE_LS_KEY)).not.toContain('sk-shared-remembered')
    expect(el.engine.config.apiKey).toBe('sk-shared-remembered')

    // Changing selection-driven system prompt and storage-key must not wipe saved Key
    state.activeNodes = [{ data: { text: '新选中主题' } }]
    await nextTick()
    expect(el.engine.config.systemPrompt).toContain('新选中主题')
    expect(el.engine.config.apiKey).toBe('sk-shared-remembered')

    state.mapChatId = 'map-b'
    await nextTick()
    await flushPromises()
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').attributes('storage-key')).toBe('simplemind-chat-map-b')
    })

    const elAfterSwitch = wrapper.find('simple-chat').element
    expect(elAfterSwitch).toBe(el)
    expect(elAfterSwitch.engine).not.toBe(engineBefore)
    expect(elAfterSwitch.engine.config.apiKey).toBe('sk-shared-remembered')
    expect(elAfterSwitch.engine.config.apiBaseUrl).toBe('https://shared-cloud.example.com/v1')
    expect(elAfterSwitch.engine.config.model).toBe('shared-model-x')
    expect(elAfterSwitch.engine.config.provider).toBe('openai')
    const toolNames = elAfterSwitch.engine.tools.list().map((t) => t.name).sort()
    expect(toolNames).toEqual(['add_child_nodes', 'get_selected_node'])
    expect(localStorage.getItem('simplemind-chat-integration:settings')).toBeNull()
    expect(localStorage.getItem('simplemind-chat-map-b:settings')).toBeNull()

    // rememberKey=false session-only API key persists across maps in memory only
    saveChatSettings(el, { key: 'sk-session-memory-only', remember: false })
    expect(el.engine.config.apiKey).toBe('sk-session-memory-only')
    state.mapChatId = 'map-c'
    await nextTick()
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').attributes('storage-key')).toBe('simplemind-chat-map-c')
      expect(el.engine.config.apiKey).toBe('sk-session-memory-only')
    })
    expect(el.engine.config.provider).toBe('openai')
    expect(el.engine.config.apiBaseUrl).toBe('https://shared-cloud.example.com/v1')
    for (let i = 0; i < localStorage.length; i += 1) {
      const raw = localStorage.getItem(localStorage.key(i)) || ''
      expect(raw).not.toContain('sk-session-memory-only')
    }
    expect(el.engine).not.toBe(engineBefore)
    expect(storageKeyA).toBe('simplemind-chat-integration')
    saveChatSettings(el, { key: 'sk-session-slot-cleanup', remember: true })
    expect(localStorage.getItem('simplemind-chat-map-c:settings')).toBeNull()
    wrapper.unmount()
  })

  it('hides without unmounting on close (stream/session/draft survive) and focuses on repeated AI生成', async () => {
    const { wrapper, state } = await mountRealEditor()
    await state.openAiPanel()
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').exists()).toBe(true)
    })
    await flushPromises()
    await nextTick()

    const el = wrapper.find('simple-chat').element
    const textarea = el.shadowRoot.querySelector('textarea')
    textarea.value = '尚未发送的草稿 draft'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))

    // Close via real SimpleChat header close button
    el.shadowRoot.querySelector('[data-act="close"]').click()
    await nextTick()
    expect(state.aiPanelOpen).toBe(false)
    expect(localStorage.getItem('simplemind-ai-panel-open')).toBe('0')
    expect(el.isConnected).toBe(true)
    expect(wrapper.find('.ai-side-panel').element.style.display).toBe('none')
    expect(state.aiPanelMounted).toBe(true)

    await state.openAiPanel()
    await nextTick()
    expect(state.aiPanelOpen).toBe(true)
    expect(wrapper.find('simple-chat').element).toBe(el)
    expect(el.shadowRoot.querySelector('textarea').value).toBe('尚未发送的草稿 draft')
    wrapper.unmount()
  })

  it('passes localized stopping label to real SimpleChat element and updates it with language', async () => {
    const { wrapper, state } = await mountRealEditor()
    expect(state.settings.language).toBe('zh-CN')
    await state.openAiPanel()
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').exists()).toBe(true)
    })
    await flushPromises()
    await nextTick()

    const el = wrapper.find('simple-chat').element
    expect(el.labels.stopping).toBe('停止中…')

    state.settings.language = 'en-US'
    await nextTick()
    await flushPromises()
    expect(el.labels.stopping).toBe('Stopping…')
    wrapper.unmount()
  })

  it('renders message timestamps and date divider by default and toggles them via features.messageTime', async () => {
    localStorage.setItem(CHAT_SHARED_AI_LS_KEY, JSON.stringify({
      apiBaseUrl: 'https://time.example.com/v1',
      apiKey: 'sk-time-key',
      model: 'time-model',
      provider: 'openai',
      rememberKey: true,
    }))
    localStorage.setItem(CHAT_AI_MIGRATED_FLAG, '1')

    const sseResponse = (chunks) => {
      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        start(controller) {
          for (const chunk of chunks) {
            controller.enqueue(encoder.encode(chunk === '[DONE]' ? 'data: [DONE]\n\n' : `data: ${JSON.stringify(chunk)}\n\n`))
          }
          controller.close()
        },
      })
      return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
    }
    const fetchMock = vi.fn(async () => sseResponse([
      { choices: [{ delta: { role: 'assistant', content: '时间回复' }, finish_reason: null }] },
      { choices: [{ delta: {}, finish_reason: 'stop' }] },
      '[DONE]',
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const { SimpleChatSidebar } = await import('../src/components/SimpleChatSidebar.js')
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: {
        open: true,
        layout: 'panel',
        storageKey: 'simplemind-chat-time-test',
        settingsStorageKey: 'simplemind-simplechat',
        features: { githubLink: false },
        themeStyle: { '--sc-muted': 'rgb(12, 34, 56)', '--sc-border': 'rgb(98, 76, 54)' },
        config: { temperature: 0.6 },
      },
    })
    try {
      const el = wrapper.vm.getElement()
      await vi.waitFor(() => expect(el.engine).toBeTruthy())
      const engineBefore = el.engine
      const res = await wrapper.vm.sendMessage('测试时间戳消息')
      expect(res.ok).toBe(true)
      await vi.waitFor(() => {
        expect(el.shadowRoot.querySelector('.sc-messages').textContent).toContain('时间回复')
        expect(el.shadowRoot.querySelectorAll('.sc-msg-time').length).toBeGreaterThanOrEqual(2)
      })

      const userTime = el.shadowRoot.querySelector('.sc-msg.user .sc-msg-time')
      const assistantTime = el.shadowRoot.querySelector('.sc-msg.assistant .sc-msg-time')
      for (const node of [userTime, assistantTime]) {
        expect(node).toBeTruthy()
        expect(node.textContent.trim()).toMatch(/^\d{2}:\d{2}$/)
        expect(node.getAttribute('title')).toBeTruthy()
        expect(node.hidden).toBe(false)
        expect(getComputedStyle(node).color).toMatch(/(--sc-muted|rgb\(12, 34, 56\))/)
      }
      const dividers = Array.from(el.shadowRoot.querySelectorAll('.sc-date-divider'))
      expect(dividers).toHaveLength(1)
      expect(dividers[0].hidden).toBe(false)
      expect(getComputedStyle(dividers[0]).color).toMatch(/(--sc-muted|rgb\(12, 34, 56\))/)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const timeNodesBefore = Array.from(el.shadowRoot.querySelectorAll('.sc-msg-time'))
      const dividerBefore = dividers[0]
      await wrapper.setProps({ features: { githubLink: false, messageTime: false } })
      await nextTick()
      const timeNodesOff = Array.from(el.shadowRoot.querySelectorAll('.sc-msg-time'))
      const dividerNodesOff = Array.from(el.shadowRoot.querySelectorAll('.sc-date-divider'))
      expect(timeNodesOff).toHaveLength(timeNodesBefore.length)
      expect(dividerNodesOff).toHaveLength(1)
      expect(dividerNodesOff[0]).toBe(dividerBefore)
      for (let i = 0; i < timeNodesBefore.length; i += 1) {
        expect(timeNodesOff[i]).toBe(timeNodesBefore[i])
      }
      for (const node of [...timeNodesOff, ...dividerNodesOff]) {
        expect(node.hidden).toBe(true)
      }
      expect(el.engine).toBe(engineBefore)
      expect(el.shadowRoot.querySelector('.sc-messages').textContent).toContain('时间回复')

      await wrapper.setProps({ features: { githubLink: false, messageTime: true } })
      await nextTick()
      for (const node of [...timeNodesOff, ...dividerNodesOff]) {
        expect(node.hidden).toBe(false)
      }
      expect(el.shadowRoot.querySelector('.sc-date-divider')).toBe(dividerBefore)
      expect(el.engine).toBe(engineBefore)
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
      try { indexedDB.deleteDatabase('simplechat:simplemind-chat-time-test') } catch {}
    }
  })
})
