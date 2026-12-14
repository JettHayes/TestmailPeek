import type { ApiErrorCode, EmailsApiRequest, EmailsApiResponse } from '@/types/email'

const DEFAULT_TIMEOUT_MS = 15000

const VALID_ERROR_CODES = new Set<ApiErrorCode>([
  'AUTH_FAILED',
  'RATE_LIMITED',
  'NETWORK_ERROR',
  'VALIDATION_ERROR',
  'UPSTREAM_ERROR',
  'TIMEOUT',
])

export class TestmailApiError extends Error {
  readonly code: ApiErrorCode
  readonly status?: number
  readonly retryAfterSeconds?: number

  constructor(
    code: ApiErrorCode,
    message: string,
    options?: { status?: number; retryAfterSeconds?: number },
  ) {
    super(message)
    this.name = 'TestmailApiError'
    this.code = code
    this.status = options?.status
    this.retryAfterSeconds = options?.retryAfterSeconds
  }
}

export function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { name?: string }
  return err.name === 'AbortError'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readNonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function redactSecret(message: unknown, secret?: unknown): string {
  if (typeof message !== 'string' || message.length === 0) return ''
  const trimmedSecret = typeof secret === 'string' ? secret.trim() : ''
  let safe = message
  if (trimmedSecret.length >= 4) {
    safe = safe.split(trimmedSecret).join('[REDACTED]')
    const encodedSecret = encodeURIComponent(trimmedSecret)
    if (encodedSecret !== trimmedSecret) {
      safe = safe.split(encodedSecret).join('[REDACTED]')
    }
  }
  // Also redact any apikey=... query snippets or Bearer tokens if ever echoed back by upstream
  safe = safe.replace(/(api_?key\s*[=:]\s*)([^\s&"']+)/gi, '$1[REDACTED]')
  safe = safe.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
  return safe
}

interface ParsedErrorDetails {
  rawMessage: string
  platformCode?: string
  bodyErrorCode?: ApiErrorCode
  retryAfterSeconds?: number
}

function extractErrorDetails(rawData: unknown): ParsedErrorDetails {
  if (!isRecord(rawData)) {
    return { rawMessage: '' }
  }

  const bodyErrorCode =
    typeof rawData.errorCode === 'string' && VALID_ERROR_CODES.has(rawData.errorCode as ApiErrorCode)
      ? (rawData.errorCode as ApiErrorCode)
      : undefined

  const retryAfterSeconds =
    typeof rawData.retryAfterSeconds === 'number' &&
    Number.isFinite(rawData.retryAfterSeconds) &&
    rawData.retryAfterSeconds > 0
      ? rawData.retryAfterSeconds
      : undefined

  let rawMessage = ''
  let platformCode: string | undefined

  const rawError = rawData.error
  if (typeof rawError === 'string') {
    rawMessage = rawError.trim()
  } else if (isRecord(rawError)) {
    rawMessage = readNonEmptyString(rawError.message)
    const errCode = readNonEmptyString(rawError.code)
    if (errCode) {
      platformCode = errCode
    }
  }

  if (!rawMessage) {
    rawMessage = readNonEmptyString(rawData.message)
  }

  if (!platformCode) {
    const topCode = readNonEmptyString(rawData.code)
    if (topCode && !VALID_ERROR_CODES.has(topCode as ApiErrorCode)) {
      platformCode = topCode
    }
  }

  return {
    rawMessage,
    platformCode,
    bodyErrorCode,
    retryAfterSeconds,
  }
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined
  const trimmed = headerValue.trim()
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed)
    return Number.isFinite(secs) && secs > 0 ? secs : undefined
  }
  const parsedDate = Date.parse(trimmed)
  if (!Number.isNaN(parsedDate)) {
    const delta = Math.ceil((parsedDate - Date.now()) / 1000)
    return delta > 0 ? delta : undefined
  }
  return undefined
}

function inferErrorCode(status: number, bodyCode?: ApiErrorCode): ApiErrorCode {
  if (bodyCode && VALID_ERROR_CODES.has(bodyCode)) {
    return bodyCode
  }
  if (status === 401 || status === 403) return 'AUTH_FAILED'
  if (status === 429) return 'RATE_LIMITED'
  if (status === 400 || status === 422) return 'VALIDATION_ERROR'
  if (status === 408 || status === 504) return 'TIMEOUT'
  return 'UPSTREAM_ERROR'
}

function defaultMessageForCode(code: ApiErrorCode, retryAfterSeconds?: number): string {
  switch (code) {
    case 'AUTH_FAILED':
      return '认证失败：请检查 Namespace 或 API Key 是否正确'
    case 'RATE_LIMITED':
      return retryAfterSeconds
        ? `请求过于频繁，触发限流，请在 ${retryAfterSeconds} 秒后重试`
        : '请求过于频繁，触发限流，请稍后再试'
    case 'VALIDATION_ERROR':
      return '请求参数无效，请检查筛选条件与凭据格式'
    case 'TIMEOUT':
      return '请求超时，请稍后重试'
    case 'NETWORK_ERROR':
      return '网络连接失败，请检查网络或代理服务状态'
    case 'UPSTREAM_ERROR':
      return '上游邮件服务返回异常，请稍后重试'
  }
}

function buildFinalErrorMessage(
  status: number,
  code: ApiErrorCode,
  sanitizedMessage: string,
  platformCode?: string,
  retryAfterSeconds?: number,
): string {
  const statusTag = status > 0 ? `HTTP ${status}` : ''

  if (
    platformCode === 'FUNCTION_INVOCATION_FAILED' ||
    sanitizedMessage.includes('FUNCTION_INVOCATION_FAILED')
  ) {
    const detail =
      sanitizedMessage && sanitizedMessage !== 'FUNCTION_INVOCATION_FAILED'
        ? `（${sanitizedMessage}）`
        : ''
    const codeSuffix = statusTag
      ? `${statusTag}，FUNCTION_INVOCATION_FAILED`
      : 'FUNCTION_INVOCATION_FAILED'
    return `Vercel 代理函数运行失败（${codeSuffix}）${detail}，请检查部署日志或稍后重试`
  }

  if (sanitizedMessage) {
    const hasStatus = statusTag && sanitizedMessage.includes(String(status))
    if (platformCode && !sanitizedMessage.includes(platformCode)) {
      const prefix = statusTag ? `${statusTag} / ${platformCode}` : platformCode
      return `${sanitizedMessage}（${prefix}）`
    }
    return statusTag && !hasStatus ? `${sanitizedMessage}（${statusTag}）` : sanitizedMessage
  }

  if (platformCode) {
    const prefix = statusTag ? `${statusTag}，${platformCode}` : platformCode
    return `${defaultMessageForCode(code, retryAfterSeconds)}（${prefix}）`
  }

  const fallback = defaultMessageForCode(code, retryAfterSeconds)
  return statusTag ? `${fallback}（${statusTag}）` : fallback
}

export async function requestTestmailApi(
  payload: EmailsApiRequest,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<EmailsApiResponse> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  let timedOut = false

  const onExternalAbort = (): void => {
    controller.abort()
  }

  if (options?.signal) {
    if (options.signal.aborted) {
      throw new DOMException('Request was aborted', 'AbortError')
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  const timerId = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetch('/api/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    const headerRetryAfter = parseRetryAfter(response.headers.get('Retry-After'))
    let rawData: unknown = null

    try {
      rawData = await response.json()
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) throw error
      rawData = null
    }

    const isSuccessPayload = isRecord(rawData) && rawData.ok === true
    if (!response.ok || !isSuccessPayload) {
      const details = extractErrorDetails(rawData)
      const code = inferErrorCode(response.status, details.bodyErrorCode)
      const retryAfterSeconds = details.retryAfterSeconds ?? headerRetryAfter
      const sanitizedMessage = redactSecret(details.rawMessage, payload.apikey).trim()
      const sanitizedPlatformCode = redactSecret(details.platformCode, payload.apikey).trim() || undefined
      const finalMessage = buildFinalErrorMessage(
        response.status,
        code,
        sanitizedMessage,
        sanitizedPlatformCode,
        retryAfterSeconds,
      )

      throw new TestmailApiError(code, finalMessage, {
        status: response.status,
        retryAfterSeconds,
      })
    }

    return rawData as unknown as EmailsApiResponse
  } catch (error) {
    if (error instanceof TestmailApiError) {
      throw error
    }

    if (timedOut) {
      throw new TestmailApiError('TIMEOUT', defaultMessageForCode('TIMEOUT'))
    }

    if (isAbortError(error) || options?.signal?.aborted) {
      throw new DOMException('Request was aborted', 'AbortError')
    }

    const rawErrMsg = error instanceof Error ? error.message : ''
    const safeErrMsg = redactSecret(rawErrMsg, payload.apikey).trim()
    const message = safeErrMsg
      ? `网络请求失败：${safeErrMsg}`
      : defaultMessageForCode('NETWORK_ERROR')

    throw new TestmailApiError('NETWORK_ERROR', message)
  } finally {
    window.clearTimeout(timerId)
    if (options?.signal) {
      options.signal.removeEventListener('abort', onExternalAbort)
    }
  }
}
