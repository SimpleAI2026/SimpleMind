import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMindChatTools,
  DEFAULT_CHAT_SYSTEM_PROMPT,
  NO_TOOL_CHAT_SYSTEM_PROMPT,
  buildAutoChatSystemPrompt,
  buildSimpleChatLabels,
} from '../src/ai/simpleChatTools.js'
import zhCN from '../src/locales/zh-CN.json'
import enUS from '../src/locales/en-US.json'
import '../src/vendor/simplechat/index.js'

function createNode(mm, { text, uid, note, nextSystemPrompt, children = [], isGeneralization = false, withActive = true }) {
  const flat = { text, uid }
  if (note) flat.note = note
  if (nextSystemPrompt) flat.nextSystemPrompt = nextSystemPrompt
  const nodeData = { data: { ...flat }, children: [] }
  const node = {
    mindMap: mm,
    isGeneralization,
    nodeData,
    children: [],
    getData(key) {
      return key === undefined ? { ...nodeData.data } : nodeData.data[key]
    },
    getPureData() {
      return nodeData
    },
  }
  if (withActive) {
    node.active = vi.fn(() => {
      mm._activeList = [node]
      node.nodeData.data.isActive = true
    })
  }
  for (const child of children) attachChild(node, child)
  return node
}

function attachChild(parent, child) {
  parent.children.push(child)
  parent.nodeData.children.push(child.nodeData)
}

function createFakeMind(parentSpec = { text: 'parent', uid: 'p1' }) {
  const mm = {
    execCommand: vi.fn(),
    renderer: { root: null },
    _activeList: [],
    insertSucceeds: true,
  }
  const root = createNode(mm, { text: 'root', uid: 'root-uid', children: [] })
  const parent = createNode(mm, parentSpec)
  attachChild(root, parent)
  mm.renderer.root = root
  mm._activeList = [parent]
  mm.execCommand.mockImplementation((cmd, ...args) => {
    if (cmd === 'INSERT_MULTI_CHILD_NODE') {
      if (!mm.insertSucceeds) return
      const [targets, childList] = args
      for (const t of targets) {
        const created = []
        for (const item of childList) {
          const childNode = createNode(mm, {
            text: item.data.text,
            note: item.data.note,
            nextSystemPrompt: item.data.nextSystemPrompt,
            uid: `gen-${Math.random().toString(36).slice(2, 9)}`,
          })
          attachChild(t, childNode)
          created.push(childNode)
        }
        mm._activeList = created
      }
      for (const n of mm._activeList) n.nodeData.data.isActive = true
    } else if (cmd === 'CLEAR_ACTIVE_NODE') {
      for (const n of mm._activeList) {
        if (n.nodeData) n.nodeData.data.isActive = false
      }
      mm._activeList = []
    } else if (cmd === 'SET_NODE_ACTIVE') {
      const [n, active] = args
      if (active) {
        mm._activeList = [n]
        n.nodeData.data.isActive = true
      }
    }
  })
  return { mm, root, parent }
}

describe('createMindChatTools', () => {
  it('registers only the two minimal tools with bounded schema', () => {
    const tools = createMindChatTools({ getMindMap: () => ({}), getActiveNodes: () => [] })
    expect(tools.map((t) => t.name)).toEqual(['get_selected_node', 'add_child_nodes'])
    const add = tools[1]
    expect(add.parameters.required).toEqual(['children'])
    expect(add.parameters.additionalProperties).toBe(false)
    expect(add.parameters.properties.children.minItems).toBe(1)
    expect(add.parameters.properties.children.maxItems).toBe(20)
    expect(add.parameters.properties.expectedTargetUid.type).toBe('string')
    expect(DEFAULT_CHAT_SYSTEM_PROMPT).toContain('expectedTargetUid')
  })

  it('get_selected_node throws when nothing selected and reads flat MindMapNode.getData()', async () => {
    let selected = []
    const tools = createMindChatTools({ getMindMap: () => ({}), getActiveNodes: () => selected })
    const get = tools[0]
    await expect(get.handler({})).rejects.toThrow('未选中节点')
    selected = null
    await expect(get.handler({})).rejects.toThrow('No node selected')

    selected = [{
      getData: () => ({ text: '根主题', note: '备注', nextSystemPrompt: '继续拆解', uid: 'u-1' }),
      children: [{}, {}],
    }]
    await expect(get.handler({})).resolves.toEqual({
      text: '根主题',
      note: '备注',
      nextSystemPrompt: '继续拆解',
      uid: 'u-1',
      childCount: 2,
    })

    selected = [{ getData: () => ({ data: { text: '树形', uid: 't9' }, children: [1] }) }]
    await expect(get.handler({})).resolves.toMatchObject({ text: '树形', uid: 't9', childCount: 1 })

    selected = [{ data: { text: 'plain', note: 'n', nextSystemPrompt: 'p', uid: 'u' }, children: [1, 2] }]
    await expect(get.handler({})).resolves.toEqual({
      text: 'plain', note: 'n', nextSystemPrompt: 'p', uid: 'u', childCount: 2,
    })

    selected = [{ getData: () => null }]
    await expect(get.handler({})).resolves.toEqual({
      text: '', note: '', nextSystemPrompt: '', uid: null, childCount: 0,
    })
  })

  it('add_child_nodes keeps consecutive multi-turn insertions as siblings under original parent', async () => {
    const { mm, parent } = createFakeMind({ text: '主题', uid: 'topic-1' })
    const [get, add] = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })

    const info = await get.handler({})
    expect(info).toEqual({ text: '主题', note: '', nextSystemPrompt: '', uid: 'topic-1', childCount: 0 })

    const r1 = await add.handler({
      children: [{ text: ' AI子1 ', note: ' n1 ', nextSystemPrompt: ' np1 ' }, { text: 'AI子2' }],
      expectedTargetUid: info.uid,
    })
    expect(r1).toEqual({ added: 2, texts: ['AI子1', 'AI子2'], parentUid: 'topic-1', parentText: '主题' })
    expect(mm._activeList).toEqual([parent])
    expect(parent.active).toHaveBeenCalled()

    const r2 = await add.handler({ children: [{ text: 'AI孙?' }], expectedTargetUid: info.uid })
    expect(r2.added).toBe(1)
    expect(r2.parentUid).toBe('topic-1')
    expect(mm._activeList).toEqual([parent])
    expect(parent.nodeData.children.map((c) => c.data.text)).toEqual(['AI子1', 'AI子2', 'AI孙?'])
    expect(parent.children[0].nodeData.children).toHaveLength(0)
    expect(mm.execCommand).toHaveBeenCalledWith('CLEAR_ACTIVE_NODE')
  })

  it('uses SET_NODE_ACTIVE fallback when parent mock has no active() method', async () => {
    const { mm, parent } = createFakeMind()
    const plainParent = {
      mindMap: mm,
      nodeData: parent.nodeData,
      children: parent.children,
      getData: parent.getData,
      getPureData: parent.getPureData,
    }
    mm.renderer.root.children = [plainParent]
    mm._activeList = [plainParent]
    const add = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })[1]
    const res = await add.handler({ children: [{ text: 'x' }] })
    expect(res.added).toBe(1)
    expect(mm.execCommand).toHaveBeenCalledWith('SET_NODE_ACTIVE', plainParent, true)
  })

  it('rejects stale expectedTargetUid or changed selection without inserting', async () => {
    const { mm } = createFakeMind()
    const other = createNode(mm, { text: 'other', uid: 'u2' })
    attachChild(mm.renderer.root, other)
    const add = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })[1]

    mm._activeList = [other]
    await expect(add.handler({ children: [{ text: 'x' }], expectedTargetUid: 'p1' })).rejects.toThrow('选中节点已变化')
    expect(mm.execCommand).not.toHaveBeenCalledWith('INSERT_MULTI_CHILD_NODE', expect.anything(), expect.anything())
  })

  it('rejects invalid targets (no mind map, no selection, generalization, foreign instance, detached node)', async () => {
    const { mm, parent } = createFakeMind()
    const addWith = (mmGetter, activeGetter) =>
      createMindChatTools({ getMindMap: mmGetter, getActiveNodes: activeGetter })[1].handler({ children: [{ text: 'x' }] })

    await expect(addWith(() => null, () => [parent])).rejects.toThrow('脑图尚未就绪')
    await expect(addWith(() => ({}), () => [parent])).rejects.toThrow('脑图尚未就绪')
    await expect(addWith(() => mm, () => [])).rejects.toThrow('未选中节点')

    parent.isGeneralization = true
    await expect(addWith(() => mm, () => [parent])).rejects.toThrow('概要节点不支持')
    parent.isGeneralization = false

    const otherMm = { execCommand: vi.fn(), renderer: { root: parent } }
    const foreignNode = createNode(otherMm, { text: 'foreign', uid: 'foreign-1' })
    await expect(addWith(() => mm, () => [foreignNode])).rejects.toThrow('不属于当前脑图实例')

    const detached = createNode(mm, { text: 'detached', uid: 'detached-u' })
    await expect(addWith(() => mm, () => [detached])).rejects.toThrow('不属于当前脑图树')
    expect(mm.execCommand).not.toHaveBeenCalled()
  })

  it('atomically rejects invalid children arrays and blank/non-object items', async () => {
    const { mm } = createFakeMind()
    const add = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })[1]
    const badInputs = [
      undefined,
      [],
      Array.from({ length: 21 }, (_, i) => ({ text: `n${i}` })),
      [null],
      ['str'],
      [{}],
      [{ text: '   ' }],
      [{ text: 'ok' }, { text: null }],
    ]
    for (const children of badInputs) {
      await expect(add.handler({ children })).rejects.toThrow(Error)
    }
    expect(mm.execCommand).not.toHaveBeenCalled()
  })

  it('throws instead of reporting ok when underlying insert adds nothing', async () => {
    const { mm } = createFakeMind()
    mm.insertSucceeds = false
    const add = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })[1]
    await expect(add.handler({ children: [{ text: 'x' }] })).rejects.toThrow('未成功插入子节点')
    expect(mm.execCommand).not.toHaveBeenCalledWith('CLEAR_ACTIVE_NODE')
  })

  it('throws when a previously resolved target was detached before insertion', async () => {
    const { mm } = createFakeMind()
    mm.renderer.root = { children: [] }
    const add = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })[1]
    await expect(add.handler({ children: [{ text: 'x' }] })).rejects.toThrow()
  })
})

describe('buildAutoChatSystemPrompt and buildSimpleChatLabels', () => {
  it('injects knowledge base, selection, and thinking model with tools enabled by default', () => {
    const prompt = buildAutoChatSystemPrompt({
      knowledgeBase: 'KB content here',
      language: 'zh-CN',
      thinkingModelLabel: '第一性原理',
      thinkingModelDescription: '拆解本质',
      selectedText: '主题节点',
      selectedHint: '扩展方向',
    })
    expect(prompt).toContain('get_selected_node')
    expect(prompt).toContain('KB content here')
    expect(prompt).toContain('主题节点')
    expect(prompt).toContain('扩展方向')
    expect(prompt).toContain('第一性原理')
    expect(prompt).toContain('中文')
    expect(buildAutoChatSystemPrompt({}).add_child_nodes).toBeUndefined()
  })

  it('uses no-tool prompt for Nano while keeping injected context and forbidding false edit claims', () => {
    const prompt = buildAutoChatSystemPrompt({
      toolsAvailable: false,
      language: 'en-US',
      selectedText: 'Selected Topic',
      knowledgeBase: 'Some KB',
      thinkingModelLabel: 'SCAMPER',
    })
    expect(prompt).toBeDefined()
    expect(prompt).not.toContain('get_selected_node')
    expect(prompt).not.toContain('add_child_nodes')
    expect(prompt).toContain('Gemini Nano')
    expect(prompt).toContain('不要声称已经添加')
    expect(prompt).toContain('OpenAI')
    expect(prompt).toContain('Selected Topic')
    expect(prompt).toContain('Some KB')
    expect(prompt).toContain('SCAMPER')
    expect(prompt).toContain('English')
  })

  it('builds localized labels and switches composerHint by toolsAvailable', () => {
    const zhLabels = buildSimpleChatLabels((k) => zhCN[k] ?? k, true)
    expect(zhLabels.placeholder).toBe('输入消息…')
    expect(zhLabels.composerHint).toContain('Enter 发送')
    expect(zhLabels.stopping).toBe('停止中…')

    const zhNano = buildSimpleChatLabels((k) => zhCN[k] ?? k, false)
    expect(zhNano.composerHint).toContain('Gemini Nano')
    expect(zhNano.composerHint).not.toContain('Shift+Enter')

    const enLabels = buildSimpleChatLabels((k) => enUS[k] ?? k, false)
    expect(enLabels.placeholder).toBe('Type a message…')
    expect(enLabels.send).toBe('Send')
    expect(enLabels.stopping).toBe('Stopping…')
    expect(enLabels.composerHint).toContain('OpenAI-compatible')

    expect(Object.keys(zhCN).sort()).toEqual(Object.keys(enUS).sort())
  })
})

describe('real SimpleChat ToolRegistry / engine tool status contract', () => {
  let prevMatchMedia

  beforeEach(() => {
    prevMatchMedia = window.matchMedia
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
    localStorage.clear()
  })

  afterEach(() => {
    window.matchMedia = prevMatchMedia
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  function sseResponse(chunks) {
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          const text = chunk === '[DONE]' ? 'data: [DONE]\n\n' : `data: ${JSON.stringify(chunk)}\n\n`
          controller.enqueue(encoder.encode(text))
        }
        controller.close()
      },
    })
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
  }

  function toolCallChunk(id, name, args) {
    return {
      choices: [{
        delta: { tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: args } }] },
        finish_reason: null,
      }],
    }
  }

  it('records status error and renders data-status="error" tool card when handler throws, done on valid insert', async () => {
    const { mm } = createFakeMind({ text: '真实父节点', uid: 'real-parent' })
    const tools = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => mm._activeList })

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(sseResponse([
        toolCallChunk('call_err', 'add_child_nodes', JSON.stringify({ children: [{ text: '   ' }] })),
        { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
        '[DONE]',
      ]))
      .mockResolvedValueOnce(sseResponse([
        { choices: [{ delta: { content: '第一个参数无效，已提示用户' }, finish_reason: null }] },
        { choices: [{ delta: {}, finish_reason: 'stop' }] },
        '[DONE]',
      ]))
      .mockResolvedValueOnce(sseResponse([
        toolCallChunk('call_ok', 'add_child_nodes', JSON.stringify({ children: [{ text: '有效子节点' }] })),
        { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
        '[DONE]',
      ]))
      .mockResolvedValueOnce(sseResponse([
        { choices: [{ delta: { content: '已添加子节点' }, finish_reason: null }] },
        { choices: [{ delta: {}, finish_reason: 'stop' }] },
        '[DONE]',
      ]))
    vi.stubGlobal('fetch', fetchMock)

    const storageKey = `tool-status-${Date.now()}`
    localStorage.setItem(`${storageKey}:settings`, JSON.stringify({
      apiBaseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-test-key',
      model: 'test-model',
      provider: 'openai',
      rememberKey: true,
    }))

    const el = document.createElement('simple-chat')
    el.setAttribute('storage-key', storageKey)
    el.setAttribute('open', '')
    document.body.appendChild(el)
    el.setTools(tools)

    const r1 = await el.sendMessage('测试失败工具')
    expect(r1.ok).toBe(true)
    const r2 = await el.sendMessage('测试成功工具')
    expect(r2.ok).toBe(true)

    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.sc-tool-card').length).toBe(2)
    })
    const cards = el.shadowRoot.querySelectorAll('.sc-tool-card')
    expect(cards[0].getAttribute('data-status')).toBe('error')
    expect(cards[1].getAttribute('data-status')).toBe('done')

    const threadId = el.getCurrentThreadId()
    const stored = await el.engine.store.getMessages(threadId)
    const toolMsgs = stored.filter((m) => m.role === 'tool')
    expect(toolMsgs).toHaveLength(2)
    expect(toolMsgs[0].status).toBe('error')
    expect(toolMsgs[1].status).toBe('done')
    expect(mm._activeList[0].getData().text).toBe('真实父节点')
  }, 20000)
})

describe('extra branch coverage for tools and labels', () => {
  it('covers fallback uid/childCount shapes, non-string note, and label defaults', async () => {
    const plainNode = { nodeData: { data: { uid: 42 }, children: [1] }, data: { text: 123 } }
    const get1 = createMindChatTools({ getMindMap: () => ({}), getActiveNodes: () => [plainNode] })[0]
    await expect(get1.handler()).resolves.toEqual({
      text: '123', note: '', nextSystemPrompt: '', uid: '42', childCount: 1,
    })

    const noUidNode = {
      data: { uid: 7, text: 'd', note: 99, nextSystemPrompt: 8 },
      getData() { return { data: this.data, children: ['c1', 'c2'] } },
      getPureData() { return { data: this.data } },
    }
    // childCount fallback: nodeData absent, node.children absent -> getData().children
    delete noUidNode.children
    noUidNode.getPureData = undefined
    const get2 = createMindChatTools({ getMindMap: () => ({}), getActiveNodes: () => [noUidNode] })[0]
    await expect(get2.handler()).resolves.toMatchObject({ text: 'd', uid: '7', childCount: 2 })

    const { mm, parent } = createFakeMind({ text: 'p', uid: 'px' })
    const add = createMindChatTools({ getMindMap: () => mm, getActiveNodes: () => [parent] })[1]
    await add.handler({
      children: [{ text: 'ok', note: 123, nextSystemPrompt: 456 }],
      expectedTargetUid: '   ',
    })
    expect(parent.nodeData.children[0].data).toMatchObject({ text: 'ok' })
    expect(parent.nodeData.children[0].data.note).toBeUndefined()
    expect(parent.nodeData.children[0].data.nextSystemPrompt).toBeUndefined()

    const bareGet = createMindChatTools({ getMindMap: () => ({}), getActiveNodes: () => [{ uid: 99 }] })[0]
    expect((await bareGet.handler()).uid).toBe('99')
    const objUidGet = createMindChatTools({ getMindMap: () => ({}), getActiveNodes: () => [{ uid: {} }] })[0]
    expect((await objUidGet.handler()).uid).toBeNull()

    const defLabels = buildSimpleChatLabels(null)
    expect(defLabels.placeholder).toBe('simpleChatPlaceholder')
  })
})
