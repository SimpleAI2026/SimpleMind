import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

const simpleChatMockState = vi.hoisted(() => ({
  focusComposer: vi.fn(),
  setHostSettingsSlot: vi.fn(),
  getElement: vi.fn(() => null),
}))

const mindMapState = vi.hoisted(() => ({
  instances: [],
  handlers: {},
  throwOnView: false,
  viewScale: 1,
}))

const utilsMocks = vi.hoisted(() => ({
  showLoading: vi.fn(),
  hideLoading: vi.fn(),
  showError: vi.fn(),
  exportMindMap: vi.fn(),
  importFileToMindMap: vi.fn(async () => false),
  switchTextNoteMode: vi.fn(),
  getThemeList: vi.fn(() => [
    {
      name: '默认',
      value: '',
      theme: { backgroundColor: '#f5f5f5', lineColor: '#549688', lineWidth: 2 },
    },
    {
      name: 'mint',
      value: 'mint',
      theme: {
        backgroundColor: '#e0f2f1',
        lineColor: '#43a047',
        lineWidth: 2,
        root: { fillColor: '#fff' },
      },
    },
    {
      name: 'rgb-white',
      value: 'rgb-white',
      theme: {
        backgroundColor: '#111',
        lineColor: '#eee',
        lineWidth: 1,
        root: { fillColor: 'rgb(255, 255, 255)' },
      },
    },
    {
      name: 'dark',
      value: 'dark',
      theme: {
        backgroundColor: '#000',
        lineColor: '#fff',
        lineWidth: 4,
        root: { fillColor: '#123456' },
      },
    },
  ]),
}))

const storageMocks = vi.hoisted(() => ({
  loadSettingsFromStorage: vi.fn((defaults) => ({ ...defaults })),
  saveSettingsToStorage: vi.fn(),
  loadMindMapData: vi.fn((defaults) => defaults),
  saveMindMapData: vi.fn(),
  scheduleMindMapSave: vi.fn(),
  flushMindMapSave: vi.fn(),
  consumePendingEditorAction: vi.fn(() => null),
  setPendingEditorAction: vi.fn(),
}))

const libaiMocks = vi.hoisted(() => ({
  buildPrompt: vi.fn(() => 'PROMPT'),
  extractIdeas: vi.fn(() => [{ data: { text: 'idea' } }]),
  expandPrompt: vi.fn(async () => 'expanded'),
  NANO_MAX_COUNT: 4,
}))

const aiMocks = vi.hoisted(() => ({
  generateText: vi.fn(async () => '[{"data":{"text":"idea"},"children":[]}]'),
  checkBuiltinAvailability: vi.fn(async () => ({ status: 'available' })),
  builtinPromptAI: {
    ensureSession: vi.fn(async () => ({})),
    destroySession: vi.fn(),
    generateText: vi.fn(async () => '[{"data":{"text":"idea"},"children":[]}]'),
  },
  AI_STATUS: {
    UNKNOWN: 'unknown',
    UNAVAILABLE: 'unavailable',
    DOWNLOADABLE: 'downloadable',
    DOWNLOADING: 'downloading',
    AVAILABLE: 'available',
  },
}))

const parserMocks = vi.hoisted(() => ({
  parseFileAsPrompt: vi.fn(async () => 'parsed-kb'),
}))

vi.mock('simple-mind-map', () => {
  class MindMap {
    constructor(opts) {
      this.opts = opts
      this.el = opts.el
      this.execCommand = vi.fn()
      this.setData = vi.fn()
      this.setTheme = vi.fn()
      this.setThemeConfig = vi.fn()
      this.setLayout = vi.fn()
      this.destroy = vi.fn()
      this.resize = vi.fn()
      this.getData = vi.fn(() => ({
        root: { data: { text: '主题' }, children: [] },
      }))
      this._view = {
        setScale: vi.fn(),
        scale: mindMapState.viewScale,
        reset: vi.fn(),
        x: 0,
        y: 0,
        transform: vi.fn(),
      }
      Object.defineProperty(this, 'view', {
        configurable: true,
        get: () => {
          if (mindMapState.throwOnView) {
            mindMapState.throwOnView = false
            throw new Error('view unavailable')
          }
          return this._view
        },
      })
      this.on = vi.fn((name, cb) => {
        mindMapState.handlers[name] = cb
      })
      mindMapState.instances.push(this)
    }
  }
  return { default: MindMap }
})

vi.mock('../src/utils.js', () => ({
  showLoading: utilsMocks.showLoading,
  hideLoading: utilsMocks.hideLoading,
  showError: utilsMocks.showError,
  exportMindMap: utilsMocks.exportMindMap,
  importFileToMindMap: utilsMocks.importFileToMindMap,
  switchTextNoteMode: utilsMocks.switchTextNoteMode,
  getThemeList: utilsMocks.getThemeList,
  buildCardHtml: (root) => `<html>${JSON.stringify(root || {})}</html>`,
  debugLog: vi.fn(),
}))

vi.mock('../src/themeList.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getThemeList: utilsMocks.getThemeList,
}))

vi.mock('../src/storage.js', () => ({
  loadSettings: storageMocks.loadSettingsFromStorage,
  saveSettings: storageMocks.saveSettingsToStorage,
  loadMindMapData: storageMocks.loadMindMapData,
  saveMindMapData: storageMocks.saveMindMapData,
  scheduleMindMapSave: storageMocks.scheduleMindMapSave,
  flushMindMapSave: storageMocks.flushMindMapSave,
  consumePendingEditorAction: storageMocks.consumePendingEditorAction,
  setPendingEditorAction: storageMocks.setPendingEditorAction,
  SETTINGS_KEY: 'mindlessSettings',
  MINDMAP_KEY: 'mindMapData',
  PENDING_EDITOR_KEY: 'pendingEditorAction',
}))

vi.mock('../src/libai.js', () => ({
  buildPrompt: libaiMocks.buildPrompt,
  extractIdeas: libaiMocks.extractIdeas,
  expandPrompt: libaiMocks.expandPrompt,
  NANO_MAX_COUNT: libaiMocks.NANO_MAX_COUNT,
}))

vi.mock('../src/ai/generateText.js', () => ({
  generateText: aiMocks.generateText,
  checkBuiltinAvailability: aiMocks.checkBuiltinAvailability,
  builtinPromptAI: aiMocks.builtinPromptAI,
  AI_STATUS: aiMocks.AI_STATUS,
}))

vi.mock('../src/parser.js', () => ({
  parseFileAsPrompt: parserMocks.parseFileAsPrompt,
}))

import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('../src/components/SimpleChatSidebar.js', () => {
  const comp = {
    name: 'SimpleChatSidebar',
    props: [
      'open', 'config', 'tools', 'storageKey', 'settingsStorageKey', 'layout', 'position',
      'themeCss', 'themeStyle', 'labels', 'features', 'onUploadFile',
    ],
    emits: ['close', 'update:open', 'resize', 'settings'],
    methods: {
      focusComposer() { return simpleChatMockState.focusComposer() },
      setHostSettingsSlot(el) { return simpleChatMockState.setHostSettingsSlot(el) },
      getElement() { return simpleChatMockState.getElement() },
    },
    template: '<div class="simple-chat-mock" data-testid="simple-chat-mock">SimpleChat</div>',
  }
  return { SimpleChatSidebar: comp, default: comp }
})

vi.mock('../src/vendor/simplechat/index.js', () => ({
  SC_WIDTH_DEFAULT: 400,
  SC_WIDTH_MIN: 320,
  SC_WIDTH_MAX: 720,
  clampSidebarWidth: (n) => Math.min(720, Math.max(320, Math.round(Number(n) || 400))),
  loadSidebarWidth: () => 400,
  saveSidebarWidth: () => {},
}))

vi.mock('../src/vendor/simplechat/simplechat.min.js', () => ({}))

import EditorView from '../src/views/EditorView.vue'
import HomeView from '../src/views/HomeView.vue'

const createTestRouter = async (path = '/map') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: HomeView },
      { path: '/map', name: 'editor', component: EditorView },
    ],
  })
  await router.push(path)
  await router.isReady()
  return router
}

const mountApp = async (path = '/map') => {
  const router = await createTestRouter(path)
  const wrapper = mount(EditorView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return {
    wrapper,
    router,
    state: wrapper.vm.$.setupState,
    mm: mindMapState.instances.at(-1),
  }
}

const CHAT_AI_LS_KEY = 'simplemind-simplechat:ai-settings'
const CHAT_APPEARANCE_LS_KEY = 'simplemind-simplechat:settings'
const CHAT_AI_MIGRATED_FLAG = 'simplemind-simplechat-ai-settings-migrated'
const LEGACY_CHAT_MIGRATED_FLAG = 'simplemind-simplechat-settings-migrated'
const GLOBAL_AI_LS_KEY = 'simplechat:global-ai-settings'

function clearChatMigrationStorage() {
  for (const key of [
    CHAT_AI_LS_KEY,
    CHAT_APPEARANCE_LS_KEY,
    CHAT_AI_MIGRATED_FLAG,
    LEGACY_CHAT_MIGRATED_FLAG,
    'simplechat:settings',
    GLOBAL_AI_LS_KEY,
    'simplemind-chat-map-a:settings',
    'simplemind-chat-map-b:settings',
  ]) {
    window.localStorage.removeItem(key)
  }
}

beforeEach(() => {
  clearChatMigrationStorage()
  mindMapState.instances.length = 0
  mindMapState.handlers = {}
  mindMapState.throwOnView = false
  mindMapState.viewScale = 1
  storageMocks.loadSettingsFromStorage.mockImplementation((defaults) => ({ ...defaults }))
  storageMocks.saveSettingsToStorage.mockReset()
  storageMocks.loadMindMapData.mockImplementation((defaults) => defaults)
  storageMocks.saveMindMapData.mockReset()
  storageMocks.scheduleMindMapSave.mockReset()
  storageMocks.flushMindMapSave.mockReset()
  storageMocks.consumePendingEditorAction.mockReset()
  storageMocks.consumePendingEditorAction.mockReturnValue(null)
  storageMocks.setPendingEditorAction.mockReset()
  utilsMocks.showError.mockReset()
  utilsMocks.showLoading.mockReset()
  utilsMocks.hideLoading.mockReset()
  utilsMocks.exportMindMap.mockReset()
  utilsMocks.importFileToMindMap.mockReset()
  utilsMocks.importFileToMindMap.mockResolvedValue(false)
  utilsMocks.switchTextNoteMode.mockReset()
  libaiMocks.buildPrompt.mockClear()
  libaiMocks.extractIdeas.mockReset()
  libaiMocks.extractIdeas.mockReturnValue([{ data: { text: 'idea' } }])
  libaiMocks.expandPrompt.mockReset()
  libaiMocks.expandPrompt.mockResolvedValue('expanded')
  aiMocks.generateText.mockReset()
  aiMocks.generateText.mockResolvedValue('[{"data":{"text":"idea"},"children":[]}]')
  aiMocks.checkBuiltinAvailability.mockReset()
  aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'available' })
  aiMocks.builtinPromptAI.ensureSession.mockReset()
  aiMocks.builtinPromptAI.ensureSession.mockResolvedValue({})
  parserMocks.parseFileAsPrompt.mockReset()
  parserMocks.parseFileAsPrompt.mockResolvedValue('parsed-kb')
  simpleChatMockState.focusComposer.mockReset()
  simpleChatMockState.setHostSettingsSlot.mockReset()
  simpleChatMockState.getElement.mockReset().mockReturnValue(null)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      text: async () => '{"data":{"text":"from-url"},"children":[]}',
    })),
  )
  if (!URL.createObjectURL.mock) {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:card')
  } else {
    URL.createObjectURL.mockReturnValue('blob:card')
  }
  if (!URL.revokeObjectURL.mock) {
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearChatMigrationStorage()
  document.documentElement.style.removeProperty('--ai-panel-width')
  document.body.innerHTML = ''
})

describe('App.vue lifecycle', () => {
  it('loads settings/data, constructs MindMap, and binds events', async () => {
    const { wrapper, mm } = await mountApp()
    expect(storageMocks.loadSettingsFromStorage).toHaveBeenCalled()
    expect(storageMocks.loadMindMapData).toHaveBeenCalled()
    expect(mm).toBeTruthy()
    expect(mm.on).toHaveBeenCalledWith('node_active', expect.any(Function))
    expect(mm.on).toHaveBeenCalledWith('node_contextmenu', expect.any(Function))
    expect(mm.on).toHaveBeenCalledWith('data_change', expect.any(Function))
    expect(mm.setThemeConfig).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('caps depth for on-device Nano when loading settings', async () => {
    storageMocks.loadSettingsFromStorage.mockImplementation((defaults) => ({
      ...defaults,
      depth: 99,
      api: 'legacy',
      secret: 'x',
      model: 'legacy-model',
    }))
    const { wrapper, state } = await mountApp()
    expect(state.settings.depth).toBe(4)
    wrapper.unmount()
  })

  it('warns when loadSettings throws', async () => {
    storageMocks.loadSettingsFromStorage.mockImplementation(() => {
      throw new Error('bad settings')
    })
    const { wrapper } = await mountApp()
    expect(console.warn).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('persists data_change via debounce and warns when schedule throws', async () => {
    const { wrapper } = await mountApp()
    mindMapState.handlers.data_change({ data: { text: 'x' } })
    expect(storageMocks.scheduleMindMapSave).toHaveBeenCalledWith({ data: { text: 'x' } })
    storageMocks.scheduleMindMapSave.mockImplementation(() => {
      throw new Error('quota')
    })
    mindMapState.handlers.data_change({ data: { text: 'y' } })
    expect(console.warn).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('flushes pending saves when the tab is hidden and on unmount', async () => {
    const { wrapper } = await mountApp()
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(storageMocks.flushMindMapSave).toHaveBeenCalled()
    storageMocks.flushMindMapSave.mockImplementationOnce(() => {
      throw new Error('quota')
    })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(console.warn).toHaveBeenCalled()
    window.dispatchEvent(new Event('pagehide'))
    wrapper.unmount()
    expect(storageMocks.flushMindMapSave).toHaveBeenCalled()
  })

  it('uses applyZoom fallback when reading view throws', async () => {
    mindMapState.throwOnView = true
    const { wrapper, state } = await mountApp()
    expect(state.zoom).toBe(1)
    wrapper.unmount()
  })

  it('removes the document click listener on unmount', async () => {
    const spy = vi.spyOn(document, 'removeEventListener')
    const { wrapper } = await mountApp()
    wrapper.unmount()
    expect(spy).toHaveBeenCalledWith('click', expect.any(Function))
  })
})

describe('toolbar', () => {
  it('keeps the frozen toolbar control order', async () => {
    const { wrapper } = await mountApp()
    const titles = [...document.querySelectorAll('.toolbar-inner button')]
      .map((button) => button.getAttribute('title'))
      .filter(Boolean)
    expect(titles).toEqual([
      '返回主页',
      '返回',
      '前进',
      '新建',
      '新增子节点',
      '仅删除当前节点',
      '导出导入',
      '详细/简单模式切换',
      '卡片视图',
      '设置',
      'AI生成',
    ])
    const groups = [...document.querySelectorAll('.toolbar-inner > .toolbar-group')]
    expect(groups[1].classList.contains('zoom-control')).toBe(true)
    wrapper.unmount()
  })

  it('clamps zoom and uses setScale / scale() / CSS fallbacks', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.zoomIn()
    expect(state.zoom).toBeCloseTo(1.1)
    expect(mm._view.setScale).toHaveBeenCalled()

    state.applyZoom(10)
    expect(state.zoom).toBe(2)
    state.applyZoom(-3)
    expect(state.zoom).toBe(0.2)
    state.applyZoom('nope')
    expect(state.zoom).toBe(1)

    mm._view.setScale = undefined
    mm._view.scale = vi.fn()
    state.applyZoom(1.3)
    expect(mm._view.scale).toHaveBeenCalledWith(1.3)

    mm._view.scale = 1
    state.applyZoom(1.4)
    const el = document.getElementById('mindMapContainer')
    expect(el.style.transform).toBe('scale(1.4)')

    state.mindMapRef = null
    state.applyZoom(0.5)
    expect(state.zoom).toBe(0.5)
    wrapper.unmount()
  })

  it('back/forward/newMap/add/remove/export/mode/settings/home', async () => {
    const { wrapper, state, mm, router } = await mountApp()
    state.back()
    state.forward()
    expect(mm.execCommand).toHaveBeenCalledWith('BACK')
    expect(mm.execCommand).toHaveBeenCalledWith('FORWARD')

    await state.newMap()
    expect(mm.setData).toHaveBeenCalledWith({ data: { text: '主题' }, children: [] })

    state.activeNodes = [{ data: { text: 'n' } }]
    state.addChildNode()
    state.removeCurrentNode()
    expect(mm.execCommand).toHaveBeenCalledWith('INSERT_CHILD_NODE', false, expect.any(Array))
    expect(mm.execCommand).toHaveBeenCalledWith('REMOVE_CURRENT_NODE', false, expect.any(Array))

    utilsMocks.showError.mockClear()
    state.activeNodes = []
    state.currentNode = null
    state.addChildNode()
    expect(utilsMocks.showError).toHaveBeenCalledWith('未选择节点')

    state.openExportPanel()
    expect(state.settingsOpen).toBe(true)
    expect(state.activeKey).toBe('export')

    state.toggleMindMapMode()
    expect(utilsMocks.switchTextNoteMode).toHaveBeenCalledWith(mm, 'detail')
    expect(state.isDetailMode).toBe(true)
    state.toggleMindMapMode()
    expect(utilsMocks.switchTextNoteMode).toHaveBeenCalledWith(mm, 'simple')

    state.mindMapRef = null
    state.toggleMindMapMode()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先创建一个思维导图')
    state.back()
    state.forward()
    expect(mm.execCommand.mock.calls.filter((c) => c[0] === 'BACK')).toHaveLength(1)

    state.settingsOpen = false
    state.toggleSettings()
    expect(state.settingsOpen).toBe(true)

    expect(wrapper.find('[title="设置思考模版"]').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'ADrawer' }).exists()).toBe(false)

    state.goHome()
    await flushPromises()
    expect(storageMocks.flushMindMapSave).toHaveBeenCalled()
    expect(storageMocks.saveSettingsToStorage).toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe('home')
    wrapper.unmount()
  })

  it('newMap accepts JSON strings, URLs, objects, and reports errors', async () => {
    const { wrapper, state, mm } = await mountApp()
    await state.newMap('{"data":{"text":"json"},"children":[]}')
    expect(mm.setData).toHaveBeenCalledWith({ data: { text: 'json' }, children: [] })

    await state.newMap('https://example.test/t.json')
    expect(fetch).toHaveBeenCalled()
    expect(mm.setData).toHaveBeenCalledWith({ data: { text: 'from-url' }, children: [] })

    await state.newMap({ data: { text: 'obj' }, children: [] })
    expect(mm.setData).toHaveBeenCalledWith({ text: 'obj' })

    await state.newMap('default1.json')
    expect(mm.setData).toHaveBeenCalled()

    await state.newMap({ foo: 1 })
    expect(mm.setData).toHaveBeenCalledWith({ data: { text: '主题' }, children: [] })

    fetch.mockResolvedValueOnce({ ok: false, status: 500, text: async () => '' })
    await state.newMap('https://x/fail.json')
    expect(utilsMocks.showError).toHaveBeenCalled()

    fetch.mockResolvedValueOnce({ ok: true, text: async () => 'not-json' })
    await state.newMap('https://x/bad.json')
    expect(utilsMocks.showError).toHaveBeenCalled()

    utilsMocks.showError.mockClear()
    state.mindMapRef = null
    await state.newMap()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先创建一个思维导图')
    wrapper.unmount()
  })
})

describe('context menu', () => {
  it('opens from node_contextmenu and closes on document click', async () => {
    const { wrapper, state } = await mountApp()
    const node = { getData: () => ({ data: { text: 'n', uid: 'u1' }, children: [] }) }
    mindMapState.handlers.node_contextmenu(
      { clientX: 20, clientY: 30, preventDefault: vi.fn(), stopPropagation: vi.fn() },
      node,
    )
    expect(state.show).toBe(true)
    expect(state.left).toBe(30)
    expect(state.top).toBe(40)
    document.dispatchEvent(new MouseEvent('click'))
    expect(state.show).toBe(false)
    wrapper.unmount()
  })

  it('copy/cut/paste/mark and node_active', async () => {
    const { wrapper, state, mm } = await mountApp()
    const child = { data: { text: 'c', uid: 'u2' }, children: [] }
    const node = {
      getData: () => ({ data: { text: 'n', uid: 'u1' }, children: [child] }),
    }
    state.currentNode = node
    state.copyNode()
    expect(state.clipboardData.data.uid).toBeUndefined()
    expect(state.clipboardData.children[0].data.uid).toBeUndefined()

    state.cutNode()
    expect(mm.execCommand).toHaveBeenCalledWith('REMOVE_NODE', false, [node])

    state.pasteNode()
    expect(mm.execCommand).toHaveBeenCalledWith(
      'INSERT_CHILD_NODE',
      false,
      [node],
      expect.any(Object),
      expect.any(Array),
    )

    state.markNode(true)
    expect(mm.execCommand).toHaveBeenCalledWith('SET_NODE_ICON', node, ['icon_mark'])
    state.markNode(false)
    expect(mm.execCommand).toHaveBeenCalledWith('SET_NODE_ICON', node, [])

    state.removeNode()
    expect(mm.execCommand).toHaveBeenCalledWith('REMOVE_NODE', false, [node])

    const noGetData = { data: { text: 'raw', uid: 'z' }, children: [] }
    state.currentNode = noGetData
    state.copyNode()
    expect(state.clipboardData.data.uid).toBeUndefined()

    mindMapState.handlers.node_active(null, null)
    expect(state.activeNodes).toEqual([])
    mindMapState.handlers.node_active({ data: { text: 'a' } })
    expect(state.activeNodes[0].data.text).toBe('a')

    state.clipboardData = null
    state.pasteNode()
    wrapper.unmount()
  })

  it('falls back to JSON when structuredClone is missing or throws', async () => {
    const { wrapper, state } = await mountApp()
    const original = globalThis.structuredClone
    const node = {
      getData: () => ({ data: { text: 'n', uid: 'u1' }, children: [] }),
    }
    state.currentNode = node
    globalThis.structuredClone = () => {
      throw new Error('clone fail')
    }
    state.copyNode()
    expect(state.clipboardData.data.uid).toBeUndefined()
    expect(state.clipboardData.data.text).toBe('n')

    globalThis.structuredClone = undefined
    state.copyNode()
    expect(state.clipboardData.data.text).toBe('n')
    globalThis.structuredClone = original
    wrapper.unmount()
  })
})

describe('settings / prompt / export / import', () => {
  it('applyLayout, saveSettings, expandSystemPrompt, uploads, exports', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.applyLayout('timeline')
    expect(mm.setLayout).toHaveBeenCalledWith('timeline')
    expect(state.settings.layout).toBe('timeline')

    state.mindMapRef = null
    state.applyLayout('mindMap')

    state.mindMapRef = mm
    storageMocks.saveSettingsToStorage.mockImplementationOnce(() => {
      throw new Error('save fail')
    })
    state.saveSettings()
    expect(console.error).toHaveBeenCalled()
    expect(state.settingsOpen).toBe(false)

    await state.expandSystemPrompt()
    expect(libaiMocks.expandPrompt).toHaveBeenCalled()
    expect(state.settings.systemPrompt).toBe('expanded')

    libaiMocks.expandPrompt.mockResolvedValueOnce('')
    await state.expandSystemPrompt()

    libaiMocks.expandPrompt.mockRejectedValueOnce(new Error('nope'))
    await state.expandSystemPrompt()
    expect(utilsMocks.showError).toHaveBeenCalled()

    let resolvePending
    const pending = new Promise((resolve) => {
      resolvePending = resolve
    })
    libaiMocks.expandPrompt.mockReturnValueOnce(pending)
    const inFlight = state.expandSystemPrompt()
    await flushPromises()
    await state.expandSystemPrompt()
    expect(libaiMocks.expandPrompt).toHaveBeenCalledTimes(4)
    resolvePending('later')
    await inFlight

    await expect(state.handleParsePromptUpload({ name: 'a.md' })).resolves.toBe(false)
    expect(state.settings.systemPrompt).toBe('parsed-kb')
    parserMocks.parseFileAsPrompt.mockRejectedValueOnce(new Error('bad file'))
    await state.handleParsePromptUpload({ name: 'b.pdf' })
    expect(utilsMocks.showError).toHaveBeenCalled()

    await expect(state.handleBeforeUpload({ name: 'a.json' })).resolves.toBe(false)
    expect(utilsMocks.importFileToMindMap).toHaveBeenCalled()

    for (const type of ['smm', 'json', 'svg', 'png', 'pdf', 'md', 'xmind', 'txt', 'cardhtml']) {
      state.exportMap(type)
    }
    expect(utilsMocks.exportMindMap).toHaveBeenCalledTimes(9)
    wrapper.unmount()
  })

  it('renders more-settings reset controls', async () => {
    const { wrapper, state } = await mountApp()
    state.settingsOpen = true
    state.activeKey = 'moreSettings'
    await flushPromises()
    await nextTick()
    state.settings.backgroundColor = '#000000'
    state.settings.lineColor = '#111111'
    state.settings.lineWidth = 9
    const undos = [...document.body.querySelectorAll('button')].filter(
      (b) => b.getAttribute('title') === '恢复默认',
    )
    expect(undos.length).toBeGreaterThanOrEqual(3)
    undos[0].click()
    undos[1].click()
    undos[2].click()
    await nextTick()
    expect(state.settings.backgroundColor).toBe('#f5f5f5')
    expect(state.settings.lineColor).toBe('#549688')
    expect(state.settings.lineWidth).toBe(2)
    wrapper.unmount()
  })

  it('aligns the GitHub follow label with the field-label column', async () => {
    const { wrapper, state } = await mountApp()
    state.settingsOpen = true
    state.activeKey = 'moreSettings'
    await flushPromises()
    await nextTick()
    const label = [...document.body.querySelectorAll('.field-label')].find((el) =>
      (el.textContent || '').includes('关注开源项目'),
    )
    expect(label).toBeTruthy()
    expect(label.classList.contains('field-label')).toBe(true)
    expect(label.parentElement.classList.contains('field-row')).toBe(true)
    expect(label.nextElementSibling?.tagName).toBe('A')
    expect(label.nextElementSibling?.textContent).toBe('SimpleMind')
    wrapper.unmount()
  })
})

describe('theme watch', () => {
  it('applies theme colors including white fill fallbacks', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.settings.theme = 'dark'
    await nextTick()
    expect(mm.setTheme).toHaveBeenCalledWith('dark')
    expect(state.settings.themeRootFillColor).toBe('#123456')

    state.settings.theme = 'mint'
    await nextTick()
    expect(state.settings.themeRootFillColor).toBe('#00c0b8')

    state.settings.theme = 'rgb-white'
    await nextTick()
    expect(state.settings.themeRootFillColor).toBe('#00c0b8')

    vi.useFakeTimers()
    state.settings.lineWidth = 8
    await nextTick()
    vi.advanceTimersByTime(120)
    await nextTick()
    expect(mm.setThemeConfig).toHaveBeenCalled()
    vi.useRealTimers()

    state.settings.theme = 'missing-theme'
    await nextTick()
    expect(mm.setTheme).toHaveBeenCalledWith('missing-theme')

    state.mindMapRef = null
    state.settings.lineColor = '#abcabc'
    await nextTick()
    wrapper.unmount()
  })
})

describe('card modal', () => {
  it('creates a blob URL and revokes it on close', async () => {
    const { wrapper, state } = await mountApp()
    await state.showCardModal()
    expect(state.cardModalOpen).toBe(true)
    expect(state.cardHtmlUrl).toBe('blob:card')
    state.cardModalOpen = false
    await nextTick()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card')
    expect(state.cardHtmlUrl).toBe('')
    wrapper.unmount()
  })

  it('errors without a mind map and when getData throws', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.mindMapRef = null
    await state.showCardModal()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先创建一个思维导图')

    state.mindMapRef = mm
    mm.getData.mockImplementation(() => {
      throw new Error('card boom')
    })
    await state.showCardModal()
    expect(utilsMocks.showError).toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('aiGenerate', () => {
  const readyForPrompt = (state) => {
    state.activeNodes = [
      {
        data: { text: '主题', nextSystemPrompt: 'next' },
      },
    ]
  }

  it('toolbar AI生成 opens SimpleChat sidebar (primary UX)', async () => {
    const { wrapper, state } = await mountApp()
    state.aiPanelOpen = false
    await nextTick()
    await state.aiGenerate()
    expect(state.aiPanelOpen).toBe(true)
    expect(state.aiPromptOpen).toBe(false)
    expect(aiMocks.generateText).not.toHaveBeenCalled()

    const aiBtn = [...document.querySelectorAll('.toolbar-inner button')].find(
      (button) => button.getAttribute('title') === 'AI生成',
    )
    expect(aiBtn).toBeTruthy()
    state.aiPanelOpen = false
    await aiBtn.click()
    await flushPromises()
    expect(state.aiPanelOpen).toBe(true)
    expect(state.aiPromptOpen).toBe(false)
    expect(aiMocks.generateText).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('aiPanelOpen defaults closed and persists to localStorage', async () => {
    window.localStorage.removeItem('simplemind-ai-panel-open')
    const { wrapper, state } = await mountApp()
    expect(state.aiPanelOpen).toBe(false)
    expect(window.localStorage.getItem('simplemind-ai-panel-open')).toBe('0')
    expect(wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)
    expect(wrapper.find('.ai-side-panel').exists()).toBe(false)

    state.aiPanelOpen = true
    await nextTick()
    expect(window.localStorage.getItem('simplemind-ai-panel-open')).toBe('1')
    expect(wrapper.find('.ai-side-panel').exists()).toBe(true)
    wrapper.unmount()
  })

  it('aiPanelOpen restores closed preference from localStorage', async () => {
    window.localStorage.setItem('simplemind-ai-panel-open', '0')
    const { wrapper, state } = await mountApp()
    expect(state.aiPanelOpen).toBe(false)
    expect(wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)
    expect(wrapper.find('.ai-side-panel').exists()).toBe(false)

    state.aiPanelOpen = true
    await nextTick()
    expect(window.localStorage.getItem('simplemind-ai-panel-open')).toBe('1')
    expect(wrapper.find('.ai-side-panel').exists()).toBe(true)
    wrapper.unmount()
    window.localStorage.removeItem('simplemind-ai-panel-open')
  })

  it('aiPanelOpen restores open preference and treats invalid key as closed', async () => {
    window.localStorage.setItem('simplemind-ai-panel-open', '1')
    const opened = await mountApp()
    expect(opened.state.aiPanelOpen).toBe(true)
    expect(opened.wrapper.find('.ai-side-panel').exists()).toBe(true)
    opened.wrapper.unmount()

    window.localStorage.setItem('simplemind-ai-panel-open', 'maybe')
    const invalid = await mountApp()
    expect(invalid.state.aiPanelOpen).toBe(false)
    expect(window.localStorage.getItem('simplemind-ai-panel-open')).toBe('0')
    expect(invalid.wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)
    invalid.wrapper.unmount()
    window.localStorage.removeItem('simplemind-ai-panel-open')
  })

  it('closes without an arming gate, keeps aside mounted hidden, and reopens the same instance', async () => {
    window.localStorage.setItem('simplemind-ai-panel-open', '1')
    const { wrapper, state } = await mountApp()
    await flushPromises()
    expect(state.aiPanelOpen).toBe(true)
    expect(state.aiPanelMounted).toBe(true)
    const mockNode = wrapper.find('.simple-chat-mock').element

    state.onAiPanelClose()
    state.onAiPanelClose()
    await nextTick()
    expect(state.aiPanelOpen).toBe(false)
    expect(state.aiPanelMounted).toBe(true)
    expect(window.localStorage.getItem('simplemind-ai-panel-open')).toBe('0')
    expect(wrapper.find('.ai-side-panel').exists()).toBe(true)
    expect(wrapper.find('.ai-side-panel').element.style.display).toBe('none')
    expect(wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)

    await state.openAiPanel()
    await flushPromises()
    expect(state.aiPanelOpen).toBe(true)
    expect(window.localStorage.getItem('simplemind-ai-panel-open')).toBe('1')
    expect(wrapper.find('.simple-chat-mock').element).toBe(mockNode)
    wrapper.unmount()
    window.localStorage.removeItem('simplemind-ai-panel-open')
  })

  it('AI生成 focuses composer when already open without rebuilding or clearing config', async () => {
    const { wrapper, state } = await mountApp()
    expect(wrapper.find('.ai-side-panel').exists()).toBe(false)
    await state.aiGenerate()
    await flushPromises()
    await nextTick()
    expect(state.aiPanelOpen).toBe(true)
    expect(simpleChatMockState.focusComposer.mock.calls.length).toBeGreaterThanOrEqual(1)
    simpleChatMockState.focusComposer.mockClear()

    await state.aiGenerate()
    expect(simpleChatMockState.focusComposer).toHaveBeenCalledTimes(1)
    expect(state.aiPanelOpen).toBe(true)
    expect(state.aiPanelMounted).toBe(true)
    wrapper.unmount()
  })

  it('passes shared settings-storage-key, labels, features and keeps wrapper across storage-key change', async () => {
    const { wrapper, state } = await mountApp()
    await state.openAiPanel()
    await flushPromises()
    const chat = wrapper.findComponent({ name: 'SimpleChatSidebar' })
    expect(chat.props('settingsStorageKey')).toBe('simplemind-simplechat')
    expect(chat.props('features')).toEqual({ githubLink: false })
    expect(chat.props('storageKey')).toBe('simplemind-chat-default')
    expect(chat.props('labels').placeholder).toBeTruthy()
    expect(state.simpleChatConfig).toEqual(expect.objectContaining({ systemPrompt: expect.any(String), temperature: expect.any(Number) }))
    expect(state.simpleChatConfig).not.toHaveProperty('apiKey')

    const domBefore = chat.element
    const instanceBefore = chat.vm
    state.mapChatId = 'map-2'
    await flushPromises()
    expect(chat.props('storageKey')).toBe('simplemind-chat-map-2')
    expect(chat.element).toBe(domBefore)
    expect(chat.vm).toBe(instanceBefore)
    wrapper.unmount()
  })

  it('migrates best per-map settings into shared :ai-settings and appearance into :settings without rewriting sources', async () => {
    window.localStorage.setItem('simplechat:settings', '123')
    window.localStorage.setItem('simplemind-chat-map-a:settings', JSON.stringify({
      apiBaseUrl: 'https://mapa.example/v1', model: 'm-a', rememberKey: false, apiKey: 'sk-must-not-persist', provider: 'openai',
    }))
    const sourceB = JSON.stringify({
      apiBaseUrl: 'https://mapb.example/v1', model: 'm-b', apiKey: 'sk-remembered', rememberKey: true, provider: 'openai', themeId: 'ocean', toolStyle: { bg: '#123456' },
    })
    window.localStorage.setItem('simplemind-chat-map-b:settings', sourceB)

    const { wrapper, state } = await mountApp()
    expect(JSON.parse(window.localStorage.getItem(CHAT_AI_LS_KEY))).toEqual({
      apiBaseUrl: 'https://mapb.example/v1',
      model: 'm-b',
      provider: 'openai',
      rememberKey: true,
      apiKey: 'sk-remembered',
    })
    expect(JSON.parse(window.localStorage.getItem(CHAT_APPEARANCE_LS_KEY))).toEqual({
      themeId: 'ocean',
      toolStyle: { bg: '#123456' },
    })
    expect(window.localStorage.getItem('simplemind-chat-map-b:settings')).toBe(sourceB)
    state.mapChatId = ''
    expect(state.chatStorageKey).toBe('simplemind-chat-default')
    state.mapChatId = 'integration'
    expect(window.localStorage.getItem(CHAT_AI_MIGRATED_FLAG)).toBe('1')
    expect(window.localStorage.getItem(GLOBAL_AI_LS_KEY)).toBeNull()

    const savedNext = { model: 'm-b', rememberKey: true, apiKey: 'sk-new-saved-after-migration' }
    window.localStorage.setItem(CHAT_AI_LS_KEY, JSON.stringify(savedNext))
    const storedKeys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i))
    expect(storedKeys.filter((k) => window.localStorage.getItem(k).includes('sk-new-saved-after-migration'))).toEqual([
      CHAT_AI_LS_KEY,
    ])
    wrapper.unmount()
  })

  it('prefers simplechat:settings when shared :settings has only appearance and fills only missing appearance keys', async () => {
    const appearanceOnly = JSON.stringify({ themeId: 'ocean' })
    window.localStorage.setItem(CHAT_APPEARANCE_LS_KEY, appearanceOnly)
    window.localStorage.setItem('simplechat:settings', JSON.stringify({
      apiBaseUrl: 'https://default.example/v1', model: 'def-m', rememberKey: true, apiKey: 'sk-def', provider: 'chrome-ai', themeId: 'bw', toolStyle: { bg: '#111111' },
    }))
    window.localStorage.setItem('simplemind-chat-map-a:settings', JSON.stringify({
      apiBaseUrl: 'https://mapa.example/v1', model: 'map-a-m', apiKey: 'sk-map-a', rememberKey: true,
    }))

    const { wrapper } = await mountApp()
    expect(JSON.parse(window.localStorage.getItem(CHAT_AI_LS_KEY))).toEqual({
      apiBaseUrl: 'https://default.example/v1',
      model: 'def-m',
      provider: 'chrome-ai',
      rememberKey: true,
      apiKey: 'sk-def',
    })
    expect(JSON.parse(window.localStorage.getItem(CHAT_APPEARANCE_LS_KEY))).toEqual({
      themeId: 'ocean',
      toolStyle: { bg: '#111111' },
    })
    expect(localStorage.getItem('simplemind-chat-map-a:settings')).toContain('sk-map-a')
    wrapper.unmount()
  })

  it('migrates old shared :settings even when legacy migration flag is already 1 and drops rememberKey=false apiKey', async () => {
    window.localStorage.setItem(LEGACY_CHAT_MIGRATED_FLAG, '1')
    const oldSharedRaw = JSON.stringify({
      apiBaseUrl: 'https://old-shared.example/v1', model: 'old-m', apiKey: 'sk-unremembered-should-drop', rememberKey: false, provider: 'openai', themeId: 'forest', toolStyle: { fontSize: '13px' },
    })
    window.localStorage.setItem(CHAT_APPEARANCE_LS_KEY, oldSharedRaw)

    const { wrapper } = await mountApp()
    const ai = JSON.parse(window.localStorage.getItem(CHAT_AI_LS_KEY))
    expect(ai).toEqual({
      apiBaseUrl: 'https://old-shared.example/v1',
      model: 'old-m',
      provider: 'openai',
      rememberKey: false,
    })
    expect(window.localStorage.getItem(CHAT_AI_LS_KEY)).not.toContain('sk-unremembered-should-drop')
    expect(window.localStorage.getItem(CHAT_APPEARANCE_LS_KEY)).toBe(oldSharedRaw)
    expect(window.localStorage.getItem(CHAT_AI_MIGRATED_FLAG)).toBe('1')
    expect(window.localStorage.getItem(LEGACY_CHAT_MIGRATED_FLAG)).toBe('1')
    wrapper.unmount()
  })

  it('never overwrites existing :ai-settings and writes {} placeholder after migration when target is cleared', async () => {
    const keepRaw = JSON.stringify({ model: 'keep-me', apiBaseUrl: 'https://keep/v1', rememberKey: false })
    window.localStorage.setItem(CHAT_AI_LS_KEY, keepRaw)
    window.localStorage.setItem(CHAT_APPEARANCE_LS_KEY, JSON.stringify({
      model: 'old-should-not-win', apiKey: 'sk-old', rememberKey: true, apiBaseUrl: 'https://old/v1',
    }))
    window.localStorage.setItem(CHAT_AI_MIGRATED_FLAG, '0')
    const first = await mountApp()
    expect(window.localStorage.getItem(CHAT_AI_LS_KEY)).toBe(keepRaw)
    expect(window.localStorage.getItem(CHAT_AI_MIGRATED_FLAG)).toBe('1')
    first.wrapper.unmount()

    window.localStorage.removeItem(CHAT_AI_LS_KEY)
    const second = await mountApp()
    expect(JSON.parse(window.localStorage.getItem(CHAT_AI_LS_KEY))).toEqual({})
    expect(window.localStorage.getItem(CHAT_AI_LS_KEY)).not.toContain('sk-old')
    second.wrapper.unmount()
  })

  it('falls back to non-default legacy host chat settings once without persisting unremembered key', async () => {
    storageMocks.loadSettingsFromStorage.mockImplementation((defaults) => ({
      ...defaults,
      chatApiBaseUrl: 'https://legacy-host.example/v1/',
      chatModel: 'legacy-model',
      chatApiKey: 'sk-legacy-unremembered',
      chatRememberKey: false,
    }))
    const { wrapper } = await mountApp()
    expect(JSON.parse(window.localStorage.getItem(CHAT_AI_LS_KEY))).toEqual({
      apiBaseUrl: 'https://legacy-host.example/v1',
      model: 'legacy-model',
      rememberKey: false,
    })
    expect(window.localStorage.getItem(CHAT_APPEARANCE_LS_KEY)).toBeNull()
    expect(window.localStorage.getItem(CHAT_AI_MIGRATED_FLAG)).toBe('1')
    wrapper.unmount()
  })

  it('switches Nano vs cloud tool system prompt and composerHint by chat provider', async () => {
    const { wrapper, state } = await mountApp()
    state.chatProvider = 'chrome-ai'
    expect(state.toolsAvailable).toBe(false)
    expect(state.autoChatSystemPrompt).toContain('不支持调用脑图读取/修改工具')
    expect(state.simpleChatLabels.composerHint).toContain('Gemini Nano')

    state.onSimpleChatSettings({ provider: 'openai' })
    expect(state.toolsAvailable).toBe(true)
    expect(state.autoChatSystemPrompt).toContain('add_child_nodes')
    expect(state.simpleChatLabels.composerHint).not.toContain('不支持自动改图')

    simpleChatMockState.getElement.mockReturnValueOnce({ provider: 'chrome-ai' })
    state.onSimpleChatSettings({})
    expect(state.chatProvider).toBe('chrome-ai')
    wrapper.unmount()
  })

  it('openBuiltinAiPrompt validates and opens editable prompt modal (secondary)', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.isGenerating = true
    await state.openBuiltinAiPrompt()
    expect(aiMocks.generateText).not.toHaveBeenCalled()
    expect(state.aiPromptOpen).toBe(false)

    state.isGenerating = false
    aiMocks.checkBuiltinAvailability.mockResolvedValueOnce({ status: 'unavailable', reason: 'no-api' })
    await state.openBuiltinAiPrompt()
    expect(utilsMocks.showError).toHaveBeenCalled()
    expect(state.aiPromptOpen).toBe(false)

    aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'available' })
    state.mindMapRef = null
    await state.openBuiltinAiPrompt()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先创建一个思维导图')
    expect(state.aiPromptOpen).toBe(false)

    state.mindMapRef = mm
    state.settings.depth = 99
    state.activeNodes = [{ data: { text: '   ' } }]
    await state.openBuiltinAiPrompt()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先选择一个节点或者输入一个主题')
    expect(state.aiPromptOpen).toBe(false)

    readyForPrompt(state)
    state.settings.depth = 99
    await state.openBuiltinAiPrompt()
    expect(libaiMocks.buildPrompt).toHaveBeenCalledWith(
      '主题',
      4,
      'next',
      expect.anything(),
      expect.anything(),
    )
    expect(state.aiPromptOpen).toBe(true)
    expect(state.aiPromptText).toBe('PROMPT')
    expect(aiMocks.generateText).not.toHaveBeenCalled()
    expect(state.aiPanelOpen).toBe(true)

    state.closeAiPromptModal()
    expect(state.aiPromptOpen).toBe(false)
    wrapper.unmount()
  })

  it('confirms the edited prompt, shows confirm loading, and handles empty/error paths', async () => {
    const { wrapper, state, mm } = await mountApp()
    readyForPrompt(state)
    await state.openBuiltinAiPrompt()
    expect(state.aiPromptOpen).toBe(true)

    state.aiPromptText = 'EDITED-PROMPT'
    let resolvePending
    const pending = new Promise((resolve) => {
      resolvePending = resolve
    })
    aiMocks.generateText.mockReturnValueOnce(pending)
    const inFlight = state.confirmAiGenerate()
    await nextTick()
    expect(state.isGenerating).toBe(true)
    expect(state.aiPromptOpen).toBe(true)
    await nextTick()
    expect(document.body.textContent).toContain('生成中')

    state.closeAiPromptModal()
    expect(state.aiPromptOpen).toBe(true)
    await state.confirmAiGenerate()

    resolvePending('[{"data":{"text":"idea"},"children":[]}]')
    await inFlight
    expect(aiMocks.generateText).toHaveBeenCalledWith(
      'EDITED-PROMPT',
      expect.any(Object),
    )
    expect(mm.execCommand).toHaveBeenCalledWith('INSERT_MULTI_CHILD_NODE', [], expect.any(Array))
    expect(state.aiPromptOpen).toBe(false)
    expect(state.isGenerating).toBe(false)

    readyForPrompt(state)
    await state.openBuiltinAiPrompt()
    libaiMocks.extractIdeas.mockReturnValueOnce([])
    await state.confirmAiGenerate()
    expect(utilsMocks.showError).toHaveBeenCalledWith(
      'AI返回内容为空或未解析到子节点，请重新生成',
    )
    expect(state.aiPromptOpen).toBe(true)

    aiMocks.generateText.mockRejectedValueOnce(new Error('llm down'))
    await state.confirmAiGenerate()
    expect(utilsMocks.showError.mock.calls.at(-1)[0]).toContain('llm down')
    expect(state.aiPromptOpen).toBe(true)

    state.aiPromptText = '   '
    await state.confirmAiGenerate()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先编辑或确认提示词')

    state.aiPromptText = 'again'
    state.mindMapRef = null
    await state.confirmAiGenerate()
    expect(utilsMocks.showError).toHaveBeenCalledWith('请先创建一个思维导图')

    state.mindMapRef = mm
    state.activeNodes = [
      {
        getData: () => ({ text: 'via-get', nextSystemPrompt: 'g' }),
      },
    ]
    state.settings.depth = -2
    await state.openBuiltinAiPrompt()
    expect(libaiMocks.buildPrompt.mock.calls.at(-1)[1]).toBe(1)
    wrapper.unmount()
  })

  it('auto-injects system prompt and maps theme tokens for SimpleChat', async () => {
    const { wrapper, state } = await mountApp()
    state.settings.systemPrompt = 'KB-FROM-SETTINGS'
    state.settings.theme = 'mint'
    state.settings.themeRootFillColor = '#00c0b8'
    state.activeNodes = [{ data: { text: '选中', nextSystemPrompt: 'hint' } }]
    await nextTick()
    expect(state.autoChatSystemPrompt).toContain('KB-FROM-SETTINGS')
    expect(state.autoChatSystemPrompt).toContain('选中')
    expect(state.simpleChatConfig.systemPrompt).toContain('KB-FROM-SETTINGS')
    expect(state.simpleChatThemeStyle['--sc-primary']).toBe('#00c0b8')
    expect(state.simpleChatThemeCss).toContain('--sc-primary')
    wrapper.unmount()
  })
})


describe('built-in AI helpers in editor', () => {
  it('ensureAiReady downloads model and AI side panel toggles', async () => {
    window.localStorage.removeItem('simplemind-ai-panel-open')
    const { wrapper, state } = await mountApp()
    aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'downloadable' })
    aiMocks.builtinPromptAI.ensureSession.mockImplementationOnce(async ({ onDownloadProgress }) => {
      onDownloadProgress?.(0.25)
      return {}
    })
    await expect(state.ensureAiReady()).resolves.toBe(true)
    expect(state.aiStatus).toBe('available')

    aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'downloadable' })
    aiMocks.builtinPromptAI.ensureSession.mockRejectedValueOnce(new Error('nope'))
    await expect(state.ensureAiReady()).resolves.toBe(false)
    expect(state.aiStatus).toBe('unavailable')

    aiMocks.checkBuiltinAvailability.mockRejectedValueOnce(new Error('probe fail'))
    await state.refreshAiAvailability()
    expect(state.aiStatus).toBe('unavailable')

    expect(state.aiPanelOpen).toBe(false)
    expect(wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)
    state.aiPanelOpen = true
    await nextTick()
    expect(wrapper.find('.ai-side-panel').exists()).toBe(true)
    state.aiPanelOpen = false
    await nextTick()
    expect(wrapper.find('.ai-panel-edge-toggle').exists()).toBe(true)

    // confirmAiGenerate retries when extractIdeas throws once
    state.activeNodes = [{ data: { text: '主题' } }]
    state.aiPromptText = 'PROMPT'
    state.mindMapRef = mindMapState.instances.at(-1)
    libaiMocks.extractIdeas
      .mockImplementationOnce(() => { throw new Error('bad json') })
      .mockReturnValueOnce([{ data: { text: 'retry' } }])
    aiMocks.generateText
      .mockResolvedValueOnce('bad')
      .mockResolvedValueOnce('[{"data":{"text":"retry"},"children":[]}]')
    await state.confirmAiGenerate()
    expect(aiMocks.generateText).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})

describe('template rendering', () => {
  it('shows generating label, disabled paste, no thinking drawer, and card iframe', async () => {
    const { wrapper, state } = await mountApp()
    state.isGenerating = true
    await nextTick()
    expect(wrapper.text()).toContain('生成中')

    state.show = true
    state.clipboardData = null
    await nextTick()
    expect(wrapper.find('.menu-item.disabled').exists()).toBe(true)

    expect(wrapper.find('[title="设置思考模版"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('打开:')

    state.cardModalOpen = true
    state.isCardLoading = true
    await nextTick()
    expect(document.body.textContent).toContain('加载中')
    state.isCardLoading = false
    state.cardHtmlUrl = 'blob:x'
    await nextTick()
    expect(document.body.querySelector('iframe[title="card-view"]')).toBeTruthy()
    wrapper.unmount()
  })

  it('loads pending create/template actions on mount', async () => {
    storageMocks.consumePendingEditorAction.mockReturnValueOnce({ type: 'create' })
    const created = await mountApp()
    expect(storageMocks.saveMindMapData).toHaveBeenCalled()
    created.wrapper.unmount()

    storageMocks.consumePendingEditorAction.mockReturnValueOnce({
      type: 'template',
      content: 'default1.json',
      layout: 'logicalStructure',
      thinkingModel: 'default',
    })
    const templated = await mountApp()
    expect(templated.state.settings.layout).toBe('logicalStructure')
    expect(templated.mm.setThemeConfig).toHaveBeenCalled()
    templated.wrapper.unmount()
  })

  it('loads template from route query when no pending action', async () => {
    const queried = await mountApp('/map?template=default1.json&layout=timeline')
    expect(queried.state.settings.layout).toBe('timeline')
    queried.wrapper.unmount()
  })

  it('warns when pending template loading throws', async () => {
    storageMocks.consumePendingEditorAction.mockReturnValueOnce({
      type: 'template',
      content: 'default1.json',
      layout: 'mindMap',
    })
    const constMod = await import('../src/const.js')
    const spy = vi.spyOn(constMod, 'loadExampleTemplate').mockRejectedValueOnce(new Error('boom'))
    const failed = await mountApp()
    expect(console.warn).toHaveBeenCalled()
    spy.mockRestore()
    failed.wrapper.unmount()
  })
})

describe('export buttons', () => {
  it('clicks every export format button', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.settingsOpen = true
    state.activeKey = 'export'
    await flushPromises()
    await nextTick()
    const formats = ['smm', 'json', 'svg', 'png', 'pdf', 'md', 'xmind', 'txt', 'cardhtml']
    const buttons = [...document.body.querySelectorAll('.chart-list button')]
    expect(buttons.length).toBeGreaterThanOrEqual(formats.length)
    for (const btn of buttons) {
      btn.click()
    }
    await nextTick()
    expect(utilsMocks.exportMindMap.mock.calls.length).toBeGreaterThanOrEqual(formats.length)
    wrapper.unmount()
  })
})

describe('coverage edge branches', () => {
  it('covers validateTargetNode without a map, fallbacks, and v-model handlers', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.zoomOut()
    expect(state.zoom).toBeCloseTo(0.9)

    state.isDetailMode = true
    await nextTick()

    state.settings.language = 'fr-FR'
    await nextTick()

    state.mindMapRef = null
    utilsMocks.showError.mockClear()
    state.addChildNode()
    state.removeCurrentNode()
    state.removeNode()
    state.copyNode()
    state.cutNode()
    state.pasteNode()
    state.markNode(true)
    expect(utilsMocks.showError).toHaveBeenCalledWith('createMapFirst')

    state.mindMapRef = mm
    const viaActive = {
      getData: () => ({ data: { text: 'active', uid: 'a1' }, children: [] }),
    }
    state.currentNode = null
    state.activeNodes = [viaActive]
    state.copyNode()
    state.removeNode()
    state.cutNode()
    state.markNode(true)
    state.pasteNode()

    state.currentNode = {}
    state.copyNode()

    mm.getData.mockReturnValueOnce({})
    await state.showCardModal()

    mm.getData.mockImplementationOnce(() => {
      throw 'card-string-error'
    })
    await state.showCardModal()

    libaiMocks.expandPrompt.mockRejectedValueOnce('expand-string')
    await state.expandSystemPrompt()

    parserMocks.parseFileAsPrompt.mockRejectedValueOnce('parse-string')
    await state.handleParsePromptUpload({ name: 'x.md' })

    fetch.mockResolvedValueOnce({ ok: true, text: async () => 'not-json' })
    await state.newMap('https://x/bad.json')

    state.activeNodes = [{ data: {} }]
    state.settings.depth = 'nope'
    await state.aiGenerate()
    expect(state.aiPanelOpen).toBe(true)

    state.activeNodes = [{ data: { text: 'ok' } }]
    await state.openBuiltinAiPrompt()
    aiMocks.generateText.mockRejectedValueOnce('bare-string')
    await state.confirmAiGenerate()

    state.settings.language = 'zh-CN'
    state.show = true
    state.clipboardData = { data: { text: 'clip' }, children: [] }
    await nextTick()
    const items = [...document.body.querySelectorAll('.menu-item')]
    expect(items.length).toBeGreaterThanOrEqual(8)
    items[5].click()
    items[6].click()
    items[7].click()
    await nextTick()

    state.settingsOpen = true
    state.activeKey = 'settings'
    await flushPromises()
    await nextTick()

    const emitValue = async (name, value = 'x') => {
      const comps = wrapper.findAllComponents({ name })
      for (const comp of comps) {
        await comp.vm.$emit('update:value', value)
      }
    }
    await emitValue('AInput')
    await emitValue('AInputNumber', 3)
    await emitValue('ATextarea')
    await emitValue('Input')
    await emitValue('InputNumber', 3)
    await emitValue('Textarea')
    await emitValue('ASelect', 'dark')
    await emitValue('Select', 'dark')
    await nextTick()


    const layoutBtns = [...document.body.querySelectorAll('.chart-list button')]
    expect(layoutBtns.length).toBeGreaterThan(0)
    layoutBtns[0].click()
    await nextTick()

    const modals = wrapper.findAllComponents({ name: 'AModal' })
    for (const modal of modals) {
      await modal.vm.$emit('update:open', true)
      await modal.vm.$emit('update:open', false)
    }
    const tabs = wrapper.findComponent({ name: 'ATabs' })
    if (tabs.exists()) {
      await tabs.vm.$emit('update:activeKey', 'moreSettings')
    }

    state.activeKey = 'moreSettings'
    await flushPromises()
    await nextTick()
    document.body.querySelectorAll('input[type="color"]').forEach((input) => {
      input.value = '#abcdef'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await emitValue('AInputNumber', 4)
    wrapper.unmount()
  })

  it('uses layout/theme fallbacks and a zero initial scale', async () => {
    mindMapState.viewScale = 0
    storageMocks.loadSettingsFromStorage.mockImplementation((defaults) => ({
      ...defaults,
      layout: '',
      theme: '',
    }))
    const { wrapper, mm } = await mountApp()
    expect(mm.opts.layout).toBe('mindMap')
    wrapper.unmount()
  })

  it('falls back to scale 1 when view.scale is not a number', async () => {
    mindMapState.viewScale = vi.fn()
    const { wrapper, state } = await mountApp()
    expect(state.zoom).toBe(1)
    wrapper.unmount()
  })
})

describe('editor runtime performance and cleanup', () => {
  beforeEach(() => {
    window.localStorage.removeItem('simplemind-ai-panel-open')
  })

  afterEach(() => {
    vi.useRealTimers()
    window.localStorage.removeItem('simplemind-ai-panel-open')
  })

  it('coalesces rAF resizes after DOM updates, handles phases, skips zero size, and never dispatches window resize', async () => {
    const { wrapper, state, mm } = await mountApp()
    await new Promise((r) => setTimeout(r, 60))
    vi.useFakeTimers()
    const container = document.getElementById('mindMapContainer')
    let rect = { width: 1200, height: 800 }
    container.getBoundingClientRect = () => rect
    const globalResize = vi.fn()
    window.addEventListener('resize', globalResize)
    const flushRaf = async () => {
      await nextTick()
      await nextTick()
      await vi.advanceTimersByTimeAsync(40)
      await nextTick()
    }
    try {
      mm.resize.mockClear()
      const observed = []
      mm.resize.mockImplementation(() => {
        observed.push(wrapper.find('#mindMapContainer').classes().includes('with-ai-panel'))
      })

      await state.aiGenerate()
      await flushRaf()
      expect(mm.resize).toHaveBeenCalledTimes(1)
      expect(observed).toEqual([true])

      mm.resize.mockClear()
      state.onChatPanelResize({ width: 420, phase: 'move' })
      state.onChatPanelResize({ detail: { width: 460, phase: 'move' } })
      state.onChatPanelResize({ width: 500, phase: 'end' })
      expect(state.aiPanelWidth).toBe(500)
      expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('500px')
      await flushRaf()
      expect(mm.resize).toHaveBeenCalledTimes(1)

      mm.resize.mockClear()
      state.onChatPanelResize({ width: 520, phase: 'move' })
      state.onChatPanelResize({ width: 540, phase: 'move' })
      await vi.advanceTimersByTimeAsync(20)
      expect(mm.resize).toHaveBeenCalledTimes(1)

      mm.resize.mockClear()
      rect = { width: 0, height: 800 }
      state.onChatPanelResize({ width: 560, phase: 'end' })
      await flushRaf()
      expect(mm.resize).not.toHaveBeenCalled()
      rect = { width: 900, height: 700 }
      window.dispatchEvent(new Event('resize'))
      await vi.advanceTimersByTimeAsync(20)
      expect(mm.resize).toHaveBeenCalledTimes(1)
      expect(globalResize).toHaveBeenCalledTimes(1)

      mm.resize.mockClear()
      observed.length = 0
      state.onAiPanelClose()
      await flushRaf()
      expect(observed).toEqual([false])
      expect(globalResize).toHaveBeenCalledTimes(1)
    } finally {
      window.removeEventListener('resize', globalResize)
      vi.useRealTimers()
      wrapper.unmount()
    }
  })

  it('observes container with ResizeObserver, window resize fallback, and cleans up on unmount', async () => {
    const observers = []
    class FakeResizeObserver {
      constructor(cb) {
        this.cb = cb
        this.observe = vi.fn()
        this.disconnect = vi.fn()
        observers.push(this)
      }
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    const { wrapper, state, mm } = await mountApp()
    expect(observers).toHaveLength(1)
    expect(observers[0].observe).toHaveBeenCalledWith(document.getElementById('mindMapContainer'))

    const rectSpy = vi.spyOn(document.getElementById('mindMapContainer'), 'getBoundingClientRect')
      .mockReturnValue({ width: 900, height: 700 })
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    try {
      await new Promise((r) => setTimeout(r, 50))
      mm.resize.mockClear()
      observers[0].cb([])
      await new Promise((r) => setTimeout(r, 50))
      expect(mm.resize).toHaveBeenCalledTimes(1)

      wrapper.unmount()
      expect(observers[0].disconnect).toHaveBeenCalledTimes(1)
      expect(removeSpy.mock.calls.some(([type]) => type === 'resize')).toBe(true)
      mm.resize.mockClear()
      observers[0].cb([])
      window.dispatchEvent(new Event('resize'))
      await new Promise((r) => setTimeout(r, 60))
      expect(mm.resize).not.toHaveBeenCalled()
      expect(state.mindMapRef).toBeNull()
    } finally {
      removeSpy.mockRestore()
      rectSpy.mockRestore()
    }
  })

  it.each([
    ['create', { type: 'create' }],
    ['template', { type: 'template', content: 'default1.json' }],
  ])('cleans up the editor after entering through %s', async (_name, action) => {
    const warn = vi.spyOn(console, 'warn')
    warn.mockClear()
    const docRemove = vi.spyOn(document, 'removeEventListener')
    const winRemove = vi.spyOn(window, 'removeEventListener')
    const docAdd = vi.spyOn(document, 'addEventListener')
    const winAdd = vi.spyOn(window, 'addEventListener')
    try {
      storageMocks.consumePendingEditorAction.mockReturnValueOnce(action)
      const { wrapper, state, mm } = await mountApp()
      expect(mm).toBeTruthy()
      const visibility = docAdd.mock.calls.find(([type]) => type === 'visibilitychange')?.[1]
      const click = docAdd.mock.calls.find(([type, fn]) => type === 'click' && fn === state.hideContextMenu)?.[1]
      const pagehide = winAdd.mock.calls.find(([type]) => type === 'pagehide')?.[1]
      expect(visibility).toBeTypeOf('function')
      expect(pagehide).toBeTypeOf('function')

      vi.useFakeTimers()
      state.onChatPanelResize({ width: 450 })
      state.settings.lineWidth = 9
      await nextTick()
      storageMocks.flushMindMapSave.mockClear()
      let flushedBeforeDestroy = false
      mm.destroy.mockImplementation(() => {
        flushedBeforeDestroy = storageMocks.flushMindMapSave.mock.calls.length > 0
      })
      wrapper.unmount()

      expect(mm.destroy).toHaveBeenCalledTimes(1)
      expect(flushedBeforeDestroy).toBe(true)
      expect(docRemove).toHaveBeenCalledWith('visibilitychange', visibility)
      expect(winRemove).toHaveBeenCalledWith('pagehide', pagehide)
      expect(click).toBeTypeOf('function')
      expect(docRemove).toHaveBeenCalledWith('click', click)
      mm.setThemeConfig.mockClear()
      await vi.runOnlyPendingTimersAsync()
      expect(mm.resize).not.toHaveBeenCalled()
      expect(mm.setThemeConfig).not.toHaveBeenCalled()
      const lifecycleWarnings = warn.mock.calls.filter((args) =>
        args.some((arg) => String(arg).includes('onUnmounted') || String(arg).includes('lifecycle')),
      )
      expect(lifecycleWarnings).toEqual([])
    } finally {
      docRemove.mockRestore()
      winRemove.mockRestore()
      docAdd.mockRestore()
      winAdd.mockRestore()
    }
  })

  it.each(['pending', 'query'])('does not create a map when unmounted during %s template loading', async (kind) => {
    const constMod = await import('../src/const.js')
    let resolveTemplate
    const spy = vi.spyOn(constMod, 'loadExampleTemplate').mockImplementationOnce(
      () => new Promise((resolve) => { resolveTemplate = resolve }),
    )
    try {
      if (kind === 'pending') {
        storageMocks.consumePendingEditorAction.mockReturnValueOnce({ type: 'template', content: 'default1.json' })
      }
      const router = await createTestRouter(kind === 'query' ? '/map?template=default1.json' : '/map')
      const wrapper = mount(EditorView, { attachTo: document.body, global: { plugins: [router] } })
      await flushPromises()
      wrapper.unmount()
      resolveTemplate({ data: { text: 'late' }, children: [] })
      await flushPromises()
      expect(mindMapState.instances).toHaveLength(0)
      expect(storageMocks.saveMindMapData).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it('applies a selected theme once and still applies default and custom settings', async () => {
    const { wrapper, state, mm } = await mountApp()
    vi.useFakeTimers()
    try {
      mm.setThemeConfig.mockClear()
      state.settings.theme = 'dark'
      await nextTick()
      await nextTick()
      vi.advanceTimersByTime(120)
      expect(mm.setTheme).toHaveBeenCalledTimes(1)
      expect(mm.setTheme).toHaveBeenCalledWith('dark')
      expect(mm.setThemeConfig).not.toHaveBeenCalled()

      state.settings.lineWidth = 7
      await nextTick()
      vi.advanceTimersByTime(120)
      expect(mm.setThemeConfig).toHaveBeenCalledTimes(1)
      expect(mm.setThemeConfig).toHaveBeenLastCalledWith(expect.objectContaining({ lineWidth: 7 }))

      mm.setThemeConfig.mockClear()
      state.settings.theme = ''
      await nextTick()
      await nextTick()
      vi.advanceTimersByTime(120)
      expect(mm.setTheme).toHaveBeenLastCalledWith('')

      // The default entry has theme data; an entry without data explicitly applies configuration.
      mm.setThemeConfig.mockClear()
      state.settings.theme = 'missing-theme'
      await nextTick()
      vi.advanceTimersByTime(120)
      expect(mm.setThemeConfig).toHaveBeenCalledTimes(1)

      mm.setThemeConfig.mockClear()
      state.settings.theme = 'dark'
      await nextTick()
      state.settings.lineStyle = 'straight'
      await nextTick()
      vi.advanceTimersByTime(120)
      expect(mm.setThemeConfig).toHaveBeenCalledTimes(1)
    } finally {
      wrapper.unmount()
    }
  })

  it('shows card loading before generating and revokes URLs on reopen, close, and failure', async () => {
    const { wrapper, state, mm } = await mountApp()
    let count = 0
    URL.createObjectURL.mockImplementation(() => 'blob:card-' + (++count))
    URL.revokeObjectURL.mockClear()
    mm.getData.mockClear()
    try {
      const first = state.showCardModal()
      expect(state.cardModalOpen).toBe(true)
      expect(state.isCardLoading).toBe(true)
      await nextTick()
      expect(document.body.querySelector('.card-loading')).toBeTruthy()
      expect(mm.getData).not.toHaveBeenCalled()
      await first
      expect(state.isCardLoading).toBe(false)
      expect(state.cardHtmlUrl).toBe('blob:card-1')

      await state.showCardModal()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1')
      expect(state.cardHtmlUrl).toBe('blob:card-2')

      state.cardModalOpen = false
      await nextTick()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-2')
      expect(state.cardHtmlUrl).toBe('')

      const cancelled = state.showCardModal()
      state.cardModalOpen = false
      await cancelled
      expect(count).toBe(2)
      expect(state.cardHtmlUrl).toBe('')

      mm.getData.mockImplementationOnce(() => { throw new Error('failed cards') })
      await state.showCardModal()
      expect(utilsMocks.showError).toHaveBeenCalled()
      expect(state.cardModalOpen).toBe(false)
      expect(state.isCardLoading).toBe(false)
      expect(state.cardHtmlUrl).toBe('')

      await state.showCardModal()
      const last = state.cardHtmlUrl
      wrapper.unmount()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith(last)
    } finally {
      if (wrapper.vm.$.isUnmounted !== true) wrapper.unmount()
      URL.createObjectURL.mockReset()
      URL.createObjectURL.mockReturnValue('blob:card')
    }
  })
})

describe('editor appearance and context menu bounds', () => {
  it('syncs dark appearance and language with the document', async () => {
    const original = utilsMocks.getThemeList.getMockImplementation()
    utilsMocks.getThemeList.mockImplementation(() => original().map((item) =>
      item.value === 'dark' ? { ...item, dark: true } : item,
    ))
    try {
      const { wrapper, state } = await mountApp()
      state.settings.theme = 'dark'
      state.settings.language = 'en-US'
      await nextTick()
      await nextTick()
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(document.documentElement.lang).toBe('en-US')
      const { theme } = await import('ant-design-vue')
      expect(state.antThemeConfig.algorithm).toBe(theme.darkAlgorithm)
      expect(state.getThemeOptionColor(state.themeList.find((item) => item.value === 'mint'))).toBe('#1f2937')
      expect(state.getThemeOptionColor(state.themeList.find((item) => item.value === 'dark'))).toBe('#ffffff')

      state.settings.theme = ''
      state.settings.language = 'zh-CN'
      await nextTick()
      await nextTick()
      expect(document.documentElement.dataset.theme).toBe('light')
      expect(document.documentElement.lang).toBe('zh-CN')
      expect(state.antThemeConfig.algorithm).toBe(theme.defaultAlgorithm)
      wrapper.unmount()
    } finally {
      utilsMocks.getThemeList.mockImplementation(original)
    }
  })

  it.each([
    ['bottom-right', 5000, 5000],
    ['top-left', -30, -30],
    ['middle', 20, 30],
  ])('keeps the context menu inside the viewport at %s', async (where, x, y) => {
    const { wrapper, state } = await mountApp()
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
      if (this.classList?.contains('context-menu')) {
        return { width: 180, height: 280, top: 0, left: 0, right: 180, bottom: 280, x: 0, y: 0, toJSON() {} }
      }
      return { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} }
    })
    try {
      await mindMapState.handlers.node_contextmenu(
        { clientX: x, clientY: y, preventDefault: vi.fn(), stopPropagation: vi.fn() },
        { data: { text: 'node' } },
      )
      await nextTick()
      const menu = wrapper.find('.context-menu')
      expect(menu.exists()).toBe(true)
      expect(menu.findAll('.menu-item')).toHaveLength(8)
      if (where === 'bottom-right') {
        expect(state.left).toBe(window.innerWidth - 180 - 8)
        expect(state.top).toBe(window.innerHeight - 280 - 8)
      } else if (where === 'top-left') {
        expect(state.left).toBe(8)
        expect(state.top).toBe(8)
      } else {
        expect(state.left).toBe(30)
        expect(state.top).toBe(40)
      }
    } finally {
      rectSpy.mockRestore()
      wrapper.unmount()
    }
  })
})

describe('editor fallback and asynchronous edge cases', () => {
  afterEach(() => {
    vi.useRealTimers()
    window.localStorage.removeItem('simplemind-ai-panel-open')
  })

  it('maps fallback chat themes and exposes host tools for the current selection', async () => {
    const { wrapper, state, mm } = await mountApp()
    state.settings.theme = 'missing'
    state.settings.backgroundColor = ''
    state.settings.themeRootFillColor = ''
    state.settings.thinkingModel = 'missing'
    expect(state.simpleChatThemeStyle['--sc-primary']).toBe('#00c0b8')
    expect(state.simpleChatThemeStyle['--sc-muted-bg']).toBe('#f5f5f5')
    expect(state.autoChatSystemPrompt).toBeTruthy()

    state.settings.theme = 'dark'
    state.settings.themeRootFillColor = '#ffffff'
    expect(state.simpleChatThemeStyle['--sc-primary']).toBe('#00c0b8')

    const get = state.mindChatTools.find((tool) => tool.name === 'get_selected_node')
    const add = state.mindChatTools.find((tool) => tool.name === 'add_child_nodes')
    state.activeNodes = []
    state.currentNode = { data: { text: 'current' } }
    await expect(get.handler()).rejects.toThrow('未选中节点')

    const flatData = { text: 'active', uid: 'active-1' }
    const childArr = []
    const activeNode = {
      mindMap: mm,
      getData: () => ({ ...flatData }),
      getPureData: () => ({ data: flatData, children: childArr }),
      children: childArr,
      active() { state.activeNodes = [activeNode] },
    }
    mm.renderer = { root: { children: [activeNode] } }
    mm.execCommand.mockImplementation((cmd, _targets, items) => {
      if (cmd === 'INSERT_MULTI_CHILD_NODE') {
        for (const item of items) childArr.push(item)
        state.activeNodes = []
      }
    })
    state.activeNodes = [activeNode]
    const added = await add.handler({ children: [{ text: 'child' }] })
    expect(added).toEqual({ added: 1, texts: ['child'], parentUid: 'active-1', parentText: 'active' })
    expect(state.selectedNodeForChat).toBe(state.activeNodes[0])
    state.activeNodes = []
    const rendererNode = { getData: () => ({ text: 'from-renderer', uid: 'r1' }) }
    mm.renderer = { root: { children: [] }, activeNodeList: [rendererNode] }
    expect(state.selectedNodeForChat).toBe(state.mindMapRef.renderer.activeNodeList[0])
    state.mindMapRef.renderer = undefined
    expect(state.selectedNodeForChat).toBeNull()
    state.currentNode = null

    mm.getData.mockImplementationOnce(() => { throw new Error('no data') })
    state.refreshMapChatId()
    expect(state.mapChatId).toBe('default')
    expect(state.chatStorageKey).toBe('simplemind-chat-default')

    state.aiPanelOpen = true
    await flushPromises()
    state.onAiPanelOpenUpdate(true)
    expect(state.aiPanelOpen).toBe(true)
    state.onAiPanelOpenUpdate(false)
    expect(state.aiPanelOpen).toBe(false)
    wrapper.unmount()
  })

  it('handles unavailable storage and resize errors without breaking navigation', async () => {
    const { wrapper, state, mm } = await mountApp()
    await state.ensureSimpleChatRuntime()
    const rectSpy = vi.spyOn(document.getElementById('mindMapContainer'), 'getBoundingClientRect')
      .mockReturnValue({ width: 900, height: 700 })
    await new Promise((r) => setTimeout(r, 40))
    vi.useFakeTimers()
    mm.resize.mockClear()
    mm.resize.mockImplementation(() => { throw new Error('resize failed') })
    try {
      state.onChatPanelResize({})
      expect(state.aiPanelWidth).toBe(400)
      await vi.advanceTimersByTimeAsync(40)
      expect(mm.resize).toHaveBeenCalledTimes(1)
    } finally {
      rectSpy.mockRestore()
    }

    state.scheduleMindMapResize({ immediate: true })
    await nextTick()
    state.scheduleMindMapResize({ immediate: true })
    await nextTick()

    const styleSpy = vi.spyOn(document.documentElement.style, 'setProperty').mockImplementation(() => {
      throw new Error('style unavailable')
    })
    try {
      state.setAiPanelWidth(450)
      expect(state.aiPanelWidth).toBe(450)
    } finally {
      styleSpy.mockRestore()
    }

    storageMocks.flushMindMapSave.mockImplementationOnce(() => { throw new Error('flush failed') })
    storageMocks.saveSettingsToStorage.mockImplementationOnce(() => { throw new Error('save failed') })
    state.goHome()
    await flushPromises()
    wrapper.unmount()
    state.scheduleMindMapResize()
    expect(mm.destroy).toHaveBeenCalledTimes(1)
  })

  it('reports AI progress and handles unavailable secondary AI actions', async () => {
    const { wrapper, state } = await mountApp()
    aiMocks.checkBuiltinAvailability.mockRejectedValueOnce('offline')
    expect(await state.refreshAiAvailability()).toEqual({ status: 'unavailable', reason: 'offline' })

    aiMocks.checkBuiltinAvailability.mockResolvedValue('unused')
    aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'unavailable' })
    await state.expandSystemPrompt()
    expect(utilsMocks.showError).toHaveBeenCalled()

    aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'available' })
    libaiMocks.expandPrompt.mockImplementationOnce(async ({ onDownloadProgress }) => {
      onDownloadProgress(0.5)
      return ''
    })
    await state.expandSystemPrompt()
    expect(state.aiProgress).toBe(0.5)

    state.activeNodes = [{ data: { text: 'root' } }]
    state.aiPromptText = 'prompt'
    aiMocks.generateText.mockImplementationOnce(async (_prompt, options) => {
      options.onDownloadProgress(0.7)
      return 'bad'
    })
    aiMocks.generateText.mockImplementationOnce(async (_prompt, options) => {
      options.onDownloadProgress(0.9)
      return '[]'
    })
    libaiMocks.extractIdeas.mockImplementationOnce(() => { throw new Error('bad json') })
    await state.confirmAiGenerate()
    expect(state.aiProgress).toBe(0.9)

    aiMocks.checkBuiltinAvailability.mockResolvedValue({ status: 'unavailable' })
    state.aiPromptText = 'prompt'
    await state.confirmAiGenerate()
    expect(state.isGenerating).toBe(false)
    wrapper.unmount()
  })

  it('continues creating a map when initial persistence fails', async () => {
    storageMocks.consumePendingEditorAction.mockReturnValueOnce({ type: 'create' })
    storageMocks.saveMindMapData.mockImplementationOnce(() => { throw new Error('quota') })
    const created = await mountApp()
    expect(created.mm).toBeTruthy()
    storageMocks.flushMindMapSave.mockImplementationOnce(() => { throw new Error('quota') })
    created.wrapper.unmount()
    expect(created.mm.destroy).toHaveBeenCalledTimes(1)

    const queried = await mountApp('/map?template=missing-template.json')
    expect(queried.mm).toBeTruthy()
    queried.wrapper.unmount()
  })

  it('restores a persisted panel and cancels its pending frame on unmount', async () => {
    window.localStorage.setItem('simplemind-ai-panel-open', '1')
    const { wrapper, state, mm } = await mountApp()
    expect(state.aiPanelOpen).toBe(true)
    vi.useFakeTimers()
    state.scheduleMindMapResize({ immediate: true })
    await nextTick()
    wrapper.unmount()
    await vi.runOnlyPendingTimersAsync()
    expect(mm.destroy).toHaveBeenCalledTimes(1)
  })
})
