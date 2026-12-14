import DOMPurify from 'dompurify'
import { normalizeHref } from '@/utils/linkExtractor'
import type { SanitizedHtmlResult } from '@/types/email'

const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

const EXTERNAL_URL_PREFIX_RE = /^(?:https?:\/\/|\/\/)/i
const DANGEROUS_URI_RE = /^\s*(?:javascript|vbscript|data\s*:\s*text\/html):/i
const CSS_IMPORT_RE = /@import\s+(?:url\([^)]*\)|['"][^'"]*['"]|[^;]+)\s*;?/gi
const CSS_EXTERNAL_URL_RE = /url\(\s*(['"]?)\s*((?:https?:\/\/|\/\/)[^)'"]+)\s*\1\s*\)/gi
const CSS_DANGEROUS_RE = /(?:expression\s*\(|behavior\s*:|-moz-binding\s*:)/gi

const CSP_BLOCK_EXTERNAL =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data: cid:; font-src data:;"
const CSP_ALLOW_EXTERNAL =
  "default-src 'none'; style-src 'unsafe-inline'; img-src https: http: data: cid:; font-src data:;"

function isExternalResourceUrl(url: string | null | undefined): boolean {
  if (!url) return false
  return EXTERNAL_URL_PREFIX_RE.test(url.trim())
}

function sanitizeCssText(
  css: string,
  allowExternalImages: boolean,
): { css: string; blockedCount: number } {
  let blockedCount = 0

  // Always strip external @import rules because CSP forbids external stylesheets
  let cleaned = css.replace(CSS_IMPORT_RE, '')
  cleaned = cleaned.replace(CSS_DANGEROUS_RE, '')

  if (!allowExternalImages) {
    cleaned = cleaned.replace(CSS_EXTERNAL_URL_RE, () => {
      blockedCount += 1
      return 'none'
    })
  }

  return { css: cleaned, blockedCount }
}

function hasExternalSrcset(srcset: string): boolean {
  return srcset
    .split(',')
    .map((entry) => entry.trim().split(/\s+/)[0] ?? '')
    .some((candidate) => isExternalResourceUrl(candidate))
}

function buildSrcdoc(bodyHtml: string, headStyles: string, allowExternalImages: boolean): string {
  const csp = allowExternalImages ? CSP_ALLOW_EXTERNAL : CSP_BLOCK_EXTERNAL

  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
    '<base target="_blank" rel="noopener noreferrer" />',
    '<style>',
    'html, body {',
    '  margin: 0;',
    '  padding: 16px;',
    '  background: #ffffff;',
    '  color: #1f2937;',
    '  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;',
    '  font-size: 14px;',
    '  line-height: 1.6;',
    '  word-wrap: break-word;',
    '  overflow-wrap: break-word;',
    '}',
    'img { max-width: 100%; height: auto; }',
    'img[data-blocked-src] {',
    '  display: inline-block;',
    '  min-width: 24px;',
    '  min-height: 24px;',
    '  border: 1px dashed #cbd5e1;',
    '  background: #f8fafc;',
    '  border-radius: 4px;',
    '  vertical-align: middle;',
    '}',
    'pre, code { max-width: 100%; overflow-x: auto; }',
    'table { max-width: 100%; border-collapse: collapse; }',
    'a { color: #635bff; }',
    '</style>',
    headStyles,
    '</head>',
    `<body>${bodyHtml}</body>`,
    '</html>',
  ].join('\n')
}

export function sanitizeEmailHtml(
  rawHtml: string,
  allowExternalImages: boolean,
): SanitizedHtmlResult {
  if (!rawHtml || !rawHtml.trim()) {
    return {
      srcdoc: buildSrcdoc('', '', allowExternalImages),
      blockedExternalCount: 0,
    }
  }

  // Strip dangerous tags, event handlers (on*), forms, scripts, iframes, embeds, and external <link>
  const purified = DOMPurify.sanitize(rawHtml, {
    FORCE_BODY: true,
    ADD_TAGS: ['style'],
    FORBID_TAGS: [
      'script',
      'iframe',
      'object',
      'embed',
      'form',
      'base',
      'meta',
      'link',
      'applet',
    ],
    FORBID_ATTR: ['formaction'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
  })

  if (typeof DOMParser === 'undefined') {
    return {
      srcdoc: buildSrcdoc(purified, '', allowExternalImages),
      blockedExternalCount: 0,
    }
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(purified, 'text/html')

  // Defense-in-depth removal of any forbidden elements
  const forbiddenSelectors = 'script, iframe, object, embed, form, link, meta, base, applet'
  doc.querySelectorAll(forbiddenSelectors).forEach((el) => el.remove())

  let blockedExternalCount = 0

  // Sanitize <style> blocks and extract them safely
  const styleBlocks: string[] = []
  doc.querySelectorAll('style').forEach((styleEl) => {
    const rawCss = styleEl.textContent ?? ''
    const { css, blockedCount } = sanitizeCssText(rawCss, allowExternalImages)
    blockedExternalCount += blockedCount
    if (css.trim()) {
      // Prevent </style> breakout inside CSS text
      const safeCss = css.replace(/<\/style/gi, '<\\/style')
      styleBlocks.push(`<style>${safeCss}</style>`)
    }
    styleEl.remove()
  })

  // Process inline styles on all elements
  doc.querySelectorAll('[style]').forEach((el) => {
    const rawStyle = el.getAttribute('style') ?? ''
    if (!rawStyle) return
    const { css, blockedCount } = sanitizeCssText(rawStyle, allowExternalImages)
    blockedExternalCount += blockedCount
    if (css.trim()) {
      el.setAttribute('style', css)
    } else {
      el.removeAttribute('style')
    }
  })

  // Block external images (src & srcset) when external images are disabled
  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src')
    const srcset = img.getAttribute('srcset')
    let elementBlocked = false

    if (src && DANGEROUS_URI_RE.test(src)) {
      img.removeAttribute('src')
    } else if (!allowExternalImages && isExternalResourceUrl(src)) {
      img.setAttribute('data-blocked-src', src!.trim())
      img.setAttribute('src', TRANSPARENT_PIXEL)
      if (!img.getAttribute('alt')) {
        img.setAttribute('alt', '已拦截外部图片')
      }
      elementBlocked = true
    }

    if (!allowExternalImages && srcset && hasExternalSrcset(srcset)) {
      img.setAttribute('data-blocked-srcset', srcset.trim())
      img.removeAttribute('srcset')
      elementBlocked = true
    }

    if (elementBlocked) {
      blockedExternalCount += 1
    }
  })

  // Block legacy HTML background attributes pointing to external URLs
  if (!allowExternalImages) {
    doc.querySelectorAll('[background]').forEach((el) => {
      const bg = el.getAttribute('background')
      if (isExternalResourceUrl(bg)) {
        el.setAttribute('data-blocked-background', bg!.trim())
        el.removeAttribute('background')
        blockedExternalCount += 1
      }
    })
  }

  // Harden all anchor links
  doc.querySelectorAll('a[href]').forEach((anchor) => {
    const href = normalizeHref(anchor.getAttribute('href') ?? '')
    if (!href) {
      anchor.removeAttribute('href')
      return
    }
    anchor.setAttribute('href', href)
    anchor.setAttribute('target', '_blank')
    anchor.setAttribute('rel', 'noopener noreferrer')
  })

  const bodyHtml = doc.body?.innerHTML ?? ''
  const headStyles = styleBlocks.join('\n')

  return {
    srcdoc: buildSrcdoc(bodyHtml, headStyles, allowExternalImages),
    blockedExternalCount,
  }
}
