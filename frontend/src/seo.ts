import seoData from './seo-routes.json'
import type { NavTab, QRType } from './types'

export interface FAQItem {
  q: string
  a: string
}

export interface CoreRouteMeta {
  path: string
  tab: NavTab
  priority: string
  changefreq: string
  title: string
  description: string
  h1: string
  lead: string
}

export interface TypeRouteMeta {
  type: QRType
  path: string
  title: string
  description: string
  h1: string
  lead: string
  faq: FAQItem[]
}

export const SITE_URL = seoData.siteUrl
export const SITE_NAME = seoData.siteName
export const OG_IMAGE_URL = seoData.ogImage

export const CORE_ROUTES = seoData.coreRoutes as CoreRouteMeta[]
export const TYPE_ROUTES = seoData.typeRoutes as TypeRouteMeta[]

const TYPE_ROUTE_BY_TYPE = new Map<QRType, TypeRouteMeta>(TYPE_ROUTES.map((r) => [r.type, r]))
const TYPE_ROUTE_BY_PATH = new Map<string, TypeRouteMeta>(TYPE_ROUTES.map((r) => [r.path, r]))
const CORE_ROUTE_BY_TAB = new Map<NavTab, CoreRouteMeta>(CORE_ROUTES.map((r) => [r.tab, r]))

export function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

export function routeForType(type: QRType): TypeRouteMeta | undefined {
  return TYPE_ROUTE_BY_TYPE.get(type)
}

export function pathForType(type: QRType): string {
  return TYPE_ROUTE_BY_TYPE.get(type)?.path ?? '/create'
}

export function typeFromPath(pathname: string): QRType | null {
  return TYPE_ROUTE_BY_PATH.get(normalizePath(pathname))?.type ?? null
}

export function resolveRoute(pathname: string): { tab: NavTab; qrType: QRType | null } {
  const clean = normalizePath(pathname)
  const typeMatch = TYPE_ROUTE_BY_PATH.get(clean)
  if (typeMatch) {
    return { tab: 'create', qrType: typeMatch.type }
  }
  if (clean === '/create') return { tab: 'create', qrType: null }
  if (clean === '/about') return { tab: 'about', qrType: null }
  return { tab: 'home', qrType: null }
}

export function getMetaForView(tab: NavTab, pathname: string, qrType: QRType): {
  title: string
  description: string
  canonical: string
  typeRoute: TypeRouteMeta | null
} {
  const clean = normalizePath(pathname)
  if (tab === 'create') {
    const matched = TYPE_ROUTE_BY_PATH.get(clean)
    if (matched) {
      return {
        title: matched.title,
        description: matched.description,
        canonical: `${SITE_URL}${matched.path}`,
        typeRoute: matched,
      }
    }
    const base = CORE_ROUTE_BY_TAB.get('create')!
    return {
      title: base.title,
      description: base.description,
      canonical: `${SITE_URL}/create`,
      typeRoute: TYPE_ROUTE_BY_TYPE.get(qrType) ?? null,
    }
  }

  const core = CORE_ROUTE_BY_TAB.get(tab) ?? CORE_ROUTES[0]
  return {
    title: core.title,
    description: core.description,
    canonical: `${SITE_URL}${core.path === '/' ? '/' : core.path}`,
    typeRoute: null,
  }
}

export function syncDocumentHead(title: string, description: string, canonical: string): void {
  document.title = title

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector)
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute(attr, key)
      document.head.appendChild(el)
    }
    el.setAttribute('content', content)
  }

  setMeta('meta[name="description"]', 'name', 'description', description)
  setMeta('meta[property="og:title"]', 'property', 'og:title', title)
  setMeta('meta[property="og:description"]', 'property', 'og:description', description)
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonical)
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title)
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description)

  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', canonical)
}
