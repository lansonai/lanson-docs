import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../', import.meta.url))

function markdownFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name)
    return entry.isDirectory() ? markdownFiles(path) : entry.name.endsWith('.md') ? [path] : []
  })
}

describe('documentation structure', () => {
  it('lets the page template own the only top-level title, without changing code comments', () => {
    for (const file of markdownFiles(resolve(root, 'content/docs'))) {
      const body = readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '')
      const prose = body.replace(/```[^\n]*\n[\s\S]*?```/g, '')
      expect(prose, file).not.toMatch(/^# /m)
    }
  })

  it('places the six AI-Native Transcription pages in their own group before Start', () => {
    const aiNativeTitles = markdownFiles(resolve(root, 'content/docs/0.ai-native-transcription'))
      .sort()
      .map(file => readFileSync(file, 'utf8').match(/^title: (.+)$/m)?.[1])
    expect(aiNativeTitles).toEqual([
      'What is AI-native Transcription',
      'StableStream™',
      'Context-aware Refinement',
      'Conversation Context',
      'LiveFinal™',
      'AI-ready Transcripts',
    ])
  })

  it('keeps the AI-Native Transcription landing page on the current terminology', () => {
    const index = readFileSync(resolve(root, 'content/docs/0.ai-native-transcription/1.index.md'), 'utf8')
    expect(index).toMatch(/^description: .*AI reasoning/m)
    for (const file of [...markdownFiles(resolve(root, 'content/docs')), resolve(root, 'pages/index.vue'), resolve(root, 'public/llms.txt')])
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/\bAI-reviewed\b|\bVoice Content Layer\b/i)
  })

  it('keeps no "overview" wording anywhere in docs titles, headings, or AI docs', () => {
    const sources = [...markdownFiles(resolve(root, 'content/docs')), resolve(root, 'public/llms.txt')]
    for (const file of sources) {
      const body = readFileSync(file, 'utf8')
      const title = body.match(/^title: (.+)$/m)?.[1] ?? ''
      expect(title.toLowerCase(), `${file} title`).not.toContain('overview')
      const prose = body.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/```[^\n]*\n[\s\S]*?```/g, '')
      expect(prose, `${file} headings`).not.toMatch(/^## .*overview/im)
    }
  })

  it('keeps only the four requested Start pages', () => {
    const titles = markdownFiles(resolve(root, 'content/docs/1.start'))
      .sort()
      .map(file => readFileSync(file, 'utf8').match(/^title: (.+)$/m)?.[1])
    expect(titles).toEqual(['Get started with Lanson Live API', 'Authentication', 'Choose an API', 'Pricing'])
    const aiDocs = readFileSync(resolve(root, 'public/llms.txt'), 'utf8')
    expect(aiDocs).not.toContain('[Overview](/docs/start)')
    expect(aiDocs).not.toContain('[SDKs]')
  })

  it('retains redirect definitions for bookmarked Start and SDK URLs', () => {
    const config = readFileSync(resolve(root, 'nuxt.config.ts'), 'utf8')
    expect(config).toMatch(/'\/docs\/start': \{ redirect: \{ to: '\/docs\/start\/quickstart', statusCode: 301 \}/)
    expect(config).toMatch(/'\/docs\/start\/sdks': \{ redirect: \{ to: '\/docs\/start\/quickstart', statusCode: 301 \}/)
  })

  it('closes the pricing component block before following Markdown sections', () => {
    const page = readFileSync(resolve(root, 'content/docs/1.start/6.pricing.md'), 'utf8')
    expect(page).toContain('::api-pricing\n::')
    expect(page.indexOf('::api-pricing\n::')).toBeLessThan(page.indexOf('## Credits, balance, and top-ups'))
    expect(page).not.toContain('<ApiPricing />')
  })

  it('keeps References and duplicate Concepts out of the Docs sidebar, without breaking routes', () => {
    const hidden = readFileSync(resolve(root, 'lib/docs-sidebar.ts'), 'utf8')
    expect(hidden).toContain(`'/docs/concepts/stablestream'`)
    expect(hidden).toContain(`'/docs/concepts/livefinal'`)
    expect(hidden).toContain(`'/docs/concepts/context-aware-processing'`)
    const sidebar = readFileSync(resolve(root, 'components/DocsSidebar.vue'), 'utf8')
    expect(sidebar).toContain('HIDDEN_DOC_SECTIONS')
    expect(sidebar).toContain('HIDDEN_DOC_PAGES')
    const mobile = readFileSync(resolve(root, 'components/MobileNav.vue'), 'utf8')
    expect(mobile).toContain('HIDDEN_DOC_SECTIONS')
    expect(mobile).toContain('HIDDEN_DOC_PAGES')
    const config = readFileSync(resolve(root, 'nuxt.config.ts'), 'utf8')
    expect(config).toContain(`'/docs/concepts/stablestream': { redirect: { to: '/docs/ai-native-transcription/stablestream', statusCode: 301 } }`)
    expect(config).toContain(`'/docs/concepts/livefinal': { redirect: { to: '/docs/ai-native-transcription/livefinal', statusCode: 301 } }`)
    expect(config).toContain(`'/docs/concepts/context-aware-processing': { redirect: { to: '/docs/ai-native-transcription/context-aware-refinement', statusCode: 301 } }`)
  })

  it('keeps Markdown and AI documentation links on existing routes', () => {
    const docs = resolve(root, 'content')
    const files = markdownFiles(resolve(docs, 'docs'))
    const routes = new Set(files.map((file) => {
      const route = file.slice(docs.length).replaceAll('\\', '/').replace(/\/(\d+)\./g, '/').replace(/\.md$/, '')
      return route.replace(/\/index$/, '')
    }))
    const sources = [...files, resolve(root, 'public/llms.txt')]
    for (const file of sources) {
      for (const match of readFileSync(file, 'utf8').matchAll(/\]\((\/docs[^\s)#?]*)/g))
        expect(routes.has(match[1]!), `${file}: ${match[1]}`).toBe(true)
    }
  })

  it('prevents SEO regressions: surround excludes hidden redirects, /docs redirects cleanly, unique API reference title, and canonical www links', () => {
    const slugPage = readFileSync(resolve(root, 'pages/docs/[...slug].vue'), 'utf8')
    expect(slugPage).toContain('HIDDEN_DOC_PAGES')
    expect(slugPage).toContain(`.where('path', 'NOT IN', HIDDEN_DOC_PAGES)`)

    const config = readFileSync(resolve(root, 'nuxt.config.ts'), 'utf8')
    expect(config).toMatch(/'\/docs': \{ redirect: \{ to: '\/docs\/ai-native-transcription', statusCode: 301 \} \}/)
    expect(config).toContain(`exclude: ['/api/**', '/raw/**', '/docs']`)

    const sitemapSource = readFileSync(resolve(root, 'server/api/__sitemap__/urls.ts'), 'utf8')
    expect(sitemapSource).toContain('HIDDEN_DOC_PAGES')

    const apiIndex = readFileSync(resolve(root, 'content/docs/6.api-reference/1.index.md'), 'utf8')
    expect(apiIndex).toMatch(/^title: Lanson Live API Reference$/m)

    const pricing = readFileSync(resolve(root, 'content/docs/1.start/6.pricing.md'), 'utf8')
    expect(pricing).not.toContain('https://lansonai.com/')
  })

  it('uses Figtree as the default sans/heading font and loads it globally via @nuxt/fonts', () => {
    const fontsCss = readFileSync(resolve(root, 'assets/css/fonts.css'), 'utf8')
    expect(fontsCss).toContain('--font-sans: "Figtree"')
    expect(fontsCss).toContain('--font-heading: "Figtree"')

    const config = readFileSync(resolve(root, 'nuxt.config.ts'), 'utf8')
    expect(config).toContain(`{ name: 'Figtree', weights: [400, 500, 600, 700], global: true }`)

    const og = readFileSync(resolve(root, 'components/OgImage/Custom.takumi.vue'), 'utf8')
    expect(og).toContain(`fontFamily: 'Figtree'`)
  })
})
