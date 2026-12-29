import { queryCollection } from '@nuxt/content/server'

const BASE_URL = 'https://docs.lansonai.com'

export default defineEventHandler(async (event) => {
  const pages = await queryCollection(event, 'content').all()

  const docs = pages
    .filter((page) => {
      const path = typeof page.path === 'string' ? page.path : ''
      return path.startsWith('/docs') && !path.startsWith('/docs/z.archive') && typeof page.rawbody === 'string' && page.rawbody.trim().length > 0
    })
    .sort((a, b) => String(a.path).localeCompare(String(b.path)))

  const header = [
    '# Lanson Live API — Full Documentation (llms-full.txt)',
    '',
    `> Source: ${BASE_URL}/llms.txt`,
    `> OpenAPI spec (Recorded API): https://audio.lansonai.com/openapi.json`,
    `> Pricing JSON: https://audio.lansonai.com/v1/pricing`,
    `> Pages included: ${docs.length}`,
    '',
  ].join('\n')

  const body = docs
    .map((page) => {
      const canonical = `${BASE_URL}${page.path}`
      const rawUrl = `${BASE_URL}/raw${page.path}.md`
      const title = page.title || page.path
      return [
        '---',
        `# ${title}`,
        `Canonical: ${canonical}`,
        `Raw Markdown: ${rawUrl}`,
        '',
        String(page.rawbody).trim(),
        '',
      ].join('\n')
    })
    .join('\n')

  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=3600')

  return `${header}\n${body}`
})
