import type { EmailItem, ParsedAddress } from '@/types/email'

const BLOCK_BREAK_TAGS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'BR',
  'DD',
  'DIV',
  'DL',
  'DT',
  'FIELDSET',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'FORM',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HR',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'TR',
  'UL',
])

const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'META'])

function parseTimestampMs(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === '') {
    return null
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    // Convert Unix seconds to milliseconds when needed
    return value > 0 && value < 1e11 ? Math.round(value * 1000) : Math.round(value)
  }
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed)
    return parseTimestampMs(num)
  }
  const parsed = Date.parse(trimmed)
  return Number.isNaN(parsed) ? null : parsed
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function htmlToPlainText(html: string): string {
  if (!html || !html.trim()) return ''

  if (typeof document !== 'undefined') {
    try {
      // Template content stays inert while deriving text from an untrusted message.
      const template = document.createElement('template')
      template.innerHTML = html
      const chunks: string[] = []

      const walk = (node: Node): void => {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent ?? ''
          if (text) chunks.push(text)
          return
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return

        const el = node as Element
        const tag = el.tagName.toUpperCase()
        if (IGNORED_TAGS.has(tag)) return

        if (tag === 'BR' || tag === 'HR') {
          chunks.push('\n')
          return
        }

        const isBlock = BLOCK_BREAK_TAGS.has(tag)
        if (isBlock) chunks.push('\n')

        for (let i = 0; i < el.childNodes.length; i += 1) {
          walk(el.childNodes[i])
        }

        if (isBlock) chunks.push('\n')
        if (tag === 'TD' || tag === 'TH') chunks.push(' ')
      }

      template.content.childNodes.forEach(walk)

      return chunks
        .join('')
        .replace(/\u00A0/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    } catch {
      // Fallback to regex stripping below
    }
  }

  return html
    .replace(/<(script|style|noscript|template)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function formatSenderName(email: Pick<EmailItem, 'from' | 'from_parsed'>): string {
  const firstParsed = email.from_parsed?.[0]
  if (firstParsed) {
    const cleanName = firstParsed.name?.trim().replace(/^["']|["']$/g, '')
    if (cleanName) return cleanName
    if (firstParsed.address?.trim()) return firstParsed.address.trim()
  }

  const raw = (email.from ?? '').trim()
  if (!raw) return '未知发件人'

  const match = raw.match(/^(?:"([^"]+)"|'([^']+)'|([^<]+?))\s*<([^>]+)>$/)
  if (match) {
    const displayName = (match[1] ?? match[2] ?? match[3] ?? '').trim()
    if (displayName) return displayName
    const address = (match[4] ?? '').trim()
    if (address) return address
  }

  return raw.replace(/^<|>$/g, '').trim() || '未知发件人'
}

export function formatAddressList(raw?: string, parsed?: ParsedAddress[]): string {
  if (parsed && parsed.length > 0) {
    const formatted = parsed
      .map((item) => {
        const address = item.address?.trim() ?? ''
        const name = item.name?.trim().replace(/^["']|["']$/g, '') ?? ''
        if (name && address) return `${name} <${address}>`
        return name || address
      })
      .filter(Boolean)
    if (formatted.length > 0) {
      return formatted.join(', ')
    }
  }
  return (raw ?? '').trim()
}

export function formatRelativeTime(value: string | number | undefined): string {
  const ms = parseTimestampMs(value)
  if (ms === null) return '-'

  const now = Date.now()
  const diffSec = Math.floor((now - ms) / 1000)

  if (diffSec < 0) {
    const d = new Date(ms)
    return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  }

  if (diffSec < 45) return '刚刚'
  if (diffSec < 3600) {
    const mins = Math.max(1, Math.floor(diffSec / 60))
    return `${mins} 分钟前`
  }
  if (diffSec < 86400) {
    const hours = Math.floor(diffSec / 3600)
    return `${hours} 小时前`
  }
  if (diffSec < 86400 * 7) {
    const days = Math.floor(diffSec / 86400)
    return `${days} 天前`
  }

  const date = new Date(ms)
  const currentYear = new Date(now).getFullYear()
  if (date.getFullYear() === currentYear) {
    return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function formatFullDate(value: string | number | undefined): string {
  const ms = parseTimestampMs(value)
  if (ms === null) return '-'

  const d = new Date(ms)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

export function formatFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 B'
  }
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let size = bytes
  let idx = 0
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024
    idx += 1
  }
  const formatted = idx === 0 ? String(Math.round(size)) : size.toFixed(size >= 100 ? 0 : 1)
  return `${formatted} ${units[idx]}`
}

export function getMailSnippet(email: EmailItem): string {
  const source =
    (email.text && email.text.trim()) ||
    (email._derivedText && email._derivedText.trim()) ||
    (email.html ? htmlToPlainText(email.html) : '')

  const normalized = source.replace(/\s+/g, ' ').trim()
  if (!normalized) return '（无正文摘要）'
  if (normalized.length <= 140) return normalized
  return `${normalized.slice(0, 140).trimEnd()}…`
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false

  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fallback to execCommand below
    }
  }

  if (typeof document === 'undefined') return false

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '-9999px'
  textarea.style.left = '-9999px'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)

  try {
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(textarea)
  }
}
