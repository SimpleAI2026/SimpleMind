/**
 * Local Vue 3 wrapper for vendored <simple-chat>.
 * Side-effect import registers the custom element from src/vendor/simplechat.
 * Aligned with SimpleChat packages/vue/src/SimpleChatSidebar.ts embedding contract.
 */
import {
  defineComponent,
  h,
  onMounted,
  onBeforeUnmount,
  ref,
  watch,
} from 'vue'
import '@/vendor/simplechat/simplechat.min.js'

const CONFIG_SYNC_KEYS = [
  'apiBaseUrl',
  'apiKey',
  'model',
  'systemPrompt',
  'provider',
  'temperature',
  'maxTokens',
  'headers',
  'maxMessages',
  'maxToolRounds',
]

export const SimpleChatSidebar = defineComponent({
  name: 'SimpleChatSidebar',
  props: {
    open: { type: Boolean, default: true },
    config: { type: Object, default: () => ({}) },
    tools: { type: Array, default: () => [] },
    storageKey: { type: String, default: 'simplechat' },
    settingsStorageKey: { type: String, default: '' },
    layout: { type: String, default: 'sidebar' },
    position: { type: String, default: 'right' },
    className: { type: String, default: '' },
    themeId: { type: String, default: '' },
    theme: { type: String, default: '' },
    themeCss: { type: String, default: '' },
    themeStyle: { type: Object, default: () => ({}) },
    labels: { type: Object, default: () => ({}) },
    features: { type: Object, default: () => ({}) },
    onUploadFile: { type: Function, default: null },
  },
  emits: [
    'update:open',
    'close',
    'resize',
    'settings',
    'upload-error',
    'stream-start',
    'stream-end',
    'error',
    'thread-change',
  ],
  setup(props, { emit, expose }) {
    const elRef = ref(null)
    const cleanups = []

    function resolvedThemeId() {
      return (props.themeId || props.theme || '').trim()
    }

    function getElement() {
      return elRef.value
    }

    function applyConfig() {
      const el = elRef.value
      if (!el || typeof el.setConfig !== 'function') return
      const cfg = props.config || {}
      const partial = {}
      for (const key of CONFIG_SYNC_KEYS) {
        const v = cfg[key]
        if (v !== undefined) partial[key] = v
      }
      el.setConfig(partial)
    }

    function applyThemeId() {
      const el = elRef.value
      if (!el) return
      const tid = resolvedThemeId()
      if (typeof el.setTheme === 'function') {
        el.setTheme(tid, { persist: false })
      } else if (tid) {
        el.setAttribute('theme-id', tid)
      }
    }

    function applyThemeCss() {
      const el = elRef.value
      if (!el || typeof el.applyThemeCss !== 'function') return
      el.applyThemeCss(props.themeCss || '')
    }

    function applyTools() {
      const el = elRef.value
      if (!el) return
      if (typeof el.setTools === 'function') {
        el.setTools(props.tools || [])
      } else if (typeof el.registerTool === 'function') {
        for (const t of props.tools || []) el.registerTool(t)
      }
    }

    function listen(el, type, handler) {
      el.addEventListener(type, handler)
      cleanups.push(() => el.removeEventListener(type, handler))
    }

    onMounted(() => {
      const el = elRef.value
      if (!el) return

      applyConfig()
      applyThemeId()
      applyThemeCss()
      applyTools()
      if (typeof el.setLabels === 'function') el.setLabels(props.labels || {}, { replace: true })
      el.features = props.features || {}
      if (typeof el.setUploadHandler === 'function') el.setUploadHandler(props.onUploadFile ?? null)
      el.open = props.open

      listen(el, 'sc-close', () => {
        emit('update:open', false)
        emit('close')
      })
      listen(el, 'sc-resize', (e) => {
        const detail = e?.detail
        const width = Number(detail?.width)
        if (Number.isFinite(width)) {
          emit('resize', {
            width,
            ...(detail.phase ? { phase: detail.phase } : {}),
          })
        }
      })
      listen(el, 'sc-settings', (e) => emit('settings', e.detail))
      listen(el, 'sc-upload-error', (e) => emit('upload-error', e.detail))
      listen(el, 'sc-stream-start', (e) => emit('stream-start', e.detail))
      listen(el, 'sc-stream-end', (e) => emit('stream-end', e.detail))
      listen(el, 'sc-error', (e) => emit('error', e.detail))
      listen(el, 'sc-thread-change', (e) => emit('thread-change', e.detail))
    })

    onBeforeUnmount(() => {
      for (const fn of cleanups.splice(0)) {
        try {
          fn()
        } catch {
          // ignore listener cleanup failures
        }
      }
    })

    watch(
      () => [
        props.config?.apiBaseUrl,
        props.config?.apiKey,
        props.config?.model,
        props.config?.systemPrompt,
        props.config?.provider,
        props.config?.temperature,
        props.config?.maxTokens,
        props.config?.headers,
        props.config?.maxMessages,
        props.config?.maxToolRounds,
      ],
      () => applyConfig(),
      { deep: true },
    )

    watch(
      () => [props.themeId, props.theme],
      () => applyThemeId(),
    )

    watch(
      () => props.themeCss,
      () => applyThemeCss(),
    )

    watch(
      () => props.open,
      (v) => {
        if (elRef.value) elRef.value.open = v
      },
    )

    watch(
      () => props.tools,
      () => {
        applyTools()
      },
      { deep: true },
    )

    watch(
      () => props.labels,
      (v) => {
        if (elRef.value && typeof elRef.value.setLabels === 'function') {
          elRef.value.setLabels(v || {}, { replace: true })
        }
      },
      { deep: true },
    )

    watch(
      () => props.features,
      (v) => {
        if (elRef.value) elRef.value.features = v || {}
      },
      { deep: true },
    )

    watch(
      () => props.onUploadFile,
      (fn) => {
        elRef.value?.setUploadHandler?.(fn ?? null)
      },
    )

    expose({
      getElement,
      setTheme: (id) => elRef.value?.setTheme?.(id),
      setToolStyle: (style, opts) => elRef.value?.setToolStyle?.(style, opts),
      getUiStyle: () => elRef.value?.getUiStyle?.(),
      getToolStyle: () => elRef.value?.getToolStyle?.(),
      setHostSettingsSlot: (el) => elRef.value?.setHostSettingsSlot?.(el),
      setUploadHandler: (handler) => elRef.value?.setUploadHandler?.(handler),
      getWidth: () => elRef.value?.getWidth?.(),
      setWidth: (width, opts) => elRef.value?.setWidth?.(width, opts),
      focusComposer: () => elRef.value?.focusComposer?.(),
      sendMessage: (text, opts) =>
        elRef.value
          ? elRef.value.sendMessage(text, opts)
          : Promise.resolve({ ok: false, reason: 'busy', message: '组件尚未挂载' }),
      stop: () => elRef.value?.stop?.(),
      newThread: () => elRef.value?.newThread?.(),
      selectThread: (id) => elRef.value?.selectThread?.(id),
      setTools: (tools) => elRef.value?.setTools?.(tools),
    })

    return () =>
      h('simple-chat', {
        ref: elRef,
        class: props.className,
        style: props.themeStyle || undefined,
        open: props.open,
        layout: props.layout,
        position: props.position,
        'storage-key': props.storageKey,
        'settings-storage-key': props.settingsStorageKey || undefined,
      })
  },
})

export default SimpleChatSidebar
