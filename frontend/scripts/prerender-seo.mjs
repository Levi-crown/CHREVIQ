import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '..')
const distDir = path.join(frontendDir, 'dist')
const publicDir = path.join(frontendDir, 'public')

const seoData = JSON.parse(
  fs.readFileSync(path.join(frontendDir, 'src', 'seo-routes.json'), 'utf8'),
)

const templatePath = path.join(distDir, 'index.html')
if (!fs.existsSync(templatePath)) {
  throw new Error(`Missing built index.html at ${templatePath}`)
}
const baseTemplate = fs.readFileSync(templatePath, 'utf8')

const license = fs.readFileSync(path.join(frontendDir, '..', 'LICENSE'), 'utf8')
const appSource = fs.readFileSync(path.join(frontendDir, 'src', 'App.tsx'), 'utf8')
if (!license.includes('Levi Crown') || !appSource.includes('https://github.com/Levi-crown/CHREVIQ')) {
  throw new Error('The CHREVIQ credit is missing. Keep the LICENSE and the link to github.com/Levi-crown/CHREVIQ.')
}

const SITE_URL = seoData.siteUrl.replace(/\/$/, '')
const TODAY = new Date().toISOString().slice(0, 10)

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function buildJsonLd(route) {
  const canonical = `${SITE_URL}${route.path === '/' ? '/' : route.path}`
  const graph = [
    {
      '@type': 'WebApplication',
      name: route.path === '/' ? 'CHREVIQ' : route.h1,
      url: canonical,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: route.description,
      image: seoData.ogImage,
      author: {
        '@type': 'Person',
        name: seoData.developer.name,
        url: seoData.developer.url,
      },
    },
  ]

  if (route.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CHREVIQ', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: route.h1, item: canonical },
      ],
    })
  }

  const faqs =
    route.faq && route.faq.length > 0
      ? route.faq
      : route.path === '/'
        ? [
            {
              q: 'Do CHREVIQ QR codes expire?',
              a: 'No. Standard QR codes write your link, Wi-Fi password, contact or text directly into the QR pattern with no paid redirect server, so printed codes keep scanning forever.',
            },
            {
              q: 'Is CHREVIQ really free without an account?',
              a: 'Yes. All 20 QR code types, custom colors, logo placement, and PNG/SVG downloads are free with no sign-up, no watermarks and no scan tracking.',
            },
            {
              q: 'Can I add a logo and download print-ready SVG files?',
              a: 'Yes. Upload a square or circular logo in the center (CHREVIQ automatically raises error correction to 30%) and export crisp SVG vectors or high-resolution PNGs.',
            },
          ]
        : []

  if (faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    })
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
}

function buildFallbackBody(route) {
  const navLinks = seoData.typeRoutes
    .map((t) => `<li><a href="${escapeHtml(t.path)}">${escapeHtml(t.h1)}</a></li>`)
    .join('')

  const faqHtml =
    route.faq && route.faq.length > 0
      ? `<section aria-label="Frequently asked questions"><h2>Frequently asked questions</h2><dl>${route.faq
          .map((item) => `<dt>${escapeHtml(item.q)}</dt><dd>${escapeHtml(item.a)}</dd>`)
          .join('')}</dl></section>`
      : ''

  return `<main style="max-width:760px;margin:48px auto;padding:0 20px;font-family:Outfit,system-ui,sans-serif;color:#1d1a1f">
<header><nav aria-label="Primary"><a href="/">CHREVIQ</a> · <a href="/create">QR Code Generator</a> · <a href="/about">About</a></nav></header>
<h1>${escapeHtml(route.h1)}</h1>
<p>${escapeHtml(route.lead)}</p>
<p>${escapeHtml(route.description)}</p>
${faqHtml}
<section aria-label="Supported QR code generators"><h2>20 Free Static QR Code Generators</h2><ul>${navLinks}</ul></section>
</main>`
}

function renderHtml(route) {
  const canonical = `${SITE_URL}${route.path === '/' ? '/' : route.path}`
  const titleEsc = escapeHtml(route.title)
  const descEsc = escapeHtml(route.description)
  const urlEsc = escapeHtml(canonical)
  const jsonLd = buildJsonLd(route).replaceAll('</script', '<\\/script')

  let html = baseTemplate
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleEsc}</title>`)
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${descEsc}" />`,
  )
  html = html.replace(
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${urlEsc}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${urlEsc}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${titleEsc}" />`,
  )
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${descEsc}" />`,
  )
  html = html.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${titleEsc}" />`,
  )
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${descEsc}" />`,
  )
  html = html.replace(
    /<script\s+type="application\/ld\+json"\s+id="chreviq-ld-json">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" id="chreviq-ld-json">${jsonLd}</script>`,
  )
  html = html.replace('<div id="root"></div>', `<div id="root">${buildFallbackBody(route)}</div>`)
  return html
}

const allRoutes = [
  ...seoData.coreRoutes,
  ...seoData.typeRoutes.map((t) => ({
    ...t,
    priority: '0.8',
    changefreq: 'monthly',
  })),
]

for (const route of allRoutes) {
  const rendered = renderHtml(route)
  if (route.path === '/') {
    fs.writeFileSync(path.join(distDir, 'index.html'), rendered, 'utf8')
  } else {
    const slugDir = path.join(distDir, route.path.replace(/^\//, ''))
    fs.mkdirSync(slugDir, { recursive: true })
    fs.writeFileSync(path.join(slugDir, 'index.html'), rendered, 'utf8')
  }
}

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allRoutes
  .map(
    (route) => `  <url>
    <loc>${SITE_URL}${route.path === '/' ? '/' : route.path}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`

fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8')
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8')

console.log(`[prerender-seo] Generated ${allRoutes.length} static SEO pages and sitemap.xml`)
