import type { EmailItem, ExtractedLink } from '@/types/email'

type LinkEmailInput = Pick<EmailItem, 'html' | 'text' | '_derivedText'>

const SKIPPED_HREF_RE = /^(?:#|javascript:|vbscript:|data:|blob:|about:)/i
const TEXT_URL_RE = /https?:\/\/[^\s<>"'()[\]{}]+/gi
const TRAILING_PUNCT_RE = /[.,;!?)\]}。，；！？）】'"`]+$/

function normalizeHref(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || SKIPPED_HREF_RE.test(trimmed)) {
    return null
  }
  return trimmed
}

function cleanTextUrl(raw: string): string {
  return raw.trim().replace(TRAILING_PUNCT_RE, '')
}

export function extractLinksFromEmail(email: LinkEmailInput | null | undefined): ExtractedLink[] {
  if (!email) return []

  const results: ExtractedLink[] = []
  const seen = new Map<string, number>()

  const addLink = (rawHref: string, rawLabel?: string): void => {
    const href = normalizeHref(rawHref)
    if (!href) return

    const label = (rawLabel ?? '').replace(/\s+/g, ' ').trim() || href
    const existingIndex = seen.get(href)
    if (existingIndex !== undefined) {
      // Upgrade label if previously only raw URL and now we have a human-readable label
      if (results[existingIndex].label === href && label !== href) {
        results[existingIndex] = { href, label }
      }
      return
    }

    seen.set(href, results.length)
    results.push({ href, label })
  }

  // 1. Parse HTML <a href="..."> elements
  if (email.html && email.html.trim() && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser()
      const doc = parser.parseFromString(email.html, 'text/html')
      doc.querySelectorAll('a[href]').forEach((anchor) => {
        const href = anchor.getAttribute('href') ?? ''
        const textLabel =
          anchor.textContent?.trim() ||
          anchor.getAttribute('title')?.trim() ||
          anchor.getAttribute('aria-label')?.trim() ||
          ''
        addLink(href, textLabel)
      })
    } catch {
      // Ignore DOMParser errors and fall through to text scanning
    }
  }

  // 2. Scan plain text (or derived text) for http(s) URLs
  const textCandidates = [email.text, email._derivedText].filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0,
  )

  for (const text of textCandidates) {
    TEXT_URL_RE.lastIndex = 0
    let match: RegExpExecArray | null = TEXT_URL_RE.exec(text)
    while (match !== null) {
      const cleaned = cleanTextUrl(match[0])
      if (cleaned) {
        addLink(cleaned, cleaned)
      }
      match = TEXT_URL_RE.exec(text)
    }
  }

  return results
}
