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

const CHAT_SHARED_LS_KEY = 'simplemind-simplechat:settings'
const CHAT_MIGRATED_FLAG = 'simplemind-simplechat-settings-migrated'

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
    localStorage.removeItem('simplemind-ai-panel-open')
    localStorage.removeItem('simplechat:sidebar-width')
    localStorage.removeItem(CHAT_SHARED_LS_KEY)
    localStorage.removeItem(CHAT_MIGRATED_FLAG)
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i)
      if (k && k.startsWith('simplemind-chat-')) localStorage.removeItem(k)
    }
  })

  afterEach(() => {
    window.matchMedia = prevMatchMedia
    localStorage.removeItem('simplemind-ai-panel-open')
    localStorage.removeItem('simplechat:sidebar-width')
    localStorage.removeItem(CHAT_SHARED_LS_KEY)
    localStorage.removeItem(CHAT_MIGRATED_FLAG)
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i)
      if (k && k.startsWith('simplemind-chat-')) localStorage.removeItem(k)
    }
    document.body.innerHTML = ''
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

    expect(localStorage.getItem(CHAT_SHARED_LS_KEY)).toContain('sk-shared-remembered')
    expect(el.engine.config.apiKey).toBe('sk-shared-remembered')
    expect(el.engine.config.apiBaseUrl).toBe('https://shared-cloud.example.com/v1')
    expect(el.engine.config.provider).toBe('openai')
    expect(el.provider).toBe('openai')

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
})
