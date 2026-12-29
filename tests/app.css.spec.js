import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../public/app.css'),
  'utf8',
)

function declarations(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))
  expect(match, `missing CSS rule for ${selector}`).toBeTruthy()
  return match[1].replace(/\s+/g, ' ').trim()
}

describe('modal header backgrounds', () => {
  it('card modal header uses the card page token instead of Ant Design white', () => {
    const body = declarations(
      '.card-modal-wrap .ant-modal .ant-modal-content .ant-modal-header',
    )
    expect(body).toMatch(/background:\s*var\(--card-page-bg\)/)
    expect(body).not.toMatch(/background:\s*#fff/i)
  })

  it('card modal content and body share the same page token as the header', () => {
    expect(declarations('.card-modal-wrap .ant-modal .ant-modal-content')).toMatch(
      /background:\s*var\(--card-page-bg\)/,
    )
    expect(
      declarations('.card-modal-wrap .ant-modal .ant-modal-content .ant-modal-body'),
    ).toMatch(/background:\s*var\(--card-page-bg\)/)
  })

  it('AI prompt modal header is transparent so it blends with content', () => {
    const body = declarations(
      '.ai-prompt-modal-wrap .ant-modal .ant-modal-content .ant-modal-header',
    )
    expect(body).toMatch(/background:\s*transparent/)
  })

  it('settings modal header stays hidden', () => {
    expect(declarations('.settings-modal-wrap .ant-modal-header')).toMatch(
      /display:\s*none/,
    )
  })

  it('settings modal content uses chrome background instead of harsh white', () => {
    const body = declarations(
      '.settings-modal-wrap .ant-modal .ant-modal-content',
    )
    expect(body).toMatch(/background:\s*var\(--chrome-bg\)/)
    expect(body).toMatch(/border-radius:\s*var\(--radius-lg\)/)
    expect(body).not.toMatch(/background:\s*#fff/i)
  })

  it('settings modal body scrolls within a capped height', () => {
    const body = declarations('.settings-modal-wrap .ant-modal-body')
    expect(body).toMatch(/max-height:\s*min\(72vh,\s*640px\)/)
    expect(body).toMatch(/overflow-y:\s*auto/)
  })
})

describe('settings modal tabs', () => {
  it('tab nav clears the close button and spaces below the ink bar', () => {
    const body = declarations('.settings-modal-wrap .ant-tabs > .ant-tabs-nav')
    expect(body).toMatch(/padding-inline-end:\s*36px/)
    expect(body).toMatch(/margin:\s*0 0 var\(--space-3\)/)
  })

  it('active tab uses primary color with stronger weight', () => {
    const body = declarations(
      '.settings-modal-wrap .ant-tabs .ant-tabs-tab-active .ant-tabs-tab-btn',
    )
    expect(body).toMatch(/color:\s*var\(--color-primary\)/)
    expect(body).toMatch(/font-weight:\s*600/)
  })

  it('ink bar matches the primary accent', () => {
    const body = declarations('.settings-modal-wrap .ant-tabs .ant-tabs-ink-bar')
    expect(body).toMatch(/background:\s*var\(--color-primary\)/)
    expect(body).toMatch(/height:\s*2px/)
  })

  it('tab panes share a consistent minimum content height', () => {
    expect(declarations('.settings-modal-wrap .ant-tabs-tabpane')).toMatch(
      /min-height:\s*120px/,
    )
  })
})

describe('card modal chrome polish', () => {
  it('card modal content uses chrome border, radius, shadow, and blur', () => {
    const body = declarations('.card-modal-wrap .ant-modal .ant-modal-content')
    expect(body).toMatch(/background:\s*var\(--card-page-bg\)/)
    expect(body).toMatch(/border:\s*1px solid var\(--chrome-border\)/)
    expect(body).toMatch(/border-radius:\s*var\(--radius-lg\)/)
    expect(body).toMatch(/box-shadow:\s*var\(--chrome-shadow\)/)
    expect(body).toMatch(/backdrop-filter:\s*blur\(8px\)/)
  })

  it('card modal header divider uses chrome divider token', () => {
    const body = declarations(
      '.card-modal-wrap .ant-modal .ant-modal-content .ant-modal-header',
    )
    expect(body).toMatch(/border-bottom:\s*1px solid var\(--chrome-divider\)/)
  })

  it('card modal close button matches settings hover treatment', () => {
    const base = declarations('.card-modal-wrap .ant-modal-close')
    expect(base).toMatch(/color:\s*var\(--chrome-text\)/)
    expect(base).toMatch(/top:\s*12px/)

    const hover = declarations('.card-modal-wrap .ant-modal-close:hover')
    expect(hover).toMatch(/background:\s*var\(--chrome-hover\)/)
    expect(hover).toMatch(/color:\s*var\(--card-page-text\)/)
  })

  it('card modal title uses chrome-aligned typography', () => {
    const body = declarations('.card-modal-wrap .ant-modal-title')
    expect(body).toMatch(/font-weight:\s*600/)
    expect(body).toMatch(/font-size:\s*15px/)
    expect(body).toMatch(/color:\s*var\(--card-page-text\)/)
  })
})

const homeSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../src/views/HomeView.vue'),
  'utf8',
)
const homeCss = homeSource.slice(homeSource.indexOf('<style scoped>'))
const indexHtml = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../index.html'),
  'utf8',
)

function ruleIn(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = source.match(new RegExp('(?:^|\\n)\\s*' + escaped + '\\s*\\{([^}]+)\\}'))
  expect(match, 'missing CSS rule for ' + selector).toBeTruthy()
  return match[1].replace(/\s+/g, ' ').trim()
}

function mediaBlock(source, query) {
  const blocks = []
  let start = source.indexOf(query)
  while (start !== -1) {
    const open = source.indexOf('{', start)
    let depth = 1
    let end = open + 1
    while (end < source.length && depth > 0) {
      if (source[end] === '{') depth += 1
      if (source[end] === '}') depth -= 1
      end += 1
    }
    blocks.push(source.slice(open + 1, end - 1))
    start = source.indexOf(query, end)
  }
  expect(blocks.length, 'missing media query ' + query).toBeGreaterThan(0)
  return blocks.join('\n')
}

describe('shared design system', () => {
  it('defines shared tokens and applies the global font stack', () => {
    const root = declarations(':root')
    for (const token of [
      '--font-sans', '--radius-sm', '--radius-md', '--radius-lg',
      '--shadow-sm', '--shadow-md', '--focus-ring', '--motion-fast',
      '--motion-base', '--ease-out', '--home-max-width', '--chrome-bg-solid',
    ]) {
      expect(root).toContain(token + ':')
    }
    expect(declarations('body')).toContain('font-family: var(--font-sans)')
    expect(declarations('body')).toContain('background: var(--page-bg)')
    const card = ruleIn(homeCss, '.home-card')
    expect(card).toContain('font: inherit')
    expect(card).toContain('border-radius: var(--radius-lg)')
    expect(card).toContain('padding: var(--space-4)')
  })

  it('defines dark chrome at the document root for teleported overlays', () => {
    const dark = declarations('html[data-theme="dark"]')
    for (const token of ['--chrome-bg:', '--chrome-text:', '--card-page-bg:', 'color-scheme: dark']) {
      expect(dark).toContain(token)
    }
    expect(declarations('.app-shell')).not.toContain('--chrome-')
    expect(declarations('.toolbar-inner')).toContain('background: var(--chrome-bg)')
    expect(declarations('.context-menu')).toContain('background: var(--chrome-bg)')
  })

  it('provides keyboard focus, reduced motion, and initial document language', () => {
    expect(css).toMatch(/:where\([^)]*\):focus-visible/)
    expect(css).toContain('outline: 2px solid var(--color-primary)')
    const reduced = mediaBlock(css, '@media (prefers-reduced-motion: reduce)')
    expect(reduced).toContain('transition-duration: 0.01ms !important')
    expect(reduced).toContain('transform: none !important')
    expect(mediaBlock(homeCss, '@media (prefers-reduced-motion: reduce)')).toContain('transition: none')
    expect(indexHtml).toContain('<html lang="zh-CN">')
    expect(ruleIn(homeCss, '.home-brand')).toContain('color: var(--home-fg')
  })
})

describe('home layout and cards', () => {
  it('uses a full-height column with aligned header, content, and footer', () => {
    const shell = ruleIn(homeCss, '.home-shell')
    expect(shell).toContain('display: flex')
    expect(shell).toContain('flex-direction: column')
    expect(shell).toContain('min-height: 100vh')
    expect(ruleIn(homeCss, '.home-main')).toContain('flex: 1 1 auto')
    expect(declarations('.home-ai-footer')).toContain('max-width: var(--home-max-width, 1440px)')
    expect(declarations('.home-ai-footer')).not.toMatch(/position:\s*(fixed|sticky)/)
    expect(homeCss).toMatch(/\.home-header,\s*\.home-main,\s*\.home-ai-footer\s*\{[^}]*padding-inline:\s*var\(--home-padding-inline\)/)
  })

  it('themes header selectors and wraps them on narrow screens', () => {
    expect(homeCss).toMatch(/\.home-select :deep\(\.ant-select-selector\)\s*\{[^}]*background:\s*var\(--chrome-bg\)/)
    const mobile = mediaBlock(homeCss, '@media (max-width: 600px)')
    expect(mobile).toMatch(/\.home-header\s*\{[^}]*flex-wrap:\s*wrap/)
    expect(mobile).toMatch(/\.home-select,\s*\.home-select-theme\s*\{[^}]*flex:\s*1 1 0/)
  })

  it('avoids per-card blur and limits hover effects to hover-capable devices', () => {
    expect(homeCss).not.toContain('backdrop-filter')
    const card = ruleIn(homeCss, '.home-card')
    expect(card).toContain('content-visibility: auto')
    expect(card).toContain('contain-intrinsic-size: auto 140px')
    const hover = mediaBlock(homeCss, '@media (hover: hover) and (pointer: fine)')
    expect(hover).toContain('.home-card:hover')
    expect(homeCss.replace(hover, '')).not.toMatch(/\.home-card:hover\s*\{\s*transform:\s*translateY/)
    expect(ruleIn(homeCss, '.home-card:active')).toContain('transform:')
    expect(ruleIn(homeCss, '.home-card:focus-visible')).toContain('outline:')
    const mobile = mediaBlock(homeCss, '@media (max-width: 600px)')
    expect(mobile).toMatch(/\.home-card-desc\s*\{[^}]*-webkit-line-clamp:\s*2/)
  })
})

describe('editor chrome polish', () => {
  it('preserves toolbar anchors and order while unifying button states', () => {
    expect(declarations('.toolbar')).toContain('left: 50%')
    expect(declarations('.toolbar')).toContain('transform: translateX(-50%)')
    const mobile = mediaBlock(css, '@media (max-width: 600px)')
    expect(mobile).toMatch(/\.toolbar\s*\{[^}]*left:\s*var\(--space-2\)/)
    expect(mobile).toMatch(/\.toolbar-inner\s*\{[^}]*flex-direction:\s*column/)
    expect(mobile).toContain('min-width: 32px')
    expect(mobile).toContain('min-height: 32px')
    expect(css).not.toMatch(/\.toolbar[^{}]*\{[^}]*(?:^|[;\s])order\s*:/)
    expect(css).not.toMatch(/flex-direction:\s*(?:row|column)-reverse/)
    expect(css).toContain('.toolbar-inner .ant-btn:not(:disabled):active')
    expect(css).toContain('.toolbar-inner .ant-btn:focus-visible')
    expect(declarations('.toolbar-group:not(:first-child)')).toContain('var(--chrome-divider)')
  })

  it('gives all three modals a consistent shell and narrow-screen bounds', () => {
    for (const name of ['settings', 'ai-prompt', 'card']) {
      const body = declarations('.' + name + '-modal-wrap .ant-modal .ant-modal-content')
      expect(body).toContain('border-radius: var(--radius-lg)')
      expect(body).toContain('border: 1px solid var(--chrome-border)')
      expect(body).toContain('box-shadow: var(--chrome-shadow)')
      expect(declarations('.' + name + '-modal-wrap .ant-modal-close:hover')).toContain('background: var(--chrome-hover)')
    }
    expect(declarations('.ai-prompt-modal-wrap .ant-modal .ant-modal-content')).toContain('background: var(--chrome-bg)')
    expect(css).toContain('.ai-prompt-modal-wrap .ant-modal-close:focus-visible')
    const mobile = mediaBlock(css, '@media (max-width: 600px)')
    expect(mobile).toMatch(/\.ai-prompt-modal-wrap \.ant-modal,[\s\S]*?max-width:\s*calc\(100vw - 32px\)/)
    expect(declarations('.builtin-ai-panel')).toContain('background: var(--chrome-hover)')
    expect(declarations('.color-input::-webkit-color-swatch')).toContain('border-radius:')
  })

  it('styles the AI sidebar, loading shell, and edge toggle', () => {
    const panel = declarations('.ai-side-panel')
    expect(panel).toContain('width: min(var(--ai-panel-width, 400px), 100vw)')
    expect(panel).not.toContain('92vw')
    expect(css).not.toContain('@media (max-width: 720px)')
    expect(declarations('#mindMapContainer')).toContain('width: 100%')
    expect(declarations('#mindMapContainer')).toContain('height: 100vh')
    const docked = mediaBlock(css, '@media (min-width: 960px)')
    expect(docked).toContain('--ai-panel-effective-width: min(var(--ai-panel-width, 400px), calc(100vw - 360px))')
    expect(docked).toContain('.app-shell.ai-panel-open #mindMapContainer.with-ai-panel')
    expect(docked).toContain('width: calc(100% - var(--ai-panel-effective-width))')
    expect(docked).toContain('left: calc((100vw - var(--ai-panel-effective-width)) / 2)')
    const toolbarDocked = docked.match(/\.app-shell\.ai-panel-open \.toolbar\s*\{([^}]+)\}/)?.[1] || ''
    const innerDocked = docked.match(/\.app-shell\.ai-panel-open \.toolbar-inner\s*\{([^}]+)\}/)?.[1] || ''
    expect(toolbarDocked).toContain('width: max-content')
    expect(toolbarDocked).toContain('max-width: calc(100vw - var(--ai-panel-effective-width) - var(--space-4) * 2)')
    expect(toolbarDocked).not.toMatch(/(?:^|\s)width:\s*calc\(/)
    expect(innerDocked).toContain('width: max-content')
    expect(innerDocked).toContain('max-width: 100%')
    expect(innerDocked).toContain('overflow-x: auto')
    expect(panel).toContain('border-left: 1px solid var(--chrome-border)')
    expect(panel).toContain('box-shadow: var(--shadow-panel)')
    expect(declarations('.ai-side-panel-loading')).toContain('background: var(--chrome-bg-solid)')
    expect(declarations('.ai-panel-edge-toggle:hover')).toContain('border-color: var(--color-primary)')
    expect(declarations('.ai-panel-edge-toggle:active')).toContain('border-color: var(--color-primary)')
    expect(css).toContain('.ai-panel-edge-toggle:focus-visible')
    expect(declarations('.ai-panel-edge-dot')).toContain('box-shadow:')
  })

  it('removes styles for retired drawers and panels', () => {
    expect(css).not.toMatch(/thinking-item|ai-side-panel-header|ai-side-panel-title|ai-side-panel-body|ai-side-panel-generate|builtin-ai-status/)
    expect(css).toContain('.builtin-ai-panel')
    expect(css).toContain('.home-ai-footer')
  })
})
