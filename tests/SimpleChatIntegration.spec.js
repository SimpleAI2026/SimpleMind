import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('simple-mind-map', () => ({
  default: class {
    constructor(options) {
      this.options = options
      this.view = { scale: 1, setScale() {}, reset() {} }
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

describe('editor with the real SimpleChat runtime', () => {
  afterEach(() => {
    localStorage.removeItem('simplemind-ai-panel-open')
    localStorage.removeItem('simplechat:sidebar-width')
    document.body.innerHTML = ''
  })

  it('loads the vendored chat on first open and restores the saved width', async () => {
    localStorage.setItem('simplechat:sidebar-width', '520')
    localStorage.removeItem('simplemind-ai-panel-open')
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
    expect(wrapper.find('simple-chat').exists()).toBe(false)

    await wrapper.find('.ai-panel-edge-toggle').trigger('click')
    await vi.waitFor(() => {
      expect(wrapper.find('simple-chat').exists()).toBe(true)
    })
    await flushPromises()
    expect(customElements.get('simple-chat')).toBeTruthy()
    expect(wrapper.vm.$.setupState.aiPanelWidth).toBe(520)
    expect(wrapper.find('simple-chat').attributes('storage-key')).toBe('simplemind-chat-integration')

    const vendor = await import('../src/vendor/simplechat/index.js')
    expect(vendor.clampSidebarWidth(1000)).toBe(720)
    wrapper.unmount()
  })
})
