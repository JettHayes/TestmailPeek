import { sanitizeEmailHtml } from '@/utils/sanitizeHtml'
import type { EmailItem } from '@/types/email'
import { formatAddressList, formatFullDate, htmlToPlainText } from '@/utils/formatters'

function buildSafeFilename(email: EmailItem, ext: string): string {
  const baseSubject = (email.subject || 'email')
    .trim()
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .replace(/\s+/g, '-')
    .slice(0, 60)
  const shortId = (email.id || 'item').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12)
  const prefix = baseSubject || 'email'
  return `${prefix}-${shortId}.${ext}`
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return

  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 1000)
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function exportEmailAsHtml(email: EmailItem): void {
  const filename = buildSafeFilename(email, 'html')

  if (email.html && email.html.trim()) {
    triggerDownload(filename, sanitizeEmailHtml(email.html, false).srcdoc, 'text/html')
    return
  }

  const plainBody = email.text ?? email._derivedText ?? ''
  const fallbackHtml = [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8" />',
    `<title>${escapeHtml(email.subject || 'Email')}</title>`,
    '</head>',
    '<body>',
    `<pre style="white-space: pre-wrap; font-family: monospace;">${escapeHtml(plainBody)}</pre>`,
    '</body>',
    '</html>',
  ].join('\n')

  triggerDownload(filename, fallbackHtml, 'text/html')
}

export function exportEmailAsTxt(email: EmailItem): void {
  const filename = buildSafeFilename(email, 'txt')
  const fromText = formatAddressList(email.from, email.from_parsed) || '-'
  const toText = formatAddressList(email.to, email.to_parsed) || '-'
  const ccText = formatAddressList(email.cc, email.cc_parsed)
  const dateText = formatFullDate(email.timestamp || email.date)
  const body =
    (email.text && email.text.trim()) ||
    (email._derivedText && email._derivedText.trim()) ||
    (email.html ? htmlToPlainText(email.html) : '')

  const lines = [
    `Subject: ${email.subject || '(无主题)'}`,
    `From: ${fromText}`,
    `To: ${toText}`,
  ]
  if (ccText) lines.push(`Cc: ${ccText}`)
  if (email.tag) lines.push(`Tag: ${email.tag}`)
  lines.push(`Date: ${dateText}`)
  lines.push('', '----------------------------------------', '', body)

  triggerDownload(filename, lines.join('\n'), 'text/plain')
}

export function exportEmailAsJson(email: EmailItem): void {
  const filename = buildSafeFilename(email, 'json')

  // Strip client-side internal metadata and guarantee no API key can ever be exported
  const { _derivedText, _otp, _detailLoaded, ...publicFields } = email
  void _derivedText
  void _otp
  void _detailLoaded

  const safeRecord: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(publicFields)) {
    if (key.toLowerCase() === 'apikey' || key.toLowerCase() === 'api_key') {
      continue
    }
    safeRecord[key] = value
  }

  triggerDownload(filename, JSON.stringify(safeRecord, null, 2), 'application/json')
}
