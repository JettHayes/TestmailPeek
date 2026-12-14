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

function redactSecret(message: string, secret?: string): string {
  if (!message) return ''
  const trimmedSecret = secret?.trim()
  let safe = message
  if (trimmedSecret && trimmedSecret.length >= 4) {
    safe = safe.split(trimmedSecret).join('[REDACTED]')
  }
  // Also redact any apikey=... query snippets if ever echoed back by upstream
  safe = safe.replace(/(api_?key\s*[=:]\s*)([^\s&"']+)/gi, '$1[REDACTED]')
  return safe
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
    let data: EmailsApiResponse | null = null

    try {
      data = (await response.json()) as EmailsApiResponse
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) throw error
    }

    if (!response.ok || !data || data.ok === false) {
      const code = inferErrorCode(response.status, data?.errorCode)
      const retryAfterSeconds = data?.retryAfterSeconds ?? headerRetryAfter
      const rawMessage = data?.error || data?.message || ''
      const sanitizedMessage = redactSecret(rawMessage, payload.apikey).trim()
      const finalMessage = sanitizedMessage || defaultMessageForCode(code, retryAfterSeconds)

      throw new TestmailApiError(code, finalMessage, {
        status: response.status,
        retryAfterSeconds,
      })
    }

    return data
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
    const safeErrMsg = redactSecret(rawErrMsg, payload.apikey)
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
