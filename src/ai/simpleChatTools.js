/**
 * Minimal SimpleChat host tools for SimpleMind.
 * Permissions: read selection + write children under selection only.
 * Success handlers resolve a plain result object; failures throw Error so
 * SimpleChat ToolRegistry records `status: 'error'` tool cards.
 */

const MAX_ADD_CHILDREN = 20

function getUidOf(node) {
  if (!node || typeof node !== 'object') return null
  if (typeof node.getData === 'function') {
    const d = node.getData()
    if (d && d.uid != null) return String(d.uid)
    if (d?.data && d.data.uid != null) return String(d.data.uid)
  }
  if (node.nodeData?.data?.uid != null) return String(node.nodeData.data.uid)
  if (node.data && typeof node.data === 'object' && node.data.uid != null) return String(node.data.uid)
  if (node.uid != null && typeof node.uid !== 'object') return String(node.uid)
  return null
}

function readNodeFields(node) {
  const uid = getUidOf(node)
  let raw = null
  if (node && typeof node === 'object') {
    raw = typeof node.getData === 'function' ? node.getData() : node
  }
  let data = raw && typeof raw === 'object' ? raw : {}
  if (
    data.data
    && typeof data.data === 'object'
    && data.text === undefined
    && data.note === undefined
    && data.uid === undefined
  ) {
    data = data.data
  }
  const childCount = getChildCount(node)
  return {
    text: data.text != null ? String(data.text) : '',
    note: data.note != null ? String(data.note) : '',
    nextSystemPrompt: data.nextSystemPrompt != null ? String(data.nextSystemPrompt) : '',
    uid,
    childCount,
  }
}

function getChildCount(node) {
  if (!node || typeof node !== 'object') return 0
  // Prefer synchronous data-model arrays: simple-mind-map render() rebuilds child instances asynchronously.
  if (Array.isArray(node.nodeData?.children)) return node.nodeData.children.length
  if (Array.isArray(node.children)) return node.children.length
  if (typeof node.getPureData === 'function') {
    const pure = node.getPureData()
    if (Array.isArray(pure?.children)) return pure.children.length
  }
  if (typeof node.getData === 'function') {
    const d = node.getData()
    if (Array.isArray(d?.children)) return d.children.length
  }
  return 0
}

function findNodeInTree(root, predicate) {
  if (!root || typeof root !== 'object') return null
  const stack = [root]
  const seen = new Set()
  while (stack.length) {
    const cur = stack.pop()
    if (!cur || typeof cur !== 'object' || seen.has(cur)) continue
    seen.add(cur)
    if (predicate(cur)) return cur
    if (Array.isArray(cur.children)) {
      for (let i = cur.children.length - 1; i >= 0; i -= 1) stack.push(cur.children[i])
    }
  }
}

function resolveFreshTarget(mm, target, targetUid) {
  const root = mm?.renderer?.root
  if (!root) return target || null
  return findNodeInTree(
    root,
    (n) => n === target || (targetUid != null && getUidOf(n) === targetUid),
  )
}

/**
 * @param {{ getMindMap: () => any, getActiveNodes: () => any[] }} deps
 * @returns {Array<{ name: string, description?: string, parameters?: object, handler: Function }>}
 */
export function createMindChatTools({ getMindMap, getActiveNodes }) {
  return [
    {
      name: 'get_selected_node',
      description:
        'Read the currently active/selected mind-map node (text, note, nextSystemPrompt, uid, childCount). Call this before editing to obtain expectedTargetUid.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      handler: async () => {
        const nodes = getActiveNodes?.() || []
        const node = Array.isArray(nodes) ? nodes[0] : null
        if (!node || typeof node !== 'object') {
          throw new Error('未选中节点：请先在脑图中点击选中一个节点 / No node selected. Please select a node first.')
        }
        return readNodeFields(node)
      },
    },
    {
      name: 'add_child_nodes',
      description:
        'Add 1-20 child nodes under the currently active selected mind-map node. Only writes under the active selection; restores selection to the parent afterwards. Pass expectedTargetUid from get_selected_node to abort safely if the user changed selection.',
      parameters: {
        type: 'object',
        properties: {
          children: {
            type: 'array',
            description: 'Child nodes to insert under the current selection (1-20 items)',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string', description: 'Non-empty short node title' },
                note: { type: 'string', description: 'Optional longer description' },
                nextSystemPrompt: {
                  type: 'string',
                  description: 'Optional hint for further expansion',
                },
              },
              required: ['text'],
              additionalProperties: false,
            },
            minItems: 1,
            maxItems: MAX_ADD_CHILDREN,
          },
          expectedTargetUid: {
            type: 'string',
            description: 'Optional uid returned by get_selected_node; fail without writing if selection changed',
          },
        },
        required: ['children'],
        additionalProperties: false,
      },
      handler: async (args = {}) => {
        const mm = getMindMap?.()
        if (!mm || typeof mm.execCommand !== 'function') {
          throw new Error('脑图尚未就绪（Mind map is not ready）')
        }
        const nodes = getActiveNodes?.() || []
        const target = Array.isArray(nodes) ? nodes[0] : null
        if (!target || typeof target !== 'object') {
          throw new Error('未选中节点：请先选中一个父节点后再添加子节点 / No node selected')
        }
        if (target.isGeneralization) {
          throw new Error('概要节点不支持作为插入目标，请选择普通主题节点')
        }
        if (target.mindMap && target.mindMap !== mm) {
          throw new Error('目标节点不属于当前脑图实例（Target node belongs to another mind map）')
        }

        const targetUid = getUidOf(target)
        if (mm.renderer?.root) {
          const inTree = resolveFreshTarget(mm, target, targetUid)
          if (!inTree) {
            throw new Error('目标节点不属于当前脑图树（可能已删除或脱离画布）')
          }
        }

        if (args.expectedTargetUid != null && String(args.expectedTargetUid).trim() !== '') {
          const expected = String(args.expectedTargetUid).trim()
          if (String(targetUid ?? '') !== expected) {
            throw new Error(
              `当前选中节点已变化（期望 ${expected}，实际 ${targetUid ?? '无'}），请重新调用 get_selected_node 读取后再添加`,
            )
          }
        }

        const list = args.children
        if (!Array.isArray(list) || list.length < 1) {
          throw new Error('children 必须为非空数组（每次 1–20 个子节点）')
        }
        if (list.length > MAX_ADD_CHILDREN) {
          throw new Error(`单次最多插入 ${MAX_ADD_CHILDREN} 个子节点（收到 ${list.length} 个）`)
        }

        const ideas = list.map((item, index) => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) {
            throw new Error(`第 ${index + 1} 个子节点必须是包含 text 的对象`)
          }
          const text = String(item.text ?? '').trim()
          if (!text) {
            throw new Error(`第 ${index + 1} 个子节点的 text 不能为空或纯空白（未执行插入）`)
          }
          const data = { text }
          if (typeof item.note === 'string' && item.note.trim()) data.note = item.note.trim()
          if (typeof item.nextSystemPrompt === 'string' && item.nextSystemPrompt.trim()) {
            data.nextSystemPrompt = item.nextSystemPrompt.trim()
          }
          return { data, children: [] }
        })

        const beforeCount = getChildCount(target)
        const hasOpt = mm.opt && typeof mm.opt === 'object'
        const prevBehavior = hasOpt ? mm.opt.createNewNodeBehavior : undefined
        try {
          if (hasOpt) mm.opt.createNewNodeBehavior = 'notActive'
          mm.execCommand('INSERT_MULTI_CHILD_NODE', [target], ideas)
        } finally {
          if (hasOpt) mm.opt.createNewNodeBehavior = prevBehavior
        }

        const freshTarget = resolveFreshTarget(mm, target, targetUid)
        const afterCount = freshTarget ? getChildCount(freshTarget) : beforeCount
        const added = afterCount - beforeCount
        if (!freshTarget || added <= 0) {
          throw new Error('未成功插入子节点：底层脑图未产生新增子节点')
        }

        const activeList = Array.isArray(mm.renderer?.activeNodeList)
          ? mm.renderer.activeNodeList
          : (Array.isArray(mm._activeList) ? mm._activeList : [])
        const parentUidResolved = getUidOf(freshTarget) ?? targetUid
        const alreadySelected = activeList.length === 1
          && getUidOf(activeList[0]) === parentUidResolved

        if (!alreadySelected) {
          mm.execCommand('CLEAR_ACTIVE_NODE')
          if (typeof freshTarget.active === 'function') {
            freshTarget.active()
          } else {
            mm.execCommand('SET_NODE_ACTIVE', freshTarget, true)
          }
        }

        return {
          added,
          texts: ideas.map((n) => n.data.text),
          parentUid: getUidOf(freshTarget) ?? targetUid,
          parentText: readNodeFields(freshTarget).text,
        }
      },
    },
  ]
}

export const DEFAULT_CHAT_SYSTEM_PROMPT = `你是 SimpleMind 脑图助手。用户在右侧聊天；你可以通过工具读取选中节点并在其下添加子节点。
规则：
- 需要了解当前节点时先调用 get_selected_node
- 添加子节点只用 add_child_nodes（仅写入选中节点的子节点）；建议携带 get_selected_node 返回的 uid 作为可选 expectedTargetUid 参数，避免用户中途改选导致误写
- 工具失败时请阅读错误原因并向用户说明或重试，不要把失败说成成功
- 回复简洁；需要改图时优先用工具而不是只给文字列表
- 不要删除、移动或重命名已有节点（当前未开放这些工具）`

export const NO_TOOL_CHAT_SYSTEM_PROMPT = `你是 SimpleMind 脑图助手。当前 SimpleChat 使用 Chrome 内置端侧 AI（Gemini Nano）通道，该通道不支持调用脑图读取/修改工具。
规则：
- 不要声称已经添加、插入、修改或删除了任何脑图节点，也不要编造工具执行结果
- 直接基于下方注入的当前选中节点、思考模型与知识库上下文给出文字拆解/建议
- 如用户希望自动把建议写入脑图，请提示其在 Chat 右上角 ⚙ 设置中切换为 OpenAI 兼容 Provider 后重试`

/**
 * Localized labels for the embedded SimpleChat sidebar.
 * @param {(key: string) => string} t
 * @param {boolean} toolsAvailable
 */
export function buildSimpleChatLabels(t, toolsAvailable = true) {
  const translate = typeof t === 'function' ? t : (k) => k
  return {
    title: translate('simpleChat'),
    newChat: translate('simpleChatNewChat'),
    threads: translate('simpleChatThreads'),
    settings: translate('simpleChatSettings'),
    close: translate('simpleChatClose'),
    placeholder: translate('simpleChatPlaceholder'),
    composerHint: toolsAvailable ? translate('simpleChatComposerHint') : translate('simpleChatNanoToolHint'),
    send: translate('simpleChatSend'),
    stop: translate('simpleChatStop'),
    stopping: translate('simpleChatStopping'),
    emptyTitle: translate('simpleChatEmptyTitle'),
    emptySubtitle: translate('simpleChatEmptySubtitle'),
  }
}

/**
 * Build SimpleChat system prompt from SimpleMind context (auto-injected).
 * @param {{
 *   knowledgeBase?: string,
 *   language?: string,
 *   thinkingModelLabel?: string,
 *   thinkingModelDescription?: string,
 *   selectedText?: string,
 *   selectedHint?: string,
 *   toolsAvailable?: boolean,
 * }} ctx
 */
export function buildAutoChatSystemPrompt(ctx = {}) {
  const toolsAvailable = ctx.toolsAvailable !== false
  const parts = [toolsAvailable ? DEFAULT_CHAT_SYSTEM_PROMPT : NO_TOOL_CHAT_SYSTEM_PROMPT]
  const lang = ctx.language || 'zh-CN'
  parts.push(`## Output language\nPrefer responding in ${lang === 'en-US' ? 'English' : '中文'}.`)

  if (ctx.thinkingModelLabel && ctx.thinkingModelLabel !== '任意') {
    let block = `## Thinking model\nUse "${ctx.thinkingModelLabel}"`
    if (ctx.thinkingModelDescription) block += `: ${ctx.thinkingModelDescription}`
    parts.push(block)
  }

  const kb = String(ctx.knowledgeBase || '').trim()
  if (kb) {
    parts.push(`## Knowledge base (from SimpleMind settings)\n<context>\n${kb.slice(0, 6000)}\n</context>`)
  }

  const sel = String(ctx.selectedText || '').trim()
  if (sel) {
    let selBlock = `## Current selected node\n- text: ${sel}`
    const hint = String(ctx.selectedHint || '').trim()
    if (hint) selBlock += `\n- nextSystemPrompt: ${hint}`
    parts.push(selBlock)
  }

  return parts.join('\n\n')
}
