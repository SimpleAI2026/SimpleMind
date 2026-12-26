import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const control = vi.hoisted(() => ({ fail: true, showError: vi.fn() }))

vi.mock('simple-mind-map', () => ({
  default: class {
    constructor() { this.view = { scale: 1, setScale() {}, reset() {} } }
    on() {}
    getData() { return {} }
    setThemeConfig() {}
    resize() {}
    destroy() {}
  },
}))
vi.mock('../src/utils.js', () => ({
  showError: control.showError,
  exportMindMap: vi.fn(),
  importFileToMindMap: vi.fn(),
  switchTextNoteMode: vi.fn(),
  buildCardHtml: vi.fn(),
  debugLog: vi.fn(),
}))
vi.mock('../src/vendor/simplechat/index.js', () => {
  if (control.fail) throw new Error('chunk failed')
  return {}
})

import EditorView from '../src/views/EditorView.vue'

describe('SimpleChat loading failure', () => {
  it('keeps the editor usable and reports a retryable loading failure', async () => {
    localStorage.removeItem('simplemind-ai-panel-open')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/map', name: 'editor', component: EditorView }],
    })
    await router.push('/map')
    const wrapper = mount(EditorView, { attachTo: document.body, global: { plugins: [router] } })
    await flushPromises()
    const state = wrapper.vm.$.setupState
    await state.aiGenerate()
    expect(state.aiPanelOpen).toBe(false)
    expect(state.aiPanelWidth).toBe(400)
    expect(control.showError).toHaveBeenCalled()
    expect(state.mindMapRef).toBeTruthy()
    expect(wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)
    wrapper.unmount()
  })
})
