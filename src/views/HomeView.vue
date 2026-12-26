<template>
  <a-config-provider :theme="antThemeConfig">
    <div class="home-shell" :style="homeCssVars">
      <header class="home-header">
        <div class="home-brand">SimpleMind</div>
        <div class="home-controls">
          <a-select
            class="home-select"
            v-model:value="settings.language"
            :options="languageOptions"
            :aria-label="t('language')"
          />
          <a-select
            class="home-select home-select-theme"
            v-model:value="settings.theme"
            :aria-label="t('theme')"
          >
            <a-select-option
              v-for="item in themeList"
              :key="item.value === '' ? '__default__' : item.value"
              :value="item.value"
              :style="{
                backgroundColor: item.theme?.backgroundColor || DEFAULT_CANVAS_BACKGROUND,
                color: getThemeOptionColor(item),
              }"
            >
              {{ item.name }}
            </a-select-option>
          </a-select>
        </div>
      </header>

      <main class="home-main">
        <div class="home-grid">
          <button
            type="button"
            class="home-card home-card-create"
            @click="openCreate"
          >
            <span class="home-card-plus">+</span>
            <span class="home-card-title">{{ t('createMindMap') }}</span>
          </button>

          <button
            v-for="card in templateCards"
            :key="card.id"
            type="button"
            class="home-card"
            @click="openTemplate(card)"
          >
            <span class="home-card-badge">{{ card.methodLabel }}</span>
            <span class="home-card-title">{{ card.name }}</span>
            <span v-if="card.description" class="home-card-desc">{{ card.description }}</span>
          </button>
        </div>
      </main>

      <footer class="home-ai-footer">
        <div class="home-ai-footer-left">
          <span class="builtin-ai-dot" :class="'status-' + aiStatus"></span>
          <span>{{ builtinAiStatusLabel }}</span>
          <span v-if="aiStatus === 'downloading'">
            ({{ Math.round((aiProgress || 0) * 100) }}%)
          </span>
        </div>
        <div class="builtin-ai-actions">
          <a-button size="small" @click="refreshAiAvailability" :loading="aiChecking">
            {{ t('builtinAIRecheck') }}
          </a-button>
          <a-button
            v-if="aiStatus === 'downloadable' || aiStatus === 'downloading'"
            size="small"
            type="primary"
            @click="ensureAiReady"
          >
            {{ t('builtinAIDownload') }}
          </a-button>
        </div>
      </footer>
    </div>
  </a-config-provider>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  Select as ASelect,
  SelectOption as ASelectOption,
  ConfigProvider as AConfigProvider,
  Button as AButton,
} from 'ant-design-vue'
import { useRouter } from 'vue-router'
import { languageOptions, messages, getTemplateCards } from '../const.js'
import { setPendingEditorAction } from '../storage.js'
import { useAppSettings } from '../composables/useAppSettings.js'
import { useDocumentAppearance } from '../composables/useDocumentAppearance.js'
import { getThemeOptionColor } from '../themeList.js'
import { checkBuiltinAvailability, builtinPromptAI } from '../ai/generateText.js'

const router = useRouter()
const { settings, themeList, homeCssVars, persist, DEFAULT_CANVAS_BACKGROUND } = useAppSettings()
const { antThemeConfig } = useDocumentAppearance(settings, themeList)
const templateCards = getTemplateCards()

const t = (key) => messages[settings.value.language]?.[key] ?? key

const aiStatus = ref('unknown')
const aiProgress = ref(0)
const aiChecking = ref(false)
const isExtension = ref(typeof chrome !== 'undefined' && !!chrome?.runtime?.id)

const builtinAiStatusLabel = computed(() => {
  switch (aiStatus.value) {
    case 'available':
      return t('builtinAIAvailable')
    case 'downloadable':
      return t('builtinAIDownloadable')
    case 'downloading':
      return t('builtinAIDownloading')
    case 'unavailable':
      return t('builtinAIUnavailable')
    default:
      return t('builtinAIChecking')
  }
})

const refreshAiAvailability = async () => {
  aiChecking.value = true
  try {
    const result = await checkBuiltinAvailability()
    aiStatus.value = result.status
    if (result.status === 'available') aiProgress.value = 1
  } catch {
    aiStatus.value = 'unavailable'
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
      await builtinPromptAI.ensureSession({
        onDownloadProgress: (loaded) => {
          aiProgress.value = loaded
          aiStatus.value = 'downloading'
        },
      })
      aiStatus.value = 'available'
      aiProgress.value = 1
      return true
    } catch {
      aiStatus.value = 'unavailable'
      return false
    }
  }
  return false
}


onMounted(() => {
  refreshAiAvailability()
})

const openCreate = () => {
  persist()
  setPendingEditorAction({ type: 'create' })
  router.push({ name: 'editor' })
}

const openTemplate = (card) => {
  persist()
  setPendingEditorAction({
    type: 'template',
    content: card.content,
    layout: card.layout || 'mindMap',
    thinkingModel: card.methodValue,
  })
  router.push({
    name: 'editor',
    query: {
      template: card.content,
      layout: card.layout || 'mindMap',
    },
  })
}
</script>

<style scoped>
.home-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  color: var(--home-fg, var(--chrome-text));
  font-family: var(--font-sans);
  background-color: var(--home-bg, var(--page-bg));
  background:
    radial-gradient(ellipse 80% 50% at 50% -10%, color-mix(in srgb, var(--home-accent) 28%, transparent), transparent 70%),
    linear-gradient(180deg, color-mix(in srgb, var(--home-bg) 92%, #000 8%), var(--home-bg));
  position: relative;
  overflow-x: hidden;
}

.home-shell::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--home-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--home-grid) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 30%, #000 20%, transparent 75%);
  pointer-events: none;
}

.home-header,
.home-main,
.home-ai-footer {
  box-sizing: border-box;
  width: 100%;
  max-width: var(--home-max-width, 1440px);
  margin-inline: auto;
  padding-inline: var(--home-padding-inline);
}

.home-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding-block: var(--space-5);
}

.home-brand {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--home-fg, var(--chrome-text));
}

@supports ((-webkit-background-clip: text) or (background-clip: text)) {
  .home-brand {
    background: linear-gradient(120deg, var(--home-fg), var(--home-accent));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
}

.home-controls {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
  justify-content: flex-end;
  min-width: 0;
}

.home-select {
  min-width: 120px;
}

.home-select-theme {
  min-width: 140px;
}

.home-select :deep(.ant-select-selector) {
  background: var(--chrome-bg) !important;
  border-color: var(--chrome-border-strong) !important;
  border-radius: var(--radius-sm) !important;
  color: var(--chrome-text);
  box-shadow: var(--shadow-sm);
}

.home-select :deep(.ant-select-selection-item),
.home-select :deep(.ant-select-arrow) {
  color: var(--chrome-text);
}

.home-main {
  position: relative;
  z-index: 1;
  flex: 1 1 auto;
  padding-block: var(--space-2) 48px;
}

.home-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  align-items: stretch;
  gap: var(--space-4);
}

.home-card {
  appearance: none;
  font: inherit;
  border: 1px solid var(--home-card-border);
  background: var(--home-card-bg);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  min-height: 140px;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: inherit;
  box-shadow: var(--shadow-sm);
  content-visibility: auto;
  contain-intrinsic-size: auto 140px;
  transition: transform var(--motion-base) var(--ease-out), box-shadow var(--motion-base) var(--ease-out), border-color var(--motion-base) var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .home-card:hover {
    transform: translateY(-2px);
    border-color: color-mix(in srgb, var(--home-accent) 45%, transparent);
    box-shadow: var(--shadow-md);
  }
}

.home-card:active {
  transform: translateY(0) scale(0.99);
  border-color: var(--home-accent);
  box-shadow: var(--shadow-sm);
}

.home-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.home-card-create {
  align-items: center;
  justify-content: center;
  text-align: center;
  border-style: dashed;
  border-width: 2px;
  border-color: color-mix(in srgb, var(--home-accent) 45%, transparent);
  background:
    linear-gradient(160deg, color-mix(in srgb, var(--home-accent) 14%, transparent), transparent 55%),
    var(--home-card-bg);
}

.home-card-plus {
  font-size: 42px;
  line-height: 1;
  font-weight: 300;
  color: var(--home-accent);
}

.home-card-badge {
  align-self: flex-start;
  max-width: 100%;
  font-size: 11px;
  font-weight: 500;
  padding: 2px var(--space-2);
  border-radius: 999px;
  background: color-mix(in srgb, var(--home-accent) 16%, transparent);
  color: color-mix(in srgb, var(--home-accent) 55%, var(--home-fg));
}

.home-card-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.home-card-desc {
  font-size: 13px;
  color: var(--home-muted);
  line-height: var(--line-height-base);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@media (max-width: 600px) {
  .home-shell {
    --home-padding-inline: 16px;
  }
  .home-header {
    flex-wrap: wrap;
    gap: var(--space-3);
    padding-block: var(--space-4);
  }
  .home-controls {
    flex: 1 1 100%;
    width: 100%;
    justify-content: flex-start;
    gap: var(--space-2);
  }
  .home-select,
  .home-select-theme {
    flex: 1 1 0;
    min-width: 0;
  }
  .home-main {
    padding-block: var(--space-1) 32px;
  }
  .home-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .home-card {
    min-height: 128px;
    padding: var(--space-3);
    contain-intrinsic-size: auto 128px;
  }
  .home-card-desc {
    -webkit-line-clamp: 2;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-card,
  .home-card:hover,
  .home-card:active {
    transform: none;
    transition: none;
  }
}
</style>
