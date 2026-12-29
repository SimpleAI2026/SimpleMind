<template>
  <a-config-provider :theme="antThemeConfig">
    <div
      class="app-shell"
      :class="{ 'ai-panel-open': aiPanelOpen }"
      :style="{ '--color-primary': settings.themeRootFillColor || '#00c0b8' }"
    >
    <div class="toolbar">
        <div class="toolbar-inner">
            <div class="toolbar-group">
                <a-button size="small" :icon="h(HomeOutlined)" @click="goHome" :title="t('backHome')"></a-button>
            </div>
            <div class="toolbar-group zoom-control mobile-hide">
                <a-button class="mobile-hide" size="small" shape="circle" :icon="h(MinusOutlined)" @click="zoomOut" />
                <span class="zoom-percent mobile-hide">{{ Math.round(zoom * 100) }}%</span>
                <a-button class="mobile-hide" size="small" shape="circle" :icon="h(PlusOutlined)" @click="zoomIn" />
            </div>

            <div class="toolbar-group">
                <a-button size="small" :icon="h(LeftOutlined)" @click="back" :title="t('back')"></a-button>
                <a-button size="small" :icon="h(RightOutlined)" @click="forward" :title="t('forward')"></a-button>
            </div>
            <div class="toolbar-group">
                <a-button size="small" :icon="h(FileAddOutlined)" @click="newMap" :title="t('new')"></a-button>
                <a-button size="small" :icon="h(PlusOutlined)" @click="addChildNode" :title="t('addChildNode')"></a-button>
                <a-button size="small" :icon="h(DeleteOutlined)" @click="removeCurrentNode" :title="t('removeCurrentNode')"></a-button>
            </div>
            <div class="toolbar-group">
                <a-button size="small" :icon="h(CloudDownloadOutlined)" @click="openExportPanel" :title="t('export')+t('import')"></a-button>
            </div>
            <div class="toolbar-group">
                <a-button
                    size="small"
                    :icon="h(SisternodeOutlined)"
                    @click="toggleMindMapMode"
                    :title="t('toggleMode')"
                    :type="isDetailMode ? 'primary' : 'default'"
                ></a-button>
                <a-button size="small" :icon="h(AppstoreOutlined)" @click="showCardModal" :title="t('cardView')"></a-button>
            </div>
            <div class="toolbar-group">
                <a-button size="small" :icon="h(SettingOutlined)" @click="toggleSettings" :title="t('settings')"></a-button>
            </div>
            <div class="toolbar-group">
                <a-button
                    class="toolbar-ai-btn"
                    size="small"
                    :icon="h(BulbOutlined)"
                    type="primary"
                    @click="aiGenerate"
                    :title="t('aiGenerate')"
                    :disabled="isGenerating"
                    :loading="isGenerating"
                >
                    <span class="mobile-hide-text">{{ isGenerating ? t('generating') : t('aiGenerate') }}</span>
                </a-button>
            </div>
        </div>
    </div>
    
    <div id="mindMapContainer" :class="{ 'with-ai-panel': aiPanelOpen }"></div>

    <button
        v-if="!aiPanelOpen"
        type="button"
        class="ai-panel-edge-toggle"
        :title="t('aiPanel')"
        @click="openAiPanel"
    >
        <span class="ai-panel-edge-dot" :class="'status-' + aiStatus"></span>
        {{ t('aiPanel') }}
    </button>

    <aside
        v-if="aiPanelMounted"
        v-show="aiPanelOpen"
        class="ai-side-panel ai-side-panel--chat"
        aria-label="SimpleChat"
        :style="{ '--ai-panel-width': aiPanelWidthPx }"
    >
        <div class="ai-side-panel-chat">
            <SimpleChatSidebar
                ref="chatSidebarRef"
                :open="aiPanelOpen"
                layout="panel"
                position="right"
                :config="simpleChatConfig"
                :tools="mindChatTools"
                :storage-key="chatStorageKey"
                :settings-storage-key="CHAT_SETTINGS_STORAGE_KEY"
                :labels="simpleChatLabels"
                :features="simpleChatFeatures"
                :theme-style="simpleChatThemeStyle"
                :theme-css="simpleChatThemeCss"
                @close="onAiPanelClose"
                @update:open="onAiPanelOpenUpdate"
                @resize="onChatPanelResize"
                @settings="onSimpleChatSettings"
            />
        </div>
    </aside>

    <div
        v-if="show"
        ref="contextMenuRef"
        class="context-menu"
        :style="{ left: `${left}px`, top: `${top}px` }"
    >
        <div class="menu-item" @click="addChildNode">{{ t('addChildNode') }}</div>
        <div class="menu-item" @click="removeCurrentNode">{{ t('removeCurrentNode') }}</div>
        <div class="menu-item" @click="removeNode">{{ t('removeNodeWithChildren') }}</div>
        <div class="menu-item" @click="copyNode">{{ t('copyNode') }}</div>
        <div class="menu-item" @click="cutNode">{{ t('cutNode') }}</div>
        <div
            class="menu-item"
            :class="{ disabled: !clipboardData }"
            @click="clipboardData ? pasteNode() : null"
        >
            {{ t('pasteNode') }}
        </div>
        <div class="menu-item" @click="markNode(true)">{{ t('markNode') }}</div>
        <div class="menu-item" @click="markNode(false)">{{ t('unmarkNode') }}</div>
    </div>

    <a-modal
        v-model:open="settingsOpen"
        width="min(800px, calc(100vw - 32px))"
        wrap-class-name="settings-modal-wrap"
        :title="null"
        :footer="null"
        @cancel="saveSettings"
    >
        <a-tabs class="settings-tabs" v-model:activeKey="activeKey" centered type="line">
            <a-tab-pane :key="'settings'" :tab="t('settings')">
                <div class="settings-section">
                    <label class="field-row">
                        <span class="field-label">{{ t('language') }}：</span>
                        <a-select
                            class="field-control-narrow"
                            v-model:value="settings.language"
                            :options="languageOptions"
                        />
                    </label>

                    <label class="field-row">
                        <span class="field-label">{{ t('childCountRange') }}：</span>
                        <a-input-number class="field-control-narrow" name="depth" v-model:value="settings.depth" :min="1" :max="4" :step="1" />
                    </label>

                </div>

                <div class="settings-section">
                    <div class="field-row">
                        <span class="field-label">{{ t('theme') }}：</span>
                        <a-select class="field-control" v-model:value="settings.theme">
                            <a-select-option
                                v-for="item in themeList"
                                :key="item.value"
                                :value="item.value"
                                :style="{
                                    backgroundColor: item.theme?.backgroundColor || DEFAULT_CANVAS_BACKGROUND,
                                    color: getThemeOptionColor(item)
                                }"
                            >
                                {{ item.name }}
                            </a-select-option>
                        </a-select>
                    </div>

                    <div class="field-row">
                        <span class="field-label">{{ t('fontFamily') }}：</span>
                        <a-select class="field-control" v-model:value="settings.fontFamily">
                            <a-select-option v-for="font in fontFamilyOptions" :key="font.value" :value="font.value">
                                {{ font.label }}
                            </a-select-option>
                        </a-select>
                    </div>

                    <div class="field-row">
                        <span class="field-label">{{ t('lineStyle') }}：</span>
                        <a-select class="field-control" v-model:value="settings.lineStyle">
                            <a-select-option value="curve">{{ t('curve') }}</a-select-option>
                            <a-select-option value="straight">{{ t('straight') }}</a-select-option>
                            <a-select-option value="direct">{{ t('direct') }}</a-select-option>
                        </a-select>
                    </div>

                    <div class="field-row field-row-top">
                        <span class="field-label">{{ t('layout') }}：</span>
                        <div class="chart-list field-control">
                            <a-button
                                v-for="l in layouts"
                                :key="l.key"
                                class="layout-btn"
                                size="small"
                                :type="settings?.layout === l.key ? 'primary' : 'default'"
                                @click="applyLayout(l.key)"
                            >
                                <span class="layout-btn-icon" v-html="l.icon"></span>
                                {{ l.name }}
                            </a-button>
                        </div>
                    </div>
                </div>

                <div class="settings-section">
                    <div class="field-row field-row-top">
                        <span class="field-label">{{ t('simpleChat') }}：</span>
                        <div class="field-control builtin-ai-panel">
                            <p class="builtin-ai-hint">{{ t('simpleChatHint') }}</p>
                            <p class="builtin-ai-hint">{{ t('simpleChatCloudHint') }}</p>
                            <p class="builtin-ai-hint">{{ t('builtinAIInChatHint') }}</p>
                            <p class="builtin-ai-hint" style="margin-top: 6px;">{{ t('simpleChatAutoPromptHint') }}</p>
                        </div>
                    </div>
                </div>
            </a-tab-pane>

            <a-tab-pane :key="'prompt'" :tab="t('systemPrompt')">
                <label class="field">
                    <span>{{ t('systemPrompt') }}：{{ t('systemPromptUsage') }}</span>
                    <a-textarea
                        v-model:value="settings.systemPrompt"
                        :placeholder="t('systemPromptPlaceholder')"
                        :auto-size="{ minRows: 8, maxRows: 20 }"
                    />
                    <div class="prompt-actions">
                        <a-upload
                            :show-upload-list="false"
                            :before-upload="handleParsePromptUpload"
                            accept=".md,.txt,.csv,.pdf"
                            :max-count="1"
                        >
                            <a-button size="small" type="primary">{{ t('uploadHint') }}</a-button>
                        </a-upload>
                        <a-button
                            size="small"
                            :loading="isExpanding"
                            @click="expandSystemPrompt"
                        >
                            {{ t('aiExpand') }}
                        </a-button>
                    </div>
                </label>
            </a-tab-pane>

            <a-tab-pane :key="'export'" :tab="t('export')">
                <div class="field">
                    <span>{{ t('selectExportFormat') }}</span>
                </div>
                <div class="chart-list">
                    <a-button size="small" @click="exportMap('smm')">.smm</a-button>
                    <a-button size="small" @click="exportMap('json')">.json</a-button>
                    <a-button size="small" @click="exportMap('svg')">.svg</a-button>
                    <a-button size="small" @click="exportMap('png')">.png</a-button>
                    <a-button size="small" @click="exportMap('pdf')">.pdf</a-button>
                    <a-button size="small" @click="exportMap('md')">.md</a-button>
                    <a-button size="small" @click="exportMap('xmind')">.xmind</a-button>
                    <a-button size="small" @click="exportMap('txt')">.txt</a-button>
                    <a-button size="small" type="primary" @click="exportMap('cardhtml')">card.html</a-button>
                </div>
            </a-tab-pane>

            <a-tab-pane :key="'import'" :tab="t('import')">
                <div class="field">
                    <span>{{ t('importSupportedFormats') }}</span>
                    <a-upload
                        :accept="'.smm,.json,.xmind,.xlsx,.md'"
                        :before-upload="handleBeforeUpload"
                        :show-upload-list="false"
                    >
                        <a-button type="primary">{{ t('chooseFile') }}</a-button>
                    </a-upload>
                </div>
            </a-tab-pane>

            <a-tab-pane :key="'moreSettings'" :tab="t('moreSettings')">
                <div class="field-row">
                    <span class="field-label">{{ t('backgroundColor') }}：</span>
                    <div class="field-control-group">
                        <input type="color" class="color-input" v-model="settings.backgroundColor" />
                        <a-button size="small" :icon="h(UndoOutlined)" @click="settings.backgroundColor = DEFAULT_CANVAS_BACKGROUND" :title="t('reset')"></a-button>
                    </div>
                </div>
                <div class="field-row">
                    <span class="field-label">{{ t('lineColor') }}：</span>
                    <div class="field-control-group">
                        <input type="color" class="color-input" v-model="settings.lineColor" />
                        <a-button size="small" :icon="h(UndoOutlined)" @click="settings.lineColor = DEFAULT_LINE_COLOR" :title="t('reset')"></a-button>
                    </div>
                </div>
                <div class="field-row">
                    <span class="field-label">{{ t('lineWidth') }}：</span>
                    <div class="field-control-group">
                        <a-input-number v-model:value="settings.lineWidth" :min="1" :max="10" class="field-control-narrow" />
                        <a-button size="small" :icon="h(UndoOutlined)" @click="settings.lineWidth = 2" :title="t('reset')"></a-button>
                    </div>
                </div>
                <div class="field-row">
                    <span class="field-label">{{ t('githubFollow') }}</span>
                    <a href="https://github.com/linkxzhou/SimpleMind" target="_blank" rel="noopener noreferrer">SimpleMind</a>
                </div>
            </a-tab-pane>
        </a-tabs>
    </a-modal>

    <a-modal
        v-model:open="cardModalOpen"
        :title="t('cardView')"
        width="min(1000px, calc(100vw - 32px))"
        wrap-class-name="card-modal-wrap"
        :footer="null"
        :body-style="{ padding: '0px' }"
    >
        <div v-if="isCardLoading" class="card-loading">
            <LoadingOutlined spin style="font-size: 24px;" />
            <p class="card-loading-text">{{ t('loading') }}</p>
        </div>
        <iframe
            v-else-if="cardHtmlUrl"
            class="card-view-frame"
            :src="cardHtmlUrl"
            title="card-view"
        ></iframe>
    </a-modal>

    <a-modal
        v-model:open="aiPromptOpen"
        :title="t('aiPromptTitle')"
        width="min(720px, calc(100vw - 32px))"
        wrap-class-name="ai-prompt-modal-wrap"
        :mask-closable="!isGenerating"
        :closable="!isGenerating"
        :keyboard="!isGenerating"
        @cancel="closeAiPromptModal"
    >
        <p class="ai-prompt-hint">{{ t('aiPromptHint') }}</p>
        <a-textarea
            class="ai-prompt-textarea"
            v-model:value="aiPromptText"
            :placeholder="t('aiPromptPlaceholder')"
            :disabled="isGenerating"
            :auto-size="{ minRows: 8, maxRows: 16 }"
        />
        <template #footer>
            <a-button :disabled="isGenerating" @click="closeAiPromptModal">{{ t('cancel') }}</a-button>
            <a-button
                type="primary"
                :loading="isGenerating"
                @click="confirmAiGenerate"
            >
                {{ isGenerating ? t('generating') : t('aiPromptConfirm') }}
            </a-button>
        </template>
    </a-modal>
    </div>
  </a-config-provider>
</template>

<script setup>
import {
    Button as AButton,
    Input as AInput,
    InputNumber as AInputNumber,
    Textarea as ATextarea,
    Select as ASelect,
    SelectOption as ASelectOption,
    Modal as AModal,
    Tabs as ATabs,
    TabPane as ATabPane,
    Upload as AUpload,
    ConfigProvider as AConfigProvider,
    Progress as AProgress,
    Checkbox as ACheckbox,
} from 'ant-design-vue'
const AInputPassword = AInput.Password
import {
    MinusOutlined,
    PlusOutlined,
    LeftOutlined,
    RightOutlined,
    SettingOutlined,
    BulbOutlined,
    FileAddOutlined,
    DeleteOutlined,
    CloudDownloadOutlined,
    SisternodeOutlined,
    HomeOutlined,
    UndoOutlined,
    AppstoreOutlined,
    LoadingOutlined,
} from '@ant-design/icons-vue'
import { ref, shallowRef, onMounted, onUnmounted, h, watch, computed, nextTick, defineAsyncComponent } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import MindMap from "simple-mind-map"
import { showError, exportMindMap, importFileToMindMap, switchTextNoteMode, buildCardHtml, debugLog } from '../utils.js'
import { getThemeList, getThemeOptionColor } from '../themeList.js'
import { useDocumentAppearance } from '../composables/useDocumentAppearance.js'
import { NANO_MAX_COUNT } from '../ai/constants.js'
import { createMindChatTools, buildAutoChatSystemPrompt, buildSimpleChatLabels } from '../ai/simpleChatTools.js'
import { loadSettings as loadSettingsFromStorage, saveSettings as saveSettingsToStorage, loadMindMapData, saveMindMapData, scheduleMindMapSave, flushMindMapSave, consumePendingEditorAction } from '../storage.js'
import { layouts as layoutOptions, languageOptions, messages, fontFamilyOptions, iconList, loadExampleTemplate, thinkingModels } from '../const.js'
import { parseFileAsPrompt } from '../parser.js'

const DEFAULT_AI_PANEL_WIDTH = 400
const CHAT_SETTINGS_STORAGE_KEY = 'simplemind-simplechat'
const CHAT_SHARED_AI_SETTINGS_LS_KEY = `${CHAT_SETTINGS_STORAGE_KEY}:ai-settings`
const CHAT_SHARED_APPEARANCE_LS_KEY = `${CHAT_SETTINGS_STORAGE_KEY}:settings`
const CHAT_AI_SETTINGS_MIGRATED_KEY = 'simplemind-simplechat-ai-settings-migrated'
const LEGACY_DEFAULT_CHAT_BASE = 'https://api.siliconflow.cn/v1'
const LEGACY_DEFAULT_CHAT_MODEL = 'zai-org/GLM-5.3-Flash' 
let simpleChatRuntime = null
let simpleChatPromise = null

const ensureSimpleChatRuntime = () => {
    if (!simpleChatPromise) {
        simpleChatPromise = Promise.all([
            import('../components/SimpleChatSidebar.js'),
            import('../vendor/simplechat/index.js'),
        ]).then(([, vendor]) => {
            simpleChatRuntime = vendor
            return vendor
        }).catch((error) => {
            simpleChatPromise = null
            throw error
        })
    }
    return simpleChatPromise
}

const SimpleChatSidebar = defineAsyncComponent({
    loader: () => import('../components/SimpleChatSidebar.js').then((m) => m.SimpleChatSidebar || m.default),
    loadingComponent: {
        name: 'SimpleChatLoading',
        render: () => h('div', { class: 'ai-side-panel-loading', 'aria-busy': 'true' }),
    },
    delay: 0,
})

let libAiPromise = null
const loadLibAi = () => {
    if (!libAiPromise) {
        libAiPromise = import('../libai.js').catch((e) => {
            libAiPromise = null
            throw e
        })
    }
    return libAiPromise
}

const THEME_CONFIG_DEBOUNCE_MS = 120
const DEFAULT_CANVAS_BACKGROUND = '#f5f5f5'
const DEFAULT_LINE_COLOR = '#549688'

// -----------------------------------------------------------------------------
// 1. 状态定义 (State Definitions)
// -----------------------------------------------------------------------------

// 核心状态
const mindMapRef = ref(null)
const activeNodes = ref([])
const themeList = getThemeList()

const router = useRouter()
const route = useRoute()

const goHome = () => {
    try { flushMindMapSave() } catch {}
    try { saveSettingsToStorage(settings.value) } catch {}
    router.push({ name: 'home' })
}


// UI 状态
const settingsOpen = ref(false)
const activeKey = ref('settings')
const isDetailMode = ref(false)
const isGenerating = ref(false)
const zoom = ref(1)

const cardModalOpen = ref(false)
const cardHtmlUrl = ref('')
const isCardLoading = ref(false)
const aiPromptOpen = ref(false)
const aiPromptText = ref('')

// 右键菜单状态
const type = ref('')                 // 当前右键类型
const currentNode = shallowRef(null) // 当前右键节点
const left = ref(0)                  // 菜单X坐标
const top = ref(0)                   // 菜单Y坐标
const show = ref(false)              // 是否显示菜单
const contextMenuRef = ref(null)
const clipboardData = ref(null)      // 剪贴板数据

// 设置状态
const settings = ref({
    temperature: 0.6,
    systemPrompt: '',
    depth: 3,
    thinkingModel: 'default',
    language: 'zh-CN',
    layout: 'mindMap',
    backgroundColor: DEFAULT_CANVAS_BACKGROUND,
    lineColor: DEFAULT_LINE_COLOR,
    lineWidth: 2,
    lineStyle: 'curve',
    fontFamily: '微软雅黑, Microsoft YaHei',
    themeRootFillColor: '#00c0b8',
    theme: 'mint',
    promptLayers: 1,
    chatApiBaseUrl: 'https://api.siliconflow.cn/v1',
    chatApiKey: '',
    chatModel: 'zai-org/GLM-5.3-Flash',
    chatRememberKey: false,
})

// Built-in AI availability (Chrome Prompt API)
const aiStatus = ref('unknown')
const aiProgress = ref(0)
const aiChecking = ref(false)
const AI_PANEL_OPEN_KEY = 'simplemind-ai-panel-open'

/** Persist AI side panel open/closed. Missing/invalid preference → closed. */
const panelStorage = () => {
    try {
        return typeof window !== 'undefined' ? window.localStorage : null
    } catch {
        return null
    }
}

const loadAiPanelOpen = () => {
    try {
        const store = panelStorage()
        if (!store) return false
        const raw = store.getItem(AI_PANEL_OPEN_KEY)
        if (raw == null || raw === '') return false
        if (raw === '0' || raw === 'false') return false
        if (raw === '1' || raw === 'true') return true
        return false
    } catch {
        return false
    }
}

const persistAiPanelOpen = (open) => {
    try {
        panelStorage()?.setItem(AI_PANEL_OPEN_KEY, open ? '1' : '0')
    } catch {}
}

const aiPanelOpen = ref(loadAiPanelOpen())
const aiPanelMounted = ref(aiPanelOpen.value)
const aiPanelWidth = ref(DEFAULT_AI_PANEL_WIDTH)
const aiPanelWidthPx = computed(() => String(aiPanelWidth.value) + 'px')

let isUnmounted = false
let disposeEditor = null
let resizeFrame = null
let resizeObserver = null

const cancelMindMapResize = () => {
    if (resizeFrame != null) {
        cancelAnimationFrame(resizeFrame)
        resizeFrame = null
    }
}

const runMindMapResize = () => {
    if (isUnmounted) return
    const mm = mindMapRef.value
    const el = document.getElementById('mindMapContainer')
    if (!mm || typeof mm.resize !== 'function' || !el) return
    try {
        const rect = el.getBoundingClientRect()
        if (!(rect.width > 0 && rect.height > 0)) return
    } catch {
        return
    }
    try {
        mm.resize()
    } catch (e) {
        console.warn('脑图尺寸重算失败：', e)
    }
}

const scheduleMindMapResize = ({ immediate = false } = {}) => {
    if (isUnmounted) return
    if (resizeFrame != null) {
        cancelAnimationFrame(resizeFrame)
        resizeFrame = null
    }
    if (immediate) {
        nextTick(() => {
            if (isUnmounted || resizeFrame != null) return
            resizeFrame = requestAnimationFrame(() => {
                resizeFrame = null
                runMindMapResize()
            })
        })
    } else {
        resizeFrame = requestAnimationFrame(() => {
            resizeFrame = null
            runMindMapResize()
        })
    }
}

const onWindowResize = () => {
    scheduleMindMapResize()
}

const setAiPanelWidth = (width) => {
    const next = simpleChatRuntime
        ? simpleChatRuntime.clampSidebarWidth(Number(width) || DEFAULT_AI_PANEL_WIDTH)
        : DEFAULT_AI_PANEL_WIDTH
    aiPanelWidth.value = next
    try {
        document.documentElement.style.setProperty('--ai-panel-width', String(next) + 'px')
    } catch {}
}

const syncSimpleChatWidth = async () => {
    try {
        const vendor = await ensureSimpleChatRuntime()
        if (isUnmounted) return false
        setAiPanelWidth(vendor.loadSidebarWidth())
        return true
    } catch (e) {
        if (!isUnmounted) {
            setAiPanelWidth(DEFAULT_AI_PANEL_WIDTH)
            console.warn('SimpleChat 加载失败：', e)
        }
        return false
    }
}

const onAiPanelClose = () => {
    if (!aiPanelOpen.value) return
    aiPanelOpen.value = false
    persistAiPanelOpen(false)
    scheduleMindMapResize({ immediate: true })
}

const onAiPanelOpenUpdate = (v) => {
    if (!v) onAiPanelClose()
}

const onChatPanelResize = (payload) => {
    const w = payload?.width ?? payload?.detail?.width
    const phase = payload?.phase ?? payload?.detail?.phase
    setAiPanelWidth(w)
    scheduleMindMapResize({ immediate: phase === 'end' })
}


// SimpleChat (cloud, optional) — toolbar「AI生成」opens this panel
const mapChatId = ref('default')
const chatStorageKey = computed(() => `simplemind-chat-${mapChatId.value || 'default'}`)

const selectedNodeForChat = computed(() => {
    const nodes = activeNodes.value || []
    if (nodes.length) return nodes[0]
    const rendererList = mindMapRef.value?.renderer?.activeNodeList
    if (Array.isArray(rendererList) && rendererList.length) return rendererList[0]
    return null
})

const chatProvider = ref('chrome-ai')
const toolsAvailable = computed(() => chatProvider.value !== 'chrome-ai')

const autoChatSystemPrompt = computed(() => {
    const node = selectedNodeForChat.value
    const tm = thinkingModels.find((m) => m.value === settings.value.thinkingModel) || thinkingModels[0]
    return buildAutoChatSystemPrompt({
        knowledgeBase: settings.value.systemPrompt,
        language: settings.value.language,
        thinkingModelLabel: tm?.label,
        thinkingModelDescription: tm?.description,
        selectedText: getNodeText(node),
        selectedHint: getNodeSystemPrompt(node),
        toolsAvailable: toolsAvailable.value,
    })
})

const chatSidebarRef = ref(null)
const simpleChatLabels = computed(() => buildSimpleChatLabels(t, toolsAvailable.value))
const simpleChatFeatures = { githubLink: false }

const syncChatProviderFromElement = () => {
    const el = chatSidebarRef.value?.getElement?.()
    if (el && typeof el.provider === 'string' && el.provider) {
        chatProvider.value = el.provider
    }
}

const onSimpleChatSettings = (detail) => {
    if (detail?.provider) chatProvider.value = detail.provider
    else syncChatProviderFromElement()
}

/** Chat ⚙ owns apiBaseUrl/apiKey/model (localStorage). Host only injects auto systemPrompt + temperature. */
const simpleChatConfig = computed(() => ({
    systemPrompt: autoChatSystemPrompt.value,
    temperature: settings.value.temperature,
}))


/** Map SimpleMind theme tokens → SimpleChat --sc-* (host inline style overrides :host defaults). */
const simpleChatThemeStyle = computed(() => {
    const target = themeList.find((item) => item.value === settings.value.theme)
    const theme = target?.theme || {}
    const dark = !!target?.dark
    let primary = settings.value.themeRootFillColor || theme?.root?.fillColor || '#00c0b8'
    if (primary === '#fff' || primary === '#ffffff' || primary === 'rgb(255, 255, 255)') {
        primary = '#00c0b8'
    }
    const panelBg = dark ? '#0f172a' : '#ffffff'
    const fg = dark ? '#f5f5f5' : '#1f2937'
    const muted = dark ? 'rgba(255,255,255,0.65)' : '#737373'
    const mutedBg = dark ? 'rgba(255,255,255,0.08)' : (settings.value.backgroundColor || theme.backgroundColor || '#f5f5f5')
    const border = dark ? 'rgba(255,255,255,0.14)' : '#e5e5e5'
    return {
        '--sc-background': panelBg,
        '--sc-foreground': fg,
        '--sc-muted': muted,
        '--sc-muted-bg': mutedBg,
        '--sc-border': border,
        '--sc-primary': primary,
        '--sc-primary-fg': '#fafafa',
        '--sc-assistant-bg': panelBg,
        '--sc-assistant-border': border,
        '--sc-ring': primary,
    }
})

const simpleChatThemeCss = computed(() => {
    const s = simpleChatThemeStyle.value
    const lines = Object.entries(s).map(([k, v]) => `  ${k}: ${v};`)
    return [':host {', ...lines, '}'].join('\n')
})
const mindChatTools = createMindChatTools({
    getMindMap: () => mindMapRef.value,
    getActiveNodes: () => {
        const fromActive = activeNodes.value || []
        if (fromActive.length) return fromActive
        const rendererList = mindMapRef.value?.renderer?.activeNodeList
        return Array.isArray(rendererList) ? rendererList : []
    },
})
const refreshMapChatId = () => {
    try {
        const data = mindMapRef.value?.getData?.(false)
        const uid = data?.data?.uid
        mapChatId.value = uid ? String(uid) : 'default'
    } catch {
        mapChatId.value = 'default'
    }
}


const refreshAiAvailability = async () => {
    aiChecking.value = true
    try {
        const { checkBuiltinAvailability } = await import('../ai/generateText.js')
        const result = await checkBuiltinAvailability()
        aiStatus.value = result.status
        if (result.status === 'available') aiProgress.value = 1
        return result
    } catch (err) {
        aiStatus.value = 'unavailable'
        return { status: 'unavailable', reason: err?.message || String(err) }
    } finally {
        aiChecking.value = false
    }
}

const ensureAiReady = async () => {
    await refreshAiAvailability()
    if (aiStatus.value === 'available') return true
    if (aiStatus.value === 'downloadable' || aiStatus.value === 'downloading') {
        aiStatus.value = 'downloading'
        aiProgress.value = 0
        try {
            const { builtinPromptAI } = await import('../ai/generateText.js')
            await builtinPromptAI.ensureSession({
                onDownloadProgress: (loaded) => {
                    aiProgress.value = loaded
                    aiStatus.value = 'downloading'
                },
            })
            aiStatus.value = 'available'
            aiProgress.value = 1
            return true
        } catch (err) {
            aiStatus.value = 'unavailable'
            console.error(err)
            return false
        }
    }
    return false
}

// —— One-time migrate legacy settings into shared CHAT_SETTINGS_STORAGE_KEY AI namespace ——
const scorePersistedChatSettings = (obj) =>
    (obj.rememberKey && obj.apiKey ? 8 : 0) + (obj.apiKey ? 1 : 0) + (obj.apiBaseUrl ? 4 : 0) + (obj.model ? 2 : 0)

const isPlainSettingsObject = (value) =>
    !!value && typeof value === 'object' && !Array.isArray(value)

const nonEmptySettingString = (value) => String(value ?? '').trim()

const parsePersistedSettingsJson = (raw) => {
    if (!raw) return null
    try {
        const parsed = JSON.parse(raw)
        return isPlainSettingsObject(parsed) ? parsed : null
    } catch {
        return null
    }
}

const hasMeaningfulAiSeed = (obj) =>
    isPlainSettingsObject(obj) &&
    (['provider', 'apiBaseUrl', 'model', 'systemPrompt', 'apiKey'].some((key) => nonEmptySettingString(obj[key])) ||
        obj.rememberKey === true)

const toSharedAiSettingsPayload = (src) => {
    const rememberKey = src.rememberKey === true
    const payload = { rememberKey }
    for (const key of ['apiBaseUrl', 'model', 'systemPrompt']) {
        const value = nonEmptySettingString(src[key])
        if (value) payload[key] = value
    }
    if (src.provider === 'openai' || src.provider === 'chrome-ai') payload.provider = src.provider
    const apiKey = rememberKey ? nonEmptySettingString(src.apiKey) : ''
    if (apiKey) payload.apiKey = apiKey
    return payload
}

const pickSharedChatSettingsSource = (store) => {
    const shared = parsePersistedSettingsJson(store.getItem(CHAT_SHARED_APPEARANCE_LS_KEY))
    if (hasMeaningfulAiSeed(shared)) return shared

    const defaultScoped = parsePersistedSettingsJson(store.getItem('simplechat:settings'))
    if (hasMeaningfulAiSeed(defaultScoped)) return defaultScoped

    const candidates = []
    for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)
        if (typeof key === 'string' && key.startsWith('simplemind-chat-') && key.endsWith(':settings')) {
            const parsed = parsePersistedSettingsJson(store.getItem(key))
            if (hasMeaningfulAiSeed(parsed)) candidates.push(parsed)
        }
    }
    candidates.sort((a, b) => scorePersistedChatSettings(b) - scorePersistedChatSettings(a))
    if (candidates.length) return candidates[0]

    let legacy = settings.value
    try { legacy = loadSettingsFromStorage(settings.value) || settings.value } catch {}
    const base = nonEmptySettingString(legacy.chatApiBaseUrl).replace(/\/+$/, '')
    const model = nonEmptySettingString(legacy.chatModel)
    const apiKey = nonEmptySettingString(legacy.chatApiKey)
    const rememberKey = !!legacy.chatRememberKey
    const isDefaultOnly = base === LEGACY_DEFAULT_CHAT_BASE && model === LEGACY_DEFAULT_CHAT_MODEL && !apiKey
    if (!isDefaultOnly && (base || model || apiKey)) {
        return { apiBaseUrl: base, model, rememberKey, apiKey }
    }
    return null
}

const preserveMigratedAppearance = (store, picked) => {
    if (!isPlainSettingsObject(picked)) return
    const existing = parsePersistedSettingsJson(store.getItem(CHAT_SHARED_APPEARANCE_LS_KEY)) || {}
    const next = { ...existing }
    if (typeof picked.themeId === 'string' && picked.themeId.trim() && next.themeId === undefined) {
        next.themeId = picked.themeId.trim()
    }
    if (isPlainSettingsObject(picked.toolStyle) && next.toolStyle === undefined) {
        next.toolStyle = { ...picked.toolStyle }
    }
    if (next.themeId !== existing.themeId || next.toolStyle !== existing.toolStyle) {
        store.setItem(CHAT_SHARED_APPEARANCE_LS_KEY, JSON.stringify(next))
    }
}

const migrateSharedChatSettingsOnce = () => {
    try {
        const store = panelStorage()
        if (!store) return
        if (store.getItem(CHAT_SHARED_AI_SETTINGS_LS_KEY) !== null) {
            if (store.getItem(CHAT_AI_SETTINGS_MIGRATED_KEY) !== '1') {
                store.setItem(CHAT_AI_SETTINGS_MIGRATED_KEY, '1')
            }
            return
        }
        if (store.getItem(CHAT_AI_SETTINGS_MIGRATED_KEY) === '1') {
            store.setItem(CHAT_SHARED_AI_SETTINGS_LS_KEY, '{}')
            return
        }
        const picked = pickSharedChatSettingsSource(store)
        store.setItem(
            CHAT_SHARED_AI_SETTINGS_LS_KEY,
            JSON.stringify(picked ? toSharedAiSettingsPayload(picked) : {}),
        )
        store.setItem(CHAT_AI_SETTINGS_MIGRATED_KEY, '1')
        preserveMigratedAppearance(store, picked)
    } catch (e) {
        console.warn('migrateSharedChatSettingsOnce failed:', e)
    }
}

migrateSharedChatSettingsOnce()

let hostSlotCleared = false
watch(chatSidebarRef, (sidebar) => {
    if (!sidebar) return
    if (!hostSlotCleared) {
        hostSlotCleared = true
        const el = typeof sidebar.getElement === 'function' ? sidebar.getElement() : null
        el?.setHostSettingsSlot?.(null)
    }
    syncChatProviderFromElement()
    if (aiPanelOpen.value) sidebar.focusComposer?.()
}, { flush: 'post' })


// -----------------------------------------------------------------------------
// 2. 工具函数 (Helper Functions)
// -----------------------------------------------------------------------------

// 翻译辅助
const t = (key) => messages[settings.value.language]?.[key] ?? key

// 节点数据获取
const getNodeText = (node) => node?.data?.text || (node?.getData?.()?.text) || ''
const getNodeSystemPrompt = (node) => node?.data?.nextSystemPrompt || (node?.getData?.()?.nextSystemPrompt) || ''

// 深拷贝节点数据 (去除uid)
const clonePlain = (value) => {
    if (typeof structuredClone === 'function') {
        try {
            return structuredClone(value)
        } catch {
            // DOM-ish values fall back to JSON
        }
    }
    return JSON.parse(JSON.stringify(value))
}

const cloneNodeData = (node) => {
    const raw = node?.getData ? node.getData() : { data: node?.data || {}, children: node?.children || [] }
    const copy = clonePlain(raw)
    const stripUid = (n) => {
        if (n?.data) delete n.data.uid
        if (Array.isArray(n?.children)) n.children.forEach(stripUid)
    }
    stripUid(copy)
    return copy
}

let cardGeneration = 0

const revokeCardUrl = () => {
    if (cardHtmlUrl.value) {
        URL.revokeObjectURL(cardHtmlUrl.value)
        cardHtmlUrl.value = ''
    }
}

const showCardModal = async () => {
    if (!mindMapRef.value) {
        showError(t('createMapFirst'))
        return
    }
    const generation = ++cardGeneration
    revokeCardUrl()
    isCardLoading.value = true
    cardModalOpen.value = true
    await nextTick()
    if (generation !== cardGeneration || isUnmounted) return
    await new Promise((resolve) => requestAnimationFrame(() => resolve()))
    if (generation !== cardGeneration || isUnmounted) return
    try {
        const data = mindMapRef.value.getData(true)
        const content = buildCardHtml(data?.root || {})
        const blob = new Blob([content], { type: 'text/html' })
        revokeCardUrl()
        cardHtmlUrl.value = URL.createObjectURL(blob)
    } catch (e) {
        revokeCardUrl()
        cardModalOpen.value = false
        showError(t('cardViewFailed') || 'Card View Failed', String(e?.message || e))
    } finally {
        if (generation === cardGeneration) isCardLoading.value = false
    }
}

watch(cardModalOpen, (val) => {
    if (!val) {
        cardGeneration += 1
        isCardLoading.value = false
        revokeCardUrl()
    }
}, { flush: 'sync' })

// 校验是否选中节点
const validateTargetNode = () => {
    if (!mindMapRef.value) {
        showError(t('createMapFirst'))
        return false
    }
    const target = currentNode.value || activeNodes.value?.[0]
    if (!target) {
        showError('未选择节点')
        return false
    }
    return true
}

// -----------------------------------------------------------------------------
// 3. 设置与主题管理 (Settings & Theme Management)
// -----------------------------------------------------------------------------

// 加载/保存设置
const loadSettings = () => {
    try {
        settings.value = loadSettingsFromStorage(settings.value)
        // Cap depth for on-device Nano
        const d = Number(settings.value.depth)
        settings.value.depth = Number.isFinite(d) ? Math.max(1, Math.min(NANO_MAX_COUNT, d)) : 3
        if (settings.value.promptLayers !== 2) settings.value.promptLayers = 1
    } catch (e) {
        console.warn('加载设置失败：', e)
    }
}

const saveSettings = () => {
    try {
        saveSettingsToStorage(settings.value)
        debugLog('设置已保存到 sessionStorage')
    } catch (e) {
        console.error('保存设置失败：', e)
    }
    settingsOpen.value = false
}

const { antThemeConfig } = useDocumentAppearance(settings, themeList)

// 监听主题变化
let themeConfigTimer = null
let suppressedConfig = null

watch(
    () => [
        settings.value.backgroundColor,
        settings.value.lineColor,
        settings.value.lineWidth,
        settings.value.lineStyle,
        settings.value.fontFamily,
        settings.value.theme
    ],
    ([bgColor, lineColor, lineWidth, lineStyle, fontFamily, theme], 
    [oldBg, oldLine, oldWidth, oldStyle, oldFont, oldTheme]) => {
        if (mindMapRef.value) {
            const suppressed = suppressedConfig
            suppressedConfig = null
            if (theme !== oldTheme) {
                if (themeConfigTimer != null) {
                    clearTimeout(themeConfigTimer)
                    themeConfigTimer = null
                }
                mindMapRef.value.setTheme(theme)
                const targetTheme = themeList.find(item => item.value === theme)
                debugLog('targetTheme', targetTheme?.theme)
                if (targetTheme && targetTheme.theme) {
                    settings.value.backgroundColor = targetTheme.theme.backgroundColor
                    settings.value.lineColor = targetTheme.theme.lineColor
                    settings.value.lineWidth = targetTheme.theme.lineWidth
                    const fillColor = targetTheme.theme?.root?.fillColor
                    settings.value.themeRootFillColor = (fillColor == '#fff' || 
                        fillColor == 'rgb(255, 255, 255)' ? '#00c0b8' : fillColor)
                    if (
                        settings.value.backgroundColor !== bgColor ||
                        settings.value.lineColor !== lineColor ||
                        settings.value.lineWidth !== lineWidth
                    ) {
                        suppressedConfig = [
                            settings.value.backgroundColor,
                            settings.value.lineColor,
                            settings.value.lineWidth,
                            lineStyle,
                            fontFamily,
                            theme,
                        ]
                    }
                    return
                }
            }
            if (suppressed && suppressed.every((value, index) =>
                        Object.is(value, [bgColor, lineColor, lineWidth, lineStyle, fontFamily, theme][index]))) return
            const applyThemeConfig = () => {
                if (!mindMapRef.value) return
                mindMapRef.value.setThemeConfig({
                    backgroundColor: bgColor,
                    lineColor: lineColor,
                    lineWidth: lineWidth,
                    lineStyle: lineStyle,
                    fontFamily: fontFamily
                })
            }
            if (themeConfigTimer != null) clearTimeout(themeConfigTimer)
            themeConfigTimer = setTimeout(() => {
                themeConfigTimer = null
                applyThemeConfig()
            }, THEME_CONFIG_DEBOUNCE_MS)
        }
    }
)

// -----------------------------------------------------------------------------
// 4. UI 交互控制 (UI Interaction Control)
// -----------------------------------------------------------------------------

const toggleSettings = () => {
    settingsOpen.value = !settingsOpen.value
}

const isExpanding = ref(false)

const expandSystemPrompt = async () => {
    if (isExpanding.value) return

    isExpanding.value = true
    try {
        const ready = await ensureAiReady()
        if (!ready) {
            showError(t('builtinAIUnavailable'))
            return
        }
        const { expandPrompt } = await loadLibAi()
        const content = await expandPrompt({
            currentPrompt: settings.value.systemPrompt,
            language: settings.value.language,
            onDownloadProgress: (loaded) => {
                aiProgress.value = loaded
                aiStatus.value = 'downloading'
            },
        })

        if (content) {
            settings.value.systemPrompt = content
        }
    } catch (e) {
        console.error(e)
        showError(t('aiGenerateFailed').replace('{msg}', e?.message || String(e)))
    } finally {
        isExpanding.value = false
    }
}

const openExportPanel = () => {
    settingsOpen.value = true
    activeKey.value = 'export'
}

const hideContextMenu = () => { show.value = false }

// -----------------------------------------------------------------------------
// 5. 视图与布局控制 (View & Layout Control)
// -----------------------------------------------------------------------------

// 缩放控制
const applyZoom = (next) => {
    const mm = mindMapRef.value
    const clamped = Math.min(2, Math.max(0.2, Number(next) || 1))
    zoom.value = clamped
    if (!mm) return
    const v = mm.view

    if (v && typeof v.setScale === 'function') {
        v.setScale(clamped)
        return
    }
    if (v && typeof v.scale === 'function') {
        v.scale(clamped)
        return
    }
    const el = document.getElementById('mindMapContainer')
    if (el) {
        el.style.transform = `scale(${clamped})`
        el.style.transformOrigin = 'top left'
    }
}

const zoomIn = () => applyZoom(zoom.value + 0.1)
const zoomOut = () => applyZoom(zoom.value - 0.1)

// 布局控制
const layouts = layoutOptions
const applyLayout = (key) => {
    if (!mindMapRef.value) return
    mindMapRef.value.setLayout(key)
    mindMapRef.value.view.reset()
    settings.value.layout = key
}

// 模式切换
const toggleMindMapMode = () => {
    const mm = mindMapRef.value
    if (!mm) {
        showError('请先创建一个思维导图')
        return
    }
    const nextMode = isDetailMode.value ? 'simple' : 'detail'
    switchTextNoteMode(mindMapRef.value, nextMode)
    isDetailMode.value = !isDetailMode.value
}

// 历史记录
const back = () => {
    if (!mindMapRef.value) return
    mindMapRef.value.execCommand('BACK')
}

const forward = () => {
    if (!mindMapRef.value) return
    mindMapRef.value.execCommand('FORWARD')
}

// -----------------------------------------------------------------------------
// 6. 节点操作 (Node Operations)
// -----------------------------------------------------------------------------

const addChildNode = () => {
    if (!validateTargetNode()) return
    const target = currentNode.value || activeNodes.value?.[0]
    mindMapRef.value.execCommand('INSERT_CHILD_NODE', false, [target])
    hideContextMenu()
}

const removeCurrentNode = () => {
    if (!validateTargetNode()) return
    const target = currentNode.value || activeNodes.value?.[0]
    mindMapRef.value.execCommand('REMOVE_CURRENT_NODE', false, [target])
    hideContextMenu()
}

const removeNode = () => {
    if (!validateTargetNode()) return
    const target = currentNode.value || activeNodes.value?.[0]
    mindMapRef.value.execCommand('REMOVE_NODE', false, [target])
    hideContextMenu()
}

const copyNode = () => {
    if (!validateTargetNode()) return
    const target = currentNode.value || activeNodes.value?.[0]
    clipboardData.value = cloneNodeData(target)
    hideContextMenu()
}

const cutNode = () => {
    if (!validateTargetNode()) return
    const target = currentNode.value || activeNodes.value?.[0]
    clipboardData.value = cloneNodeData(target)
    mindMapRef.value.execCommand('REMOVE_NODE', false, [target])
    hideContextMenu()
}

const pasteNode = () => {
    if (!validateTargetNode() || !clipboardData.value) return
    const { data, children = [] } = clipboardData.value
    const target = currentNode.value || activeNodes.value?.[0]
    mindMapRef.value.execCommand('INSERT_CHILD_NODE', false, [target], data, children)
    hideContextMenu()
}

const markNode = (isMarked = false) => {
    if (!validateTargetNode()) return
    const target = currentNode.value || activeNodes.value?.[0]
    const icons = isMarked ? ['icon_mark'] : []
    mindMapRef.value.execCommand('SET_NODE_ICON', target, icons)
    hideContextMenu()
}

// -----------------------------------------------------------------------------
// 7. 文件与数据操作 (File & Data Operations)
// -----------------------------------------------------------------------------

const newMap = async (tpl) => {
    if (!mindMapRef.value) {
        showError(t('createMapFirst'))
        return
    }
    try {
        let data = { data: { text: '主题' }, children: [] }
        if (typeof tpl === 'string') {
            const s = tpl.trim()
            if (s.startsWith('{') || s.startsWith('[')) {
                data = JSON.parse(s)
            } else {
                const loaded = await loadExampleTemplate(s)
                if (loaded) {
                    data = loaded
                } else {
                    const res = await fetch(s)
                    if (!res.ok) throw new Error(`模板加载失败，HTTP ${res.status}`)
                    const text = await res.text()
                    data = JSON.parse(text)
                }
            }
        } else if (tpl && typeof tpl === 'object') {
            data = (tpl && tpl.data) || { data: { text: '主题' }, children: [] }
        }
        mindMapRef.value.setData(data)
        mindMapRef.value.view.reset()
        refreshMapChatId()
    } catch (e) {
        showError(t('templateImportFailed'), String(e?.message || e))
    }
    isDetailMode.value = false
}

const exportMap = (type) => {
    return exportMindMap(mindMapRef.value, type)
}

const handleBeforeUpload = async (file) => {
    await importFileToMindMap(file, mindMapRef.value)
    return false
}

const handleParsePromptUpload = async (file) => {
    try {
        const content = await parseFileAsPrompt(file)
        settings.value.systemPrompt = content
    } catch (e) {
        showError(t('parseFailed'), String(e?.message || e))
    }
    return false
}

// -----------------------------------------------------------------------------
// 8. AI 生成功能 (AI Generation)
// -----------------------------------------------------------------------------

const buildCurrentAiPrompt = (libBuildPrompt) => {
    const baseNode = activeNodes.value?.[0]
    const baseText = getNodeText(baseNode)
    const nodeSystemPrompt = getNodeSystemPrompt(baseNode)
    const count = Math.max(1, Math.min(NANO_MAX_COUNT, Number(settings.value.depth) || 3))
    return {
        baseText,
        count,
        prompt: libBuildPrompt(
            baseText,
            count,
            nodeSystemPrompt,
            settings.value.systemPrompt,
            settings.value
        ),
    }
}

const openAiPanel = async () => {
    if (aiPanelOpen.value) {
        await nextTick()
        chatSidebarRef.value?.focusComposer?.()
        return true
    }
    const ready = await syncSimpleChatWidth()
    if (isUnmounted) return false
    if (!ready) {
        showError(t('aiGenerateFailed').replace('{msg}', 'SimpleChat'))
        return false
    }
    migrateSharedChatSettingsOnce()
    aiPanelMounted.value = true
    aiPanelOpen.value = true
    await nextTick()
    syncChatProviderFromElement()
    chatSidebarRef.value?.focusComposer?.()
    scheduleMindMapResize({ immediate: true })
    return true
}

/** Toolbar「AI生成」: open / focus SimpleChat sidebar (primary UX). */
const aiGenerate = () => openAiPanel()

/** Secondary: open BuiltinPromptAI prompt modal (kept for confirmAiGenerate flow). */
const openBuiltinAiPrompt = async () => {
    if (isGenerating.value) return
    void openAiPanel()

    if (!mindMapRef.value) {
        showError(t('createMapFirst'))
        return
    }

    const avail = await refreshAiAvailability()
    if (aiStatus.value === 'unavailable') {
        showError(t('builtinAIUnavailable'))
        return
    }

    let libBuildPrompt
    try {
        const libai = await loadLibAi()
        libBuildPrompt = libai.buildPrompt
    } catch (e) {
        showError(t('aiGenerateFailed').replace('{msg}', e?.message || String(e)))
        return
    }
    const { baseText, prompt } = buildCurrentAiPrompt(libBuildPrompt)
    if (!baseText || baseText.trim().length === 0) {
        showError('请先选择一个节点或者输入一个主题')
        return
    }

    aiPromptText.value = prompt
    aiPromptOpen.value = true
}

const closeAiPromptModal = () => {
    if (isGenerating.value) {
        aiPromptOpen.value = true
        return
    }
    aiPromptOpen.value = false
}

const confirmAiGenerate = async () => {
    if (isGenerating.value) return

    const prompt = (aiPromptText.value || '').trim()
    if (!prompt) {
        showError(t('aiPromptEmpty'))
        return
    }
    if (!mindMapRef.value) {
        showError(t('createMapFirst'))
        return
    }

    isGenerating.value = true
    debugLog('AI Prompt:', prompt)
    try {
        const ready = await ensureAiReady()
        if (!ready) {
            showError(t('builtinAIUnavailable'))
            return
        }

        const { generateText } = await import('../ai/generateText.js')
        const { buildPrompt: libBuildPrompt, extractIdeas: libExtractIdeas } = await loadLibAi()
        let text = await generateText(prompt, {
            onDownloadProgress: (loaded) => {
                aiProgress.value = loaded
                aiStatus.value = 'downloading'
            },
        })

        let ideas
        try {
            ideas = libExtractIdeas(text)
        } catch (parseErr) {
            // Nano fallback: retry once with forced 1-layer / smaller count
            if (settings.value.promptLayers !== 1) {
                settings.value.promptLayers = 1
            }
            const retryPrompt = libBuildPrompt(
                getNodeText(activeNodes.value?.[0]),
                2,
                getNodeSystemPrompt(activeNodes.value?.[0]),
                settings.value.systemPrompt,
                { ...settings.value, promptLayers: 1 },
            )
            text = await generateText(retryPrompt, {
                onDownloadProgress: (loaded) => {
                    aiProgress.value = loaded
                    aiStatus.value = 'downloading'
                },
            })
            ideas = libExtractIdeas(text)
        }

        debugLog('解析到子节点：', ideas?.length)
        if (ideas?.length) {
            mindMapRef.value.execCommand('INSERT_MULTI_CHILD_NODE', [], ideas)
            aiPromptOpen.value = false
            aiStatus.value = 'available'
        } else {
            showError(t('aiNoContent'))
        }
    } catch (err) {
        const msg = err?.message || String(err)
        showError(t('aiGenerateFailed').replace('{msg}', msg))
        console.error('AI生成失败：', err)
    } finally {
        isGenerating.value = false
    }
}

// -----------------------------------------------------------------------------
// 9. 生命周期 (Lifecycle)
// -----------------------------------------------------------------------------


watch(aiPanelOpen, (open) => {
    if (open) aiPanelMounted.value = true
    persistAiPanelOpen(open)
    scheduleMindMapResize({ immediate: true })
}, { immediate: true, flush: 'post' })

onUnmounted(() => {
    if (isUnmounted) return
    isUnmounted = true
    cancelMindMapResize()
    if (resizeObserver) {
        try { resizeObserver.disconnect() } catch {}
        resizeObserver = null
    }
    window.removeEventListener('resize', onWindowResize)
    if (themeConfigTimer != null) {
        clearTimeout(themeConfigTimer)
        themeConfigTimer = null
    }
    try {
        flushMindMapSave()
    } catch (e) {
        console.warn('写入 sessionStorage 失败：', e)
    }
    disposeEditor?.()
    disposeEditor = null
    const mindMap = mindMapRef.value
    mindMapRef.value = null
    mindMap?.destroy?.()
    if (cardHtmlUrl.value) {
        URL.revokeObjectURL(cardHtmlUrl.value)
        cardHtmlUrl.value = ''
    }
})

onMounted(async () => {
    loadSettings()
    refreshAiAvailability()
    if (aiPanelOpen.value) {
        void syncSimpleChatWidth().then((ready) => {
            if (isUnmounted) return
            if (ready) {
                scheduleMindMapResize({ immediate: true })
                syncChatProviderFromElement()
            } else {
                aiPanelOpen.value = false
                aiPanelMounted.value = false
            }
        })
    }
    const blankData = {
        data: { text: '主题' },
        children: []
    }
    let initialData = loadMindMapData(blankData)
    let initialLayout = settings.value.layout || 'mindMap'
    const pending = consumePendingEditorAction()
    if (pending?.type === 'create') {
        initialData = blankData
        try { saveMindMapData(blankData) } catch {}
    } else if (pending?.type === 'template' && pending.content) {
        try {
            const loaded = await loadExampleTemplate(pending.content)
            if (isUnmounted) return
            if (loaded) {
                initialData = loaded
                try { saveMindMapData(loaded) } catch {}
            }
            if (pending.layout) {
                initialLayout = pending.layout
                settings.value.layout = pending.layout
            }
            if (pending.thinkingModel) {
                settings.value.thinkingModel = pending.thinkingModel
            }
            saveSettings()
        } catch (e) {
            console.warn('加载模板失败：', e)
        }
    } else if (route.query?.template) {
        try {
            const loaded = await loadExampleTemplate(String(route.query.template))
            if (isUnmounted) return
            if (loaded) {
                initialData = loaded
                try { saveMindMapData(loaded) } catch {}
            }
            if (route.query.layout) {
                initialLayout = String(route.query.layout)
                settings.value.layout = initialLayout
            }
        } catch (e) {
            console.warn('加载模板失败：', e)
        }
    }

    if (isUnmounted) return
    const mindMap = new MindMap({
        el: document.getElementById('mindMapContainer'),
        enableFreeDrag: true,
        mousewheelAction: 'zoom',
        mousewheelZoomActionReverse: true,
        layout: initialLayout || 'mindMap',
        theme: settings.value.theme || '',
        data: initialData,
        iconList: iconList,
    });
    mindMapRef.value = mindMap

    if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
            scheduleMindMapResize({ immediate: true })
        })
        const containerEl = document.getElementById('mindMapContainer')
        if (containerEl) resizeObserver.observe(containerEl)
    }
    window.addEventListener('resize', onWindowResize)
    scheduleMindMapResize({ immediate: true })

    // 初始化主题设置
    mindMap.setThemeConfig({
        backgroundColor: settings.value.backgroundColor,
        lineColor: settings.value.lineColor,
        lineWidth: settings.value.lineWidth,
        lineStyle: settings.value.lineStyle,
        fontFamily: settings.value.fontFamily
    })

    // 初始化缩放
    try {
        const v = mindMapRef.value?.view
        const initialScale = (v && typeof v.scale === 'number') ? v.scale : 1
        applyZoom(initialScale || 1)
    } catch {
        applyZoom(1)
    }

    refreshMapChatId()

    mindMap.on('node_active', (node, activeNodeList) => {
        activeNodes.value = activeNodeList || (node ? [node] : [])
    })

    // 节点右键菜单
    mindMap.on('node_contextmenu', async (e, node) => {
        e.preventDefault?.()
        e.stopPropagation?.()
        type.value = 'node'
        const x = e.clientX + 10
        const y = e.clientY + 10
        const position = (width, height) => {
            const margin = 8
            left.value = Math.max(margin, Math.min(x, window.innerWidth - width - margin))
            top.value = Math.max(margin, Math.min(y, window.innerHeight - height - margin))
        }
        position(180, 280)
        show.value = true
        currentNode.value = node
        await nextTick()
        const menu = contextMenuRef.value
        if (!isUnmounted && menu) {
            const rect = menu.getBoundingClientRect()
            position(rect.width || 180, rect.height || 280)
        }
    })

    const flushPendingMindMap = () => {
        try {
            flushMindMapSave()
        } catch (e) {
            console.warn('写入 sessionStorage 失败：', e)
        }
    }

    const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') flushPendingMindMap()
    }

    // 数据变更时防抖写入 sessionStorage，隐藏标签页时立即 flush
    mindMap.on('data_change', (data) => {
        try {
            scheduleMindMapSave(data)
        } catch (e) {
            console.warn('写入 sessionStorage 失败：', e)
        }
    })

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flushPendingMindMap)

    // 点击其他位置关闭右键菜单
    document.addEventListener('click', hideContextMenu)

    disposeEditor = () => {
        document.removeEventListener('visibilitychange', onVisibilityChange)
        window.removeEventListener('pagehide', flushPendingMindMap)
        document.removeEventListener('click', hideContextMenu)
    }
})
</script>