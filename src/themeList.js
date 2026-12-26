import themeList from 'simple-mind-map-plugin-themes/themeList'

export function getThemeList() {
    return [
        {
            name: '默认',
            value: '',
            theme: {
                backgroundColor: '#f5f5f5',
                lineColor: '#549688',
                lineWidth: 2,
            }
        }, 
        ...themeList
    ];
}

const DEFAULT_ACCENT = '#00c0b8'

export function getThemeMeta(list, value) {
    const target = list.find((item) => item.value === value)
    const theme = target?.theme || {}
    return {
        target,
        theme,
        dark: !!target?.dark,
        backgroundColor: theme.backgroundColor,
        lineColor: theme.lineColor,
        accent: getThemeAccent(theme?.root?.fillColor),
    }
}

export function getThemeAccent(color, fallback = DEFAULT_ACCENT) {
    const accent = color || fallback || DEFAULT_ACCENT
    if (accent === '#fff' || accent === '#ffffff' || accent === 'rgb(255, 255, 255)') return DEFAULT_ACCENT
    return accent
}

function parseColor(value) {
    if (typeof value !== 'string') return null
    const color = value.trim().toLowerCase()
    let m = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)
    if (m) {
        const hex = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
        return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
    }
    m = color.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/)
    if (m) return m.slice(1, 4).map(Number)
    if (color === 'white') return [255, 255, 255]
    if (color === 'black') return [0, 0, 0]
    return null
}

/** Choose readable text for a theme preview option from its own background. */
export function getThemeOptionColor(item) {
    const rgb = parseColor(item?.theme?.backgroundColor || (item?.dark ? '' : '#f5f5f5'))
    if (!rgb) return item?.dark ? '#ffffff' : '#1f2937'
    const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    })
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return luminance > 0.179 ? '#1f2937' : '#ffffff'
}
