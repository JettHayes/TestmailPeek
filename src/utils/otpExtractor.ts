import type { EmailItem } from '@/types/email'
import { htmlToPlainText } from '@/utils/formatters'

type OtpEmailInput = Pick<EmailItem, 'subject' | 'text' | 'html' | '_derivedText'>

const OTP_KEYWORD_PATTERN =
  '(?:验证码|校验码|动态码|安全码|一次性密码|登录码|确认码|认证码|激活码|verification\\s+code|security\\s+code|passcode|one-time\\s+(?:code|password|passcode|pin)|otp(?:\\s+code)?|auth(?:entication)?\\s+code|login\\s+code|confirm(?:ation)?\\s+code|2fa\\s+code|pin(?:\\s+code)?)'

const HAS_OTP_KEYWORD_RE = new RegExp(OTP_KEYWORD_PATTERN, 'i')

// Direct preceding keyword -> numeric 4-8 digits OR uppercase 6-char alphanumeric (must contain letter + digit)
const KEYWORD_BEFORE_CODE_RE = new RegExp(
  `${OTP_KEYWORD_PATTERN}(?:\\s*(?:为|是|如下|is|code\\s*is))?\\s*[:：\\-—=]?\\s*[【\\[\\(（"'\`*\\s]{0,6}(?:(\\d{4,8})|((?=[A-Za-z0-9]{6}(?![A-Za-z0-9]))(?=[A-Za-z0-9]*\\d)(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{6}))(?![A-Za-z0-9])`,
  'gi',
)

const STRICT_UPPER_ALNUM_6_RE = /^(?=[A-Z0-9]{6}$)(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6}$/

// Code immediately followed by OTP keyword (e.g., "847291 是您的验证码" or "847291 is your verification code")
const CODE_BEFORE_KEYWORD_RE = new RegExp(
  `(?<![A-Za-z0-9#.$€£¥￥+-])(\\d{4,8})(?![A-Za-z0-9])\\s*(?:[】\\]\\)）"'\`*]\\s*)?(?:是|为|is)\\s*(?:您(?:的|本次)?|your|the)?\\s*${OTP_KEYWORD_PATTERN}`,
  'gi',
)

// Standalone 4-8 digit numbers when email already contains an OTP keyword
const STANDALONE_DIGITS_RE = /(?<![A-Za-z0-9#$€£¥￥+:/_-])(?<!\d\.)(\d{4,8})(?![A-Za-z0-9/_-]|\.\d)/g

const YEAR_RE = /^20[23]\d$/

function isLikelyFalsePositive(
  code: string,
  text: string,
  codeStart: number,
  strictStandalone: boolean,
): boolean {
  const codeEnd = codeStart + code.length
  const before = text.slice(Math.max(0, codeStart - 24), codeStart)
  const after = text.slice(codeEnd, Math.min(text.length, codeEnd + 24))
  const immediateBefore = codeStart > 0 ? text[codeStart - 1] : ''
  const immediateAfter = codeEnd < text.length ? text[codeEnd] : ''

  // Order / ticket / hex color prefix like #12345 or Order #12345
  if (immediateBefore === '#') return true
  if (/(?:order|invoice|ticket|issue|pr|订单|单号|编号)\s*#?\s*$/i.test(before)) return true

  // Currency amounts ($2999, ¥1000, 1000.00, 5000 USD)
  if (/[$€£¥￥]\s*$/.test(before)) return true
  if (/^\s*(?:\.\d{1,2}\b|元|美元|人民币|usd|cny|rmb|eur|gbp)\b/i.test(after)) return true
  if (/\b(?:usd|cny|rmb|eur|gbp)\s*$/i.test(before)) return true

  // IP address segments (192.168.1.1) or decimals
  if (/\d\.$/.test(before) || /^\.\d/.test(after)) return true
  if (/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.$/.test(before)) return true

  // Dates (2026-12-13, 2026/12/13, 2026年12月)
  if (/^\s*[-/年]\s*\d{1,2}(?:\s*[-/月]\s*\d{1,2})?/.test(after)) return true
  if (/\d{1,4}\s*[-/]\s*$/.test(before)) return true

  // Phone numbers (+86 13800138000, 400-800-1234, tel: ...)
  if (immediateBefore === '+' || immediateBefore === '-' || immediateAfter === '-') {
    if (/(?:\+\d{1,3}\s*|\b\d{3,4}-)$/.test(before) || /^-\d{3,4}\b/.test(after)) {
      return true
    }
  }
  if (/(?:tel|phone|call|mobile|客服|电话|热线)\s*[:：]?\s*$/i.test(before)) return true

  // Inside URL path/query or email address
  if (/https?:\/\/\S*$/i.test(before) || /@[^\s]*$/.test(before) || /^[^\s]*@/.test(after)) {
    return true
  }

  // CSS/unit suffixes (e.g. 1200px, 1000ms)
  if (/^(?:px|em|rem|ms|kb|mb|gb|%)\b/i.test(after)) return true

  // Standalone years 2020-2039 when not directly anchored by OTP keyword
  if (strictStandalone && YEAR_RE.test(code)) {
    return true
  }

  return false
}

function searchSourceForOtp(source: string): string | null {
  if (!source || !source.trim()) return null

  // Tier 1: Explicit OTP keyword directly preceding 4-8 digit numeric or 6-char uppercase alphanumeric code
  KEYWORD_BEFORE_CODE_RE.lastIndex = 0
  let match: RegExpExecArray | null = KEYWORD_BEFORE_CODE_RE.exec(source)
  while (match !== null) {
    const numericCode = match[1]
    const alnumCode = match[2]
    const code = numericCode ?? (alnumCode && STRICT_UPPER_ALNUM_6_RE.test(alnumCode) ? alnumCode : undefined)
    if (code) {
      const codeOffset = match[0].lastIndexOf(code)
      const codeStart = match.index + Math.max(0, codeOffset)
      if (!isLikelyFalsePositive(code, source, codeStart, false)) {
        return code
      }
    }
    match = KEYWORD_BEFORE_CODE_RE.exec(source)
  }

  // Tier 2: Numeric code immediately followed by explicit OTP keyword
  CODE_BEFORE_KEYWORD_RE.lastIndex = 0
  match = CODE_BEFORE_KEYWORD_RE.exec(source)
  while (match !== null) {
    const code = match[1]
    if (code) {
      const codeOffset = match[0].indexOf(code)
      const codeStart = match.index + Math.max(0, codeOffset)
      if (!isLikelyFalsePositive(code, source, codeStart, false)) {
        return code
      }
    }
    match = CODE_BEFORE_KEYWORD_RE.exec(source)
  }

  return null
}

function searchStandaloneFallback(source: string): string | null {
  const candidates: Array<{ code: string; score: number }> = []
  STANDALONE_DIGITS_RE.lastIndex = 0
  let match: RegExpExecArray | null = STANDALONE_DIGITS_RE.exec(source)

  while (match !== null) {
    const code = match[1]
    const codeStart = match.index
    if (code && !isLikelyFalsePositive(code, source, codeStart, true)) {
      // Prefer 6-digit codes, then 4/5/7/8 digits
      const score = code.length === 6 ? 3 : code.length === 4 ? 2 : 1
      candidates.push({ code, score })
    }
    match = STANDALONE_DIGITS_RE.exec(source)
  }

  if (candidates.length === 0) return null
  candidates.sort((a, b) => b.score - a.score)
  return candidates[0].code
}

export function extractOtpCode(email: OtpEmailInput | null | undefined): string | null {
  if (!email) return null

  const subject = (email.subject ?? '').trim()
  const plainText = (email.text ?? '').trim()
  const htmlText =
    (email._derivedText && email._derivedText.trim()) ||
    (email.html ? htmlToPlainText(email.html) : '')

  const sources = [subject, plainText, htmlText].filter(Boolean)
  if (sources.length === 0) return null

  // Check each source in priority order with direct keyword patterns
  for (const source of sources) {
    const directHit = searchSourceForOtp(source)
    if (directHit) return directHit
  }

  // Tier 3: Only if the email explicitly mentions an OTP keyword anywhere, allow standalone 4-8 digit fallback
  const combined = sources.join('\n')
  if (HAS_OTP_KEYWORD_RE.test(combined)) {
    for (const source of sources) {
      const standaloneHit = searchStandaloneFallback(source)
      if (standaloneHit) return standaloneHit
    }
  }

  return null
}
