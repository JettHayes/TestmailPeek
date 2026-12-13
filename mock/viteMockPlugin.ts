import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import type {
  ApiErrorCode,
  EmailItem,
  EmailsApiAction,
  EmailsApiResponse,
  SortField,
  SortOrder,
} from '../src/types/email'
import { createInitialMockEmails, createLiveMockEmail } from './mockEmails'

const VALID_ACTIONS: readonly EmailsApiAction[] = ['list', 'detail', 'verify', 'wait']
const VALID_SORT_FIELDS: readonly SortField[] = [
  'timestamp',
  'subject',
  'from',
  'tag',
  'spam_score',
]
const VALID_SORT_ORDERS: readonly SortOrder[] = ['desc', 'asc']
const MAX_BODY_BYTES = 1024 * 1024
const MOCK_WAIT_DELAY_MS = 1200

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: EmailsApiResponse,
  extraHeaders?: Record<string, string>,
): void {
  if (res.writableEnded) return
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      res.setHeader(key, value)
    }
  }
  res.end(JSON.stringify(body))
}

function sendError(
  res: ServerResponse,
  status: number,
  errorCode: ApiErrorCode,
  message: string,
  options?: { retryAfterSeconds?: number; extraHeaders?: Record<string, string> },
): void {
  sendJson(
    res,
    status,
    {
      ok: false,
      result: 'fail',
      source: 'mock',
      error: message,
      message,
      errorCode,
      ...(options?.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: options.retryAfterSeconds }
        : {}),
    },
    options?.extraHeaders,
  )
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let totalBytes = 0

    req.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
      totalBytes += buf.length
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('Request body too large.'))
        req.destroy()
        return
      }
      chunks.push(buf)
    })

    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'))
    })

    req.on('error', (err) => {
      reject(err)
    })
  })
}

function stripWildcards(value: string): string {
  return value.replace(/^\*+|\*+$/g, '').trim().toLowerCase()
}

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
}

function projectNamespace(email: EmailItem, namespace: string): EmailItem {
  if (!namespace || email.namespace === namespace) {
    return email
  }
  const replacePrefix = (addr: string): string =>
    addr.startsWith('demo.') ? `${namespace}.${addr.slice('demo.'.length)}` : addr

  return {
    ...email,
    namespace,
    to: replacePrefix(email.to),
    envelope_to: email.envelope_to ? replacePrefix(email.envelope_to) : email.envelope_to,
    to_parsed: email.to_parsed?.map((entry) => ({
      ...entry,
      address: replacePrefix(entry.address),
    })),
  }
}

function toListProjection(email: EmailItem): EmailItem {
  return {
    id: email.id,
    namespace: email.namespace,
    tag: email.tag,
    timestamp: email.timestamp,
    date: email.date,
    from: email.from,
    from_parsed: email.from_parsed,
    to: email.to,
    to_parsed: email.to_parsed,
    cc: email.cc,
    subject: email.subject,
    text: email.text,
    hasHtml: Boolean(email.html && email.html.trim().length > 0),
    spam_score: email.spam_score,
    attachments: email.attachments?.map((att) => ({
      filename: att.filename,
      contentType: att.contentType,
      size: att.size,
      cid: att.cid,
      downloadUrl: att.downloadUrl,
    })),
  }
}

function sleepWithAbort(ms: number, req: IncomingMessage): Promise<boolean> {
  return new Promise((resolve) => {
    const onClose = (): void => {
      clearTimeout(timer)
      resolve(false)
    }
    const timer = setTimeout(() => {
      req.off('close', onClose)
      resolve(true)
    }, ms)
    req.once('close', onClose)
  })
}

export function mockApiPlugin(): Plugin {
  const emailStore: EmailItem[] = createInitialMockEmails()

  return {
    name: 'testmailpeek-mock-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0]
        if (pathname !== '/api/emails') {
          next()
          return
        }

        if (req.method !== 'POST') {
          sendError(res, 405, 'VALIDATION_ERROR', 'Method not allowed. Use POST.', {
            extraHeaders: { Allow: 'POST' },
          })
          return
        }

        void handleMockPost(req, res, emailStore).catch((err) => {
          const message = err instanceof Error ? err.message : 'Unexpected mock API error.'
          sendError(res, 500, 'UPSTREAM_ERROR', message)
        })
      })
    },
  }
}

async function handleMockPost(
  req: IncomingMessage,
  res: ServerResponse,
  emailStore: EmailItem[],
): Promise<void> {
  let rawText: string
  try {
    rawText = await readBody(req)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to read request body.'
    sendError(res, 400, 'VALIDATION_ERROR', message)
    return
  }

  let parsed: unknown
  try {
    parsed = rawText.trim().length > 0 ? JSON.parse(rawText) : null
  } catch {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid JSON request body.')
    return
  }

  if (!isRecord(parsed)) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Request body must be a JSON object.')
    return
  }

  const apikey = typeof parsed.apikey === 'string' ? parsed.apikey.trim() : ''
  const namespace = typeof parsed.namespace === 'string' ? parsed.namespace.trim() : ''
  const action = parsed.action

  if (!apikey) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Field "apikey" is required.')
    return
  }
  if (!namespace) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Field "namespace" is required.')
    return
  }
  if (typeof action !== 'string' || !VALID_ACTIONS.includes(action as EmailsApiAction)) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Field "action" must be one of: list, detail, verify, wait.',
    )
    return
  }

  // Deterministic error-state triggers for testing UI error handling
  if (apikey === 'invalid') {
    sendError(res, 401, 'AUTH_FAILED', 'Authentication failed: invalid API key or namespace.')
    return
  }
  if (apikey === 'ratelimit') {
    sendError(res, 429, 'RATE_LIMITED', 'Rate limit exceeded. Please retry after 30 seconds.', {
      retryAfterSeconds: 30,
      extraHeaders: { 'Retry-After': '30' },
    })
    return
  }

  if (action === 'verify') {
    sendJson(res, 200, {
      ok: true,
      result: 'success',
      source: 'mock',
      message: 'Connected to local mock inbox.',
      count: emailStore.length,
    })
    return
  }

  if (action === 'detail') {
    const emailId = typeof parsed.emailId === 'string' ? parsed.emailId.trim() : ''
    if (!emailId) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Field "emailId" is required when action is "detail".')
      return
    }
    const found = emailStore.find((item) => item.id === emailId)
    const projected = found ? projectNamespace(found, namespace) : null
    sendJson(res, 200, {
      ok: true,
      result: 'success',
      source: 'mock',
      count: projected ? 1 : 0,
      email: projected,
      emails: projected ? [projected] : [],
    })
    return
  }

  if (action === 'wait') {
    const tag = typeof parsed.tag === 'string' ? parsed.tag.trim() : ''
    const tagPrefix = typeof parsed.tag_prefix === 'string' ? parsed.tag_prefix.trim() : ''
    const tsFrom =
      typeof parsed.timestamp_from === 'number' && Number.isFinite(parsed.timestamp_from)
        ? parsed.timestamp_from
        : undefined
    const requestedTimeout =
      typeof parsed.timeout_ms === 'number' && Number.isFinite(parsed.timeout_ms)
        ? parsed.timeout_ms
        : 7500

    if (requestedTimeout < MOCK_WAIT_DELAY_MS) {
      const completed = await sleepWithAbort(Math.max(100, requestedTimeout), req)
      if (!completed) return
      sendJson(res, 200, {
        ok: true,
        result: 'timeout',
        livequeryTimeout: true,
        source: 'mock',
        emails: [],
      })
      return
    }

    const completed = await sleepWithAbort(MOCK_WAIT_DELAY_MS, req)
    if (!completed) return

    const liveTag = tag || (tagPrefix ? `${tagPrefix}.live` : 'auth.otp')
    const freshEmail = createLiveMockEmail(namespace, liveTag, tsFrom)
    emailStore.unshift(freshEmail)

    sendJson(res, 200, {
      ok: true,
      result: 'success',
      livequeryTimeout: false,
      source: 'mock',
      count: 1,
      emails: [toListProjection(freshEmail)],
    })
    return
  }

  // action === 'list'
  let limit = 20
  if (parsed.limit !== undefined && parsed.limit !== null) {
    const n = Number(parsed.limit)
    if (!Number.isFinite(n)) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Field "limit" must be a finite number.')
      return
    }
    limit = Math.max(1, Math.min(100, Math.floor(n)))
  }

  let offset = 0
  if (parsed.offset !== undefined && parsed.offset !== null) {
    const n = Number(parsed.offset)
    if (!Number.isFinite(n) || n < 0) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Field "offset" must be a non-negative number.')
      return
    }
    offset = Math.floor(n)
  }

  const tag = typeof parsed.tag === 'string' ? parsed.tag.trim().toLowerCase() : ''
  const tagPrefix =
    typeof parsed.tag_prefix === 'string' ? parsed.tag_prefix.trim().toLowerCase() : ''
  const fromFilter = typeof parsed.from === 'string' ? stripWildcards(parsed.from) : ''
  const subjectFilter = typeof parsed.subject === 'string' ? stripWildcards(parsed.subject) : ''
  const bodyFilter = typeof parsed.body === 'string' ? stripWildcards(parsed.body) : ''

  const tsFrom =
    parsed.timestamp_from !== undefined && parsed.timestamp_from !== null
      ? Number(parsed.timestamp_from)
      : undefined
  const tsTo =
    parsed.timestamp_to !== undefined && parsed.timestamp_to !== null
      ? Number(parsed.timestamp_to)
      : undefined

  if (tsFrom !== undefined && (!Number.isFinite(tsFrom) || tsFrom < 0)) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Field "timestamp_from" must be a valid timestamp.')
    return
  }
  if (tsTo !== undefined && (!Number.isFinite(tsTo) || tsTo < 0)) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Field "timestamp_to" must be a valid timestamp.')
    return
  }
  if (tsFrom !== undefined && tsTo !== undefined && tsFrom > tsTo) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Field "timestamp_from" must be less than or equal to "timestamp_to".',
    )
    return
  }

  let sortField: SortField = 'timestamp'
  if (parsed.sort_field !== undefined && parsed.sort_field !== null && parsed.sort_field !== '') {
    if (
      typeof parsed.sort_field !== 'string' ||
      !VALID_SORT_FIELDS.includes(parsed.sort_field as SortField)
    ) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Invalid "sort_field" value.')
      return
    }
    sortField = parsed.sort_field as SortField
  }

  let sortOrder: SortOrder = 'desc'
  if (parsed.sort_order !== undefined && parsed.sort_order !== null && parsed.sort_order !== '') {
    if (
      typeof parsed.sort_order !== 'string' ||
      !VALID_SORT_ORDERS.includes(parsed.sort_order as SortOrder)
    ) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Field "sort_order" must be "desc" or "asc".')
      return
    }
    sortOrder = parsed.sort_order as SortOrder
  }

  const filtered = emailStore
    .map((email) => projectNamespace(email, namespace))
    .filter((email) => {
      const emailTag = (email.tag ?? '').toLowerCase()
      if (tag && emailTag !== tag) return false
      if (!tag && tagPrefix && !emailTag.startsWith(tagPrefix)) return false
      if (tsFrom !== undefined && email.timestamp < tsFrom) return false
      if (tsTo !== undefined && email.timestamp > tsTo) return false
      if (fromFilter) {
        const fromText = [
          email.from,
          ...(email.from_parsed ?? []).flatMap((p) => [p.address, p.name ?? '']),
        ]
          .join(' ')
          .toLowerCase()
        if (!fromText.includes(fromFilter)) return false
      }
      if (subjectFilter && !email.subject.toLowerCase().includes(subjectFilter)) {
        return false
      }
      if (bodyFilter) {
        const textBody = (email.text ?? '').toLowerCase()
        const htmlBody = email.html ? stripHtmlTags(email.html).toLowerCase() : ''
        if (!textBody.includes(bodyFilter) && !htmlBody.includes(bodyFilter)) {
          return false
        }
      }
      return true
    })

  const dir = sortOrder === 'asc' ? 1 : -1
  filtered.sort((a, b) => {
    if (sortField === 'timestamp') {
      return (a.timestamp - b.timestamp) * dir
    }
    if (sortField === 'spam_score') {
      return ((a.spam_score ?? 0) - (b.spam_score ?? 0)) * dir
    }
    const av = String(a[sortField] ?? '').toLowerCase()
    const bv = String(b[sortField] ?? '').toLowerCase()
    return av.localeCompare(bv) * dir
  })

  const totalCount = filtered.length
  const page = filtered.slice(offset, offset + limit).map(toListProjection)
  const nextOffset = offset + page.length
  const hasMore = page.length > 0 && nextOffset < totalCount

  sendJson(res, 200, {
    ok: true,
    result: 'success',
    source: 'mock',
    count: totalCount,
    offset,
    nextOffset,
    hasMore,
    limit,
    emails: page,
  })
}
