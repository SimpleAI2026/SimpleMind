import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/vendor/simplechat/simplechat.min.js', () => ({}))

import { SimpleChatSidebar } from '../src/components/SimpleChatSidebar.js'

class FakeSimpleChat extends HTMLElement {
  constructor() {
    super()
    this.setConfig = vi.fn()
    this.setTheme = vi.fn()
    this.applyThemeCss = vi.fn()
    this.registerTool = vi.fn()
  }
}
if (!customElements.get('simple-chat')) customElements.define('simple-chat', FakeSimpleChat)

describe('SimpleChatSidebar updates', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('updates configuration and theme independently', async () => {
    const tool = { name: 'get_selected_node' }
    const wrapper = mount(SimpleChatSidebar, {
      attachTo: document.body,
      props: {
        config: { systemPrompt: 'initial', temperature: 0.6 },
        tools: [tool],
        themeId: 'mint',
        themeCss: ':host { color: black; }',
      },
    })
    const el = wrapper.vm.getElement()
    expect(el.setConfig).toHaveBeenCalledTimes(1)
    expect(el.setTheme).toHaveBeenCalledTimes(1)
    expect(el.applyThemeCss).toHaveBeenCalledTimes(1)
    expect(el.registerTool).toHaveBeenCalledWith(tool)

    await wrapper.setProps({ config: { systemPrompt: 'selected node', temperature: 0.6 } })
    expect(el.setConfig).toHaveBeenLastCalledWith(expect.objectContaining({ systemPrompt: 'selected node' }))
    await wrapper.setProps({ config: { systemPrompt: 'selected node', temperature: 0.2 } })
    expect(el.setConfig).toHaveBeenLastCalledWith(expect.objectContaining({ temperature: 0.2 }))
    expect(el.setConfig).toHaveBeenCalledTimes(3)
    expect(el.setTheme).toHaveBeenCalledTimes(1)
    expect(el.applyThemeCss).toHaveBeenCalledTimes(1)

    await wrapper.setProps({ themeCss: ':host { color: white; }' })
    expect(el.applyThemeCss).toHaveBeenLastCalledWith(':host { color: white; }')
    expect(el.setConfig).toHaveBeenCalledTimes(3)

    await wrapper.setProps({ themeId: '', theme: 'dark' })
    expect(el.setTheme).toHaveBeenLastCalledWith('dark', { persist: false })

    await wrapper.setProps({ theme: '' , themeCss: '' })
    expect(el.applyThemeCss).toHaveBeenLastCalledWith('')

    const nextTool = { name: 'add_child_nodes' }
    await wrapper.setProps({ tools: [tool, nextTool] })
    expect(el.registerTool).toHaveBeenCalledWith(nextTool)

    await wrapper.setProps({ open: false })
    expect(el.open).toBe(false)

    el.dispatchEvent(new CustomEvent('sc-resize', { detail: { width: 480 } }))
    el.dispatchEvent(new CustomEvent('sc-resize', { detail: { width: 'invalid' } }))
    expect(wrapper.emitted('resize')).toEqual([[{ width: 480 }]])
    wrapper.unmount()
  })

  it('supports elements without optional methods and forwards exposed controls', async () => {
    const wrapper = mount(SimpleChatSidebar, { attachTo: document.body })
    const el = wrapper.vm.getElement()
    delete el.setConfig
    delete el.setTheme
    delete el.applyThemeCss
    await wrapper.setProps({
      themeId: 'dark',
      config: { apiBaseUrl: 'base', apiKey: 'test', model: 'm', systemPrompt: 's' },
      tools: [],
    })
    await nextTick()
    expect(el.getAttribute('theme-id')).toBe('dark')
    expect(el.apiKey).toBe('test')

    expect(wrapper.vm.setTheme('x')).toBeUndefined()
    expect(wrapper.vm.setToolStyle('x')).toBeUndefined()
    expect(wrapper.vm.getUiStyle()).toBeUndefined()
    expect(wrapper.vm.getToolStyle()).toBeUndefined()
    expect(wrapper.vm.setHostSettingsSlot(null)).toBeUndefined()
    expect(wrapper.vm.getWidth()).toBeUndefined()
    expect(wrapper.vm.setWidth(400)).toBeUndefined()

    el.dispatchEvent(new CustomEvent('sc-close'))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toEqual([[false]])
    wrapper.unmount()
  })
})
