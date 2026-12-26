import { computed, watch } from 'vue'
import { theme as antTheme } from 'ant-design-vue'
import { getThemeMeta } from '../themeList.js'

export const FONT_SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", Roboto, Helvetica, Arial, sans-serif'

export function useDocumentAppearance(settings, themeList) {
    const isDark = computed(() => getThemeMeta(themeList, settings.value.theme).dark)

    watch(
        [() => settings.value.language, isDark, () => settings.value.themeRootFillColor],
        ([language, dark, accent]) => {
            const root = document.documentElement
            root.lang = language === 'en-US' ? 'en-US' : 'zh-CN'
            root.dataset.theme = dark ? 'dark' : 'light'
            root.style.setProperty('--color-primary', accent || '#00c0b8')
        },
        { immediate: true },
    )

    const antThemeConfig = computed(() => ({
        algorithm: isDark.value ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: {
            colorPrimary: settings.value.themeRootFillColor || '#00c0b8',
            borderRadius: 8,
            fontFamily: FONT_SANS,
        },
    }))

    return { isDark, antThemeConfig }
}
