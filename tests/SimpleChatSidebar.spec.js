import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/vendor/simplechat/simplechat.min.js', () => ({}))

import { SimpleChatSidebar } from '../src/components/SimpleChatSidebar.js'

class FakeSimpleChat extends HTMLElement {
  constructor() {
    super()
    this._open = false
    this.features = {}
    if (FakeSimpleChat.omitOptional) {
      this.focusComposer = vi.fn()
      this.sendMessage = vi.fn(async (text) => ({ ok: true, text }))
      this.stop = vi.fn()
      this.newThread = vi.fn()
      this.selectThread = vi.fn()
      return
    }
    this.configCalls = []
    this.toolCalls = []
    this.themeCalls = []
    this.themeCssCalls = []
    this.labelCalls = []
    this.uploadHandlerCalls = []
    this.setConfig = vi.fn((partial) => { this.configCalls.push(partial) })
    this.setTools = vi.fn((tools) => { this.toolCalls.push(tools) })
    this.setLabels = vi.fn((labels, opts) => { this.labelCalls.push([labels, opts]) })
    this.applyThemeCss = vi.fn((css) => { this.themeCssCalls.push(css) })
    this.setTheme = vi.fn((id, opts) => { this.themeCalls.push([id, opts]); return id })
    this.setUploadHandler = vi.fn((fn) => { this.uploadHandlerCalls.push(fn) })
    this.focusComposer = vi.fn()
    this.sendMessage = vi.fn(async (text, opts) => ({ ok: true, text, opts }))
    this.stop = vi.fn()
    this.newThread = vi.fn()
    this.selectThread = vi.fn((id) => id)
    this.setToolStyle = vi.fn()
    this.getUiStyle = vi.fn(() => ({ themeId: 'mint' }))
    this.getToolStyle = vi.fn(() => ({}))
    this.setHostSettingsSlot = vi.fn()
    this.getWidth = vi.fn(() => 400)
    this.setWidth = vi.fn()
  }
  get open() {
    return this._open
  }
  set open(v) {
    this._open = !!v
    if (v) this.setAttribute('open', '')
    else this.removeAttribute('open')
  }
}
if (!customElements.get('simple-chat')) customElements.define('simple-chat', FakeSimpleChat)

function makeTool(name, tag = 'v1') {
  return {
    name,
    description: `desc-${tag}`,
    parameters: { type: 'object', properties: {} },
    handler: vi.fn(async () => tag),
  }
}

describe('SimpleChatSidebar embedding contract', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('passes only defined config keys (null clears) and never injects empty apiKey', async () => {
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: { config: { systemPrompt: '提示', temperature: 0.6 }, open: false },
    })
    const el = wrapper.vm.getElement()
    expect(el.configCalls).toEqual([{ systemPrompt: '提示', temperature: 0.6 }])
    expect(el.configCalls[0]).not.toHaveProperty('apiKey')
    expect(el.getAttribute('api-base-url')).toBeNull()
    expect(el.getAttribute('model')).toBeNull()

    await wrapper.setProps({ config: { systemPrompt: '提示', temperature: 0.6, apiKey: null } })
    expect(el.configCalls.at(-1)).toEqual({ systemPrompt: '提示', temperature: 0.6, apiKey: null })

    await wrapper.setProps({ config: { systemPrompt: '提示', temperature: 0.6 } })
    expect(el.configCalls.at(-1)).not.toHaveProperty('apiKey')
    wrapper.unmount()
  })

  it('reconciles tools via setTools including handler update and removal', async () => {
    const toolA1 = makeTool('tool_a', 'v1')
    const toolB = makeTool('tool_b')
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: { tools: [toolA1, toolB] },
    })
    const el = wrapper.vm.getElement()
    expect(el.toolCalls).toHaveLength(1)
    expect(el.toolCalls[0].map((t) => t.name)).toEqual(['tool_a', 'tool_b'])

    const toolA2 = makeTool('tool_a', 'v2')
    await wrapper.setProps({ tools: [toolA2] })
    expect(el.toolCalls).toHaveLength(2)
    expect(el.toolCalls[1]).toHaveLength(1)
    expect(el.toolCalls[1][0].handler).toBe(toolA2.handler)
    wrapper.unmount()
  })

  it('open toggling only updates el.open without re-running setConfig or theme CSS', async () => {
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: { open: true, themeCss: ':host { --sc-primary: red; }' },
    })
    const el = wrapper.vm.getElement()
    el.setConfig.mockClear()
    el.applyThemeCss.mockClear()
    el.setTheme.mockClear()

    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    expect(el.open).toBe(true)
    expect(el.setConfig).not.toHaveBeenCalled()
    expect(el.applyThemeCss).not.toHaveBeenCalled()
    expect(el.setTheme).not.toHaveBeenCalled()

    await wrapper.setProps({ themeCss: ':host { --sc-primary: blue; }' })
    expect(el.applyThemeCss).toHaveBeenCalledTimes(1)
    expect(el.applyThemeCss).toHaveBeenCalledWith(':host { --sc-primary: blue; }')
    expect(el.setConfig).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('updates labels and features in place during streaming without setConfig', async () => {
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: { labels: { placeholder: '初始' }, features: { githubLink: true } },
    })
    const el = wrapper.vm.getElement()
    el.setConfig.mockClear()
    expect(el.setLabels).toHaveBeenLastCalledWith({ placeholder: '初始' }, { replace: true })
    expect(el.features.githubLink).toBe(true)

    await wrapper.setProps({ labels: { placeholder: '新占位' }, features: { githubLink: false } })
    expect(el.setLabels).toHaveBeenLastCalledWith({ placeholder: '新占位' }, { replace: true })
    expect(el.features.githubLink).toBe(false)
    expect(el.setConfig).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('forwards detail events once, resize with phase, and removes listeners on unmount', () => {
    const wrapper = mount(SimpleChatSidebar, { attachTo: document.body })
    const el = wrapper.vm.getElement()

    const pairs = [
      ['sc-settings', 'settings', { model: 'm' }],
      ['sc-upload-error', 'upload-error', { name: 'a.png', reason: 'type' }],
      ['sc-stream-start', 'stream-start', { threadId: 't1' }],
      ['sc-stream-end', 'stream-end', { reason: 'done', threadId: 't1' }],
      ['sc-error', 'error', { message: 'boom' }],
      ['sc-thread-change', 'thread-change', { threadId: 't2' }],
    ]
    for (const [domType, emitName, detail] of pairs) {
      el.dispatchEvent(new CustomEvent(domType, { detail }))
      expect(wrapper.emitted(emitName)).toEqual([[detail]])
    }

    el.dispatchEvent(new CustomEvent('sc-resize', { detail: { width: 560, phase: 'move' } }))
    el.dispatchEvent(new CustomEvent('sc-resize', { detail: { width: 600, phase: 'end' } }))
    el.dispatchEvent(new CustomEvent('sc-resize', { detail: { width: 'invalid' } }))
    expect(wrapper.emitted('resize')).toEqual([
      [{ width: 560, phase: 'move' }],
      [{ width: 600, phase: 'end' }],
    ])

    el.dispatchEvent(new CustomEvent('sc-close'))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toEqual([[false]])

    const removeSpy = vi.spyOn(el, 'removeEventListener')
    wrapper.unmount()
    expect(removeSpy.mock.calls.map((c) => c[0]).filter((t) => t.startsWith('sc-')).sort()).toEqual([
      'sc-close',
      'sc-error',
      'sc-resize',
      'sc-settings',
      'sc-stream-end',
      'sc-stream-start',
      'sc-thread-change',
      'sc-upload-error',
    ])
    el.dispatchEvent(new CustomEvent('sc-close'))
  })

  it('exposes all control methods and emits no empty settings-storage-key attribute', async () => {
    const wrapper = mount(SimpleChatSidebar, { attachTo: document.body })
    const el = wrapper.vm.getElement()
    expect(el.getAttribute('settings-storage-key')).toBeNull()

    await wrapper.setProps({ settingsStorageKey: 'simplemind-simplechat' })
    expect(el.getAttribute('settings-storage-key')).toBe('simplemind-simplechat')
    await wrapper.setProps({ settingsStorageKey: '' })
    expect(el.getAttribute('settings-storage-key')).toBeNull()

    const vm = wrapper.vm
    expect(vm.getElement()).toBe(el)
    vm.setTheme('ocean')
    expect(el.setTheme).toHaveBeenCalledWith('ocean')
    vm.setToolStyle({ bg: '#111' })
    expect(el.setToolStyle).toHaveBeenCalledWith({ bg: '#111' }, undefined)
    expect(vm.getUiStyle()).toEqual({ themeId: 'mint' })
    expect(vm.getToolStyle()).toEqual({})
    vm.setHostSettingsSlot(null)
    expect(el.setHostSettingsSlot).toHaveBeenCalledWith(null)
    const uploadFn = () => null
    vm.setUploadHandler(uploadFn)
    expect(el.setUploadHandler).toHaveBeenLastCalledWith(uploadFn)
    expect(vm.getWidth()).toBe(400)
    vm.setWidth(520, { persist: true })
    expect(el.setWidth).toHaveBeenCalledWith(520, { persist: true })

    vm.focusComposer()
    expect(el.focusComposer).toHaveBeenCalledTimes(1)
    const res = await vm.sendMessage('你好', { x: 1 })
    expect(res.ok).toBe(true)
    expect(el.sendMessage).toHaveBeenCalledWith('你好', { x: 1 })
    vm.stop()
    expect(el.stop).toHaveBeenCalledTimes(1)
    vm.newThread()
    expect(el.newThread).toHaveBeenCalledTimes(1)
    vm.selectThread('th-9')
    expect(el.selectThread).toHaveBeenCalledWith('th-9')
    const tools = [makeTool('t')]
    vm.setTools(tools)
    expect(el.setTools).toHaveBeenLastCalledWith(tools)
    wrapper.unmount()
  })

  it('supports legacy elements without new optional methods', async () => {
    const wrapper = mount(SimpleChatSidebar, { attachTo: document.body })
    const el = wrapper.vm.getElement()
    el.setConfig = undefined
    el.setTheme = undefined
    el.applyThemeCss = undefined
    el.setLabels = undefined
    el.setUploadHandler = undefined
    el.setTools = undefined
    el.registerTool = vi.fn()

    await wrapper.setProps({
      themeId: 'dark',
      config: { systemPrompt: 's' },
      labels: { title: 'x' },
      tools: [makeTool('legacy_tool')],
    })
    await nextTick()
    expect(el.getAttribute('theme-id')).toBe('dark')
    expect(el.registerTool).toHaveBeenCalled()
    expect(wrapper.vm.setUploadHandler(null)).toBeUndefined()
    wrapper.unmount()
  })
  it('handles omitted optional element methods at mount, upload prop change, and cleanup errors', async () => {
    FakeSimpleChat.omitOptional = true
    let wrapper
    try {
      const upload1 = () => 'a'
      wrapper = mount(SimpleChatSidebar, {
        attachTo: document.body,
        props: { onUploadFile: upload1, labels: { title: 'T' } },
      })
      const el = wrapper.vm.getElement()
      expect(el.features).toEqual({})
      await wrapper.setProps({ onUploadFile: null })
      expect(wrapper.vm.focusComposer()).toBeUndefined()
      expect(await wrapper.vm.sendMessage('hi')).toEqual({ ok: true, text: 'hi' })
      el.dispatchEvent(new CustomEvent('sc-resize'))
      el.dispatchEvent(new CustomEvent('sc-resize', { detail: { width: 480, phase: '' } }))
      expect(wrapper.emitted('resize')).toEqual([[{ width: 480 }]])

      const origRemove = el.removeEventListener.bind(el)
      let threwOnce = false
      vi.spyOn(el, 'removeEventListener').mockImplementation((...args) => {
        if (args[0] === 'sc-settings' && !threwOnce) {
          threwOnce = true
          throw new Error('remove failed')
        }
        return origRemove(...args)
      })
      wrapper.unmount()
      wrapper = null
    } finally {
      FakeSimpleChat.omitOptional = false
      if (wrapper) wrapper.unmount()
    }
  })

  it('sendMessage resolves busy fallback once unmounted (elRef cleared)', async () => {
    const wrapper = mount(SimpleChatSidebar, { attachTo: document.body })
    const vm = wrapper.vm
    wrapper.unmount()
    const res = await vm.sendMessage('after unmount')
    expect(res.ok).toBe(false)
    expect(res.reason).toBe('busy')
  })

  it('handles null config, labels, features, tools and themeStyle props safely', async () => {
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: { config: null, labels: null, features: null, tools: null, themeStyle: null },
    })
    await wrapper.setProps({ labels: null, features: null, tools: null })
    const el = wrapper.vm.getElement()
    expect(el.setLabels).toHaveBeenLastCalledWith({}, { replace: true })
    expect(el.features).toEqual({})
    expect(el.setTools).toHaveBeenLastCalledWith([])
    wrapper.unmount()
  })
})
