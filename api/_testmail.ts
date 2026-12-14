export interface ParsedAddress {
  address: string
  name?: string
}

export interface EmailHeader {
  key: string
  line: string
}

export interface EmailAttachment {
  filename: string
  contentType?: string
  checksum?: string
  size: number
  downloadUrl: string
  cid?: string
  contentId?: string
  related?: boolean
}

export interface EmailItem {
  id: string
  namespace?: string
  tag?: string
  timestamp: number
  date: string
  from: string
  from_parsed?: ParsedAddress[]
  to: string
  to_parsed?: ParsedAddress[]
  cc?: string
  cc_parsed?: ParsedAddress[]
  envelope_from?: string
  envelope_to?: string
  subject: string
  messageId?: string
  text?: string | null
  html?: string | null
  headers?: EmailHeader[]
  attachments?: EmailAttachment[]
  spam_score?: number | null
  spam_report?: string | null
  SPF?: string | null
  dkim?: string | null
  sender_ip?: string | null
  downloadUrl?: string | null
  hasHtml?: boolean
}

export type SortField = 'timestamp' | 'subject' | 'from' | 'tag' | 'spam_score'
export type SortOrder = 'desc' | 'asc'
export type EmailsApiAction = 'list' | 'detail' | 'verify' | 'wait'

export type ApiErrorCode =
  | 'AUTH_FAILED'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'VALIDATION_ERROR'
  | 'UPSTREAM_ERROR'
  | 'TIMEOUT'

export interface EmailsApiRequest {
  action: EmailsApiAction
  apikey: string
  namespace: string
  limit?: number
  offset?: number
  emailId?: string
  tag?: string
  tag_prefix?: string
  from?: string
  subject?: string
  body?: string
  timestamp_from?: number
  timestamp_to?: number
  sort_field?: SortField
  sort_order?: SortOrder
  timeout_ms?: number
}

export interface EmailsApiResponse {
  ok: boolean
  result?: 'success' | 'fail' | 'timeout'
  source?: 'graphql' | 'json-fallback' | 'mock'
  message?: string
  error?: string
  errorCode?: ApiErrorCode
  retryAfterSeconds?: number
  count?: number
  offset?: number
  nextOffset?: number
  hasMore?: boolean
  limit?: number
  emails?: EmailItem[]
  email?: EmailItem | null
  livequeryTimeout?: boolean
}

export interface ValidatedEmailsRequest {
  action: EmailsApiAction
  apikey: string
  namespace: string
  limit: number
  offset: number
  emailId?: string
  tag?: string
  tag_prefix?: string
  from?: string
  subject?: string
  body?: string
  timestamp_from?: number
  timestamp_to?: number
  sort_field?: SortField
  sort_order: SortOrder
  timeout_ms: number
}

export interface HandlerResult {
  status: number
  body: EmailsApiResponse
}

const TESTMAIL_GRAPHQL_URL = 'https://api.testmail.app/api/graphql'
const TESTMAIL_JSON_URL = 'https://api.testmail.app/api/json'
const DEFAULT_TIMEOUT_MS = 8500
const DEFAULT_WAIT_TIMEOUT_MS = 7500
const MAX_WAIT_TIMEOUT_MS = 8000
const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

const VALID_ACTIONS: readonly EmailsApiAction[] = ['list', 'detail', 'verify', 'wait']
const VALID_SORT_FIELDS: readonly SortField[] = [
  'timestamp',
  'subject',
  'from',
  'tag',
  'spam_score',
]
const VALID_SORT_ORDERS: readonly SortOrder[] = ['desc', 'asc']

const AUTH_ERROR_PATTERN =
  /invalid\s*(api\s*key|apikey|namespace|token|credentials)|unauthori[sz]ed|forbidden|auth(entication)?\s*fail|access\s*denied|not\s*authorized|unknown\s*namespace/i

const LIST_EMAIL_FIELDS = `
  id
  namespace
  tag
  timestamp
  date
  from
  from_parsed { address name }
  to
  to_parsed { address name }
  cc
  subject
  text
  html
  spam_score
  attachments { filename contentType size cid downloadUrl }
`

const DETAIL_EMAIL_FIELDS = `
  id
  namespace
  tag
  timestamp
  date
  envelope_from
  envelope_to
  from
  from_parsed { address name }
  to
  to_parsed { address name }
  cc
  cc_parsed { address name }
  subject
  messageId
  html
  text
  headers { key line }
  attachments { filename contentType checksum size cid contentId downloadUrl related }
  SPF
  dkim
  spam_score
  spam_report
  sender_ip
  downloadUrl
`

interface GraphQLInboxPayload {
  result?: string
  message?: string
  count?: number
  emails?: unknown[]
}

interface GraphQLResponseBody {
  data?: {
    inbox?: GraphQLInboxPayload | null
  } | null
  errors?: Array<{ message?: string }>
}

interface JsonFallbackResponseBody {
  result?: string
  message?: string
  count?: number
  limit?: number
  offset?: number
  emails?: unknown[]
}

class UpstreamCallError extends Error {
  readonly status: number
  readonly errorCode: ApiErrorCode
  readonly retryAfterSeconds?: number
  readonly fallbackEligible: boolean

  constructor(
    message: string,
    status: number,
    errorCode: ApiErrorCode,
    options?: { retryAfterSeconds?: number; fallbackEligible?: boolean },
  ) {
    super(message)
    this.name = 'UpstreamCallError'
    this.status = status
    this.errorCode = errorCode
    this.retryAfterSeconds = options?.retryAfterSeconds
    this.fallbackEligible = options?.fallbackEligible ?? false
  }
}

export function sanitizeSecret(text: unknown, apikey?: unknown): string {
  if (typeof text !== 'string' || text.length === 0) return ''
  let cleaned = text.replace(/([?&]api_?key=)[^&\s"']+/gi, '$1[REDACTED]')
  cleaned = cleaned.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
  if (typeof apikey === 'string' && apikey.length > 0) {
    cleaned = cleaned.split(apikey).join('[REDACTED]')
    const encoded = encodeURIComponent(apikey)
    if (encoded !== apikey) {
      cleaned = cleaned.split(encoded).join('[REDACTED]')
    }
  }
  return cleaned
}

export function makeErrorResult(
  status: number,
  errorCode: ApiErrorCode,
  message: unknown,
  options?: { retryAfterSeconds?: number; apikey?: string },
): HandlerResult {
  const safeMessage =
    sanitizeSecret(message, options?.apikey) || `Request failed with HTTP ${status}.`
  return {
    status,
    body: {
      ok: false,
      result: 'fail',
      error: safeMessage,
      message: safeMessage,
      errorCode,
      ...(options?.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: options.retryAfterSeconds }
        : {}),
    },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseOptionalString(
  obj: Record<string, unknown>,
  field: string,
): { ok: true; value?: string } | { ok: false; error: string } {
  const raw = obj[field]
  if (raw === undefined || raw === null) {
    return { ok: true, value: undefined }
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `Field "${field}" must be a string.` }
  }
  const trimmed = raw.trim()
  return { ok: true, value: trimmed.length > 0 ? trimmed : undefined }
}

function parseOptionalTimestamp(
  obj: Record<string, unknown>,
  field: string,
): { ok: true; value?: number } | { ok: false; error: string } {
  const raw = obj[field]
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: undefined }
  }
  const num = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: `Field "${field}" must be a non-negative timestamp in ms.` }
  }
  return { ok: true, value: Math.floor(num) }
}

export function parseAndValidateRequest(
  rawBody: unknown,
): { ok: true; value: ValidatedEmailsRequest } | { ok: false; result: HandlerResult } {
  let parsed: unknown = Buffer.isBuffer(rawBody) ? rawBody.toString('utf-8') : rawBody
  if (typeof parsed === 'string') {
    if (parsed.trim().length === 0) {
      return {
        ok: false,
        result: makeErrorResult(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.'),
      }
    }
    try {
      parsed = JSON.parse(parsed)
    } catch {
      return {
        ok: false,
        result: makeErrorResult(400, 'VALIDATION_ERROR', 'Invalid JSON request body.'),
      }
    }
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      result: makeErrorResult(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.'),
    }
  }

  const rawApikey = parsed.apikey
  if (typeof rawApikey !== 'string' || rawApikey.trim().length === 0) {
    return {
      ok: false,
      result: makeErrorResult(400, 'VALIDATION_ERROR', 'Field "apikey" is required.'),
    }
  }
  const apikey = rawApikey.trim()

  const rawNamespace = parsed.namespace
  if (typeof rawNamespace !== 'string' || rawNamespace.trim().length === 0) {
    return {
      ok: false,
      result: makeErrorResult(400, 'VALIDATION_ERROR', 'Field "namespace" is required.'),
    }
  }
  const namespace = rawNamespace.trim()

  const rawAction = parsed.action
  if (
    typeof rawAction !== 'string' ||
    !VALID_ACTIONS.includes(rawAction as EmailsApiAction)
  ) {
    return {
      ok: false,
      result: makeErrorResult(
        400,
        'VALIDATION_ERROR',
        'Field "action" must be one of: list, detail, verify, wait.',
      ),
    }
  }
  const action = rawAction as EmailsApiAction

  let limit = DEFAULT_LIMIT
  if (parsed.limit !== undefined && parsed.limit !== null) {
    const parsedLimit = typeof parsed.limit === 'number' ? parsed.limit : Number(parsed.limit)
    if (!Number.isFinite(parsedLimit)) {
      return {
        ok: false,
        result: makeErrorResult(400, 'VALIDATION_ERROR', 'Field "limit" must be a finite number.'),
      }
    }
    limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(parsedLimit)))
  }

  let offset = 0
  if (parsed.offset !== undefined && parsed.offset !== null) {
    const parsedOffset = typeof parsed.offset === 'number' ? parsed.offset : Number(parsed.offset)
    if (!Number.isFinite(parsedOffset) || parsedOffset < 0) {
      return {
        ok: false,
        result: makeErrorResult(
          400,
          'VALIDATION_ERROR',
          'Field "offset" must be a non-negative number.',
        ),
      }
    }
    offset = Math.floor(parsedOffset)
  }

  const emailIdRes = parseOptionalString(parsed, 'emailId')
  if (!emailIdRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', emailIdRes.error) }
  }
  if (action === 'detail' && !emailIdRes.value) {
    return {
      ok: false,
      result: makeErrorResult(
        400,
        'VALIDATION_ERROR',
        'Field "emailId" is required when action is "detail".',
      ),
    }
  }

  const tagRes = parseOptionalString(parsed, 'tag')
  if (!tagRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', tagRes.error) }
  }

  const tagPrefixRes = parseOptionalString(parsed, 'tag_prefix')
  if (!tagPrefixRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', tagPrefixRes.error) }
  }

  const fromRes = parseOptionalString(parsed, 'from')
  if (!fromRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', fromRes.error) }
  }

  const subjectRes = parseOptionalString(parsed, 'subject')
  if (!subjectRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', subjectRes.error) }
  }

  const bodyRes = parseOptionalString(parsed, 'body')
  if (!bodyRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', bodyRes.error) }
  }

  const tsFromRes = parseOptionalTimestamp(parsed, 'timestamp_from')
  if (!tsFromRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', tsFromRes.error) }
  }

  const tsToRes = parseOptionalTimestamp(parsed, 'timestamp_to')
  if (!tsToRes.ok) {
    return { ok: false, result: makeErrorResult(400, 'VALIDATION_ERROR', tsToRes.error) }
  }

  if (
    tsFromRes.value !== undefined &&
    tsToRes.value !== undefined &&
    tsFromRes.value > tsToRes.value
  ) {
    return {
      ok: false,
      result: makeErrorResult(
        400,
        'VALIDATION_ERROR',
        'Field "timestamp_from" must be less than or equal to "timestamp_to".',
      ),
    }
  }

  let sortField: SortField | undefined
  if (parsed.sort_field !== undefined && parsed.sort_field !== null && parsed.sort_field !== '') {
    if (
      typeof parsed.sort_field !== 'string' ||
      !VALID_SORT_FIELDS.includes(parsed.sort_field as SortField)
    ) {
      return {
        ok: false,
        result: makeErrorResult(
          400,
          'VALIDATION_ERROR',
          `Field "sort_field" must be one of: ${VALID_SORT_FIELDS.join(', ')}.`,
        ),
      }
    }
    sortField = parsed.sort_field as SortField
  }

  let sortOrder: SortOrder = 'desc'
  if (parsed.sort_order !== undefined && parsed.sort_order !== null && parsed.sort_order !== '') {
    if (
      typeof parsed.sort_order !== 'string' ||
      !VALID_SORT_ORDERS.includes(parsed.sort_order as SortOrder)
    ) {
      return {
        ok: false,
        result: makeErrorResult(
          400,
          'VALIDATION_ERROR',
          'Field "sort_order" must be "desc" or "asc".',
        ),
      }
    }
    sortOrder = parsed.sort_order as SortOrder
  }

  let timeoutMs = Math.min(DEFAULT_WAIT_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS)
  if (parsed.timeout_ms !== undefined && parsed.timeout_ms !== null) {
    const parsedTimeout =
      typeof parsed.timeout_ms === 'number' ? parsed.timeout_ms : Number(parsed.timeout_ms)
    if (!Number.isFinite(parsedTimeout) || parsedTimeout <= 0) {
      return {
        ok: false,
        result: makeErrorResult(
          400,
          'VALIDATION_ERROR',
          'Field "timeout_ms" must be a positive finite number.',
        ),
      }
    }
    timeoutMs = Math.min(Math.floor(parsedTimeout), MAX_WAIT_TIMEOUT_MS)
  }

  return {
    ok: true,
    value: {
      action,
      apikey,
      namespace,
      limit,
      offset,
      emailId: emailIdRes.value,
      tag: tagRes.value,
      tag_prefix: tagPrefixRes.value,
      from: fromRes.value,
      subject: subjectRes.value,
      body: bodyRes.value,
      timestamp_from: tsFromRes.value,
      timestamp_to: tsToRes.value,
      sort_field: sortField,
      sort_order: sortOrder,
      timeout_ms: timeoutMs,
    },
  }
}

function parseRetryAfterHeader(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined
  const trimmed = headerValue.trim()
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10)
    return seconds >= 0 ? seconds : undefined
  }
  const dateMs = Date.parse(trimmed)
  if (Number.isFinite(dateMs)) {
    const diffSeconds = Math.ceil((dateMs - Date.now()) / 1000)
    return diffSeconds > 0 ? diffSeconds : 1
  }
  return undefined
}

function toWildcardPattern(value: string): string {
  const trimmed = value.trim()
  const prefix = trimmed.startsWith('*') ? '' : '*'
  const suffix = trimmed.endsWith('*') ? '' : '*'
  return `${prefix}${trimmed}${suffix}`
}

function normalizeParsedAddresses(raw: unknown): ParsedAddress[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const result: ParsedAddress[] = []
  for (const entry of raw) {
    if (isRecord(entry) && typeof entry.address === 'string') {
      result.push({
        address: entry.address,
        ...(typeof entry.name === 'string' && entry.name.length > 0 ? { name: entry.name } : {}),
      })
    }
  }
  return result
}

function normalizeHeaders(raw: unknown): EmailHeader[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const result: EmailHeader[] = []
  for (const entry of raw) {
    if (isRecord(entry) && typeof entry.key === 'string' && typeof entry.line === 'string') {
      result.push({ key: entry.key, line: entry.line })
    }
  }
  return result
}

function normalizeAttachments(raw: unknown): EmailAttachment[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const result: EmailAttachment[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    result.push({
      filename: typeof entry.filename === 'string' ? entry.filename : 'attachment',
      ...(typeof entry.contentType === 'string' ? { contentType: entry.contentType } : {}),
      ...(typeof entry.checksum === 'string' ? { checksum: entry.checksum } : {}),
      size: typeof entry.size === 'number' && Number.isFinite(entry.size) ? entry.size : 0,
      downloadUrl: typeof entry.downloadUrl === 'string' ? entry.downloadUrl : '',
      ...(typeof entry.cid === 'string' ? { cid: entry.cid } : {}),
      ...(typeof entry.contentId === 'string' ? { contentId: entry.contentId } : {}),
      ...(typeof entry.related === 'boolean' ? { related: entry.related } : {}),
    })
  }
  return result
}

function normalizeEmail(raw: unknown): EmailItem | null {
  if (!isRecord(raw)) return null
  const timestamp =
    typeof raw.timestamp === 'number' && Number.isFinite(raw.timestamp)
      ? raw.timestamp
      : typeof raw.date === 'number' && Number.isFinite(raw.date)
        ? raw.date
        : Date.now()
  const date =
    typeof raw.date === 'string' && raw.date.length > 0
      ? raw.date
      : typeof raw.date === 'number' && Number.isFinite(raw.date)
        ? new Date(raw.date).toISOString()
        : new Date(timestamp).toISOString()

  const item: EmailItem = {
    id: typeof raw.id === 'string' ? raw.id : String(raw.id ?? ''),
    timestamp,
    date,
    from: typeof raw.from === 'string' ? raw.from : '',
    to: typeof raw.to === 'string' ? raw.to : '',
    subject: typeof raw.subject === 'string' ? raw.subject : '',
  }

  if (typeof raw.namespace === 'string') item.namespace = raw.namespace
  if (typeof raw.tag === 'string') item.tag = raw.tag
  const fromParsed = normalizeParsedAddresses(raw.from_parsed)
  if (fromParsed) item.from_parsed = fromParsed
  const toParsed = normalizeParsedAddresses(raw.to_parsed)
  if (toParsed) item.to_parsed = toParsed
  if (typeof raw.cc === 'string') item.cc = raw.cc
  const ccParsed = normalizeParsedAddresses(raw.cc_parsed)
  if (ccParsed) item.cc_parsed = ccParsed
  if (typeof raw.envelope_from === 'string') item.envelope_from = raw.envelope_from
  if (typeof raw.envelope_to === 'string') item.envelope_to = raw.envelope_to
  if (typeof raw.messageId === 'string') item.messageId = raw.messageId
  if (raw.text === null || typeof raw.text === 'string') item.text = raw.text
  if (raw.html === null || typeof raw.html === 'string') {
    item.html = raw.html
    item.hasHtml = typeof raw.html === 'string' && raw.html.trim().length > 0
  } else if (typeof raw.hasHtml === 'boolean') {
    item.hasHtml = raw.hasHtml
  }
  const headers = normalizeHeaders(raw.headers)
  if (headers) item.headers = headers
  const attachments = normalizeAttachments(raw.attachments)
  if (attachments) item.attachments = attachments
  if (raw.spam_score === null || typeof raw.spam_score === 'number') {
    item.spam_score = raw.spam_score
  }
  if (raw.spam_report === null || typeof raw.spam_report === 'string') {
    item.spam_report = raw.spam_report
  }
  if (raw.SPF === null || typeof raw.SPF === 'string') item.SPF = raw.SPF
  if (raw.dkim === null || typeof raw.dkim === 'string') item.dkim = raw.dkim
  if (raw.sender_ip === null || typeof raw.sender_ip === 'string') item.sender_ip = raw.sender_ip
  if (raw.downloadUrl === null || typeof raw.downloadUrl === 'string') {
    item.downloadUrl = raw.downloadUrl
  }

  return item
}

function toLeanListEmail(email: EmailItem): EmailItem {
  const hasHtml =
    typeof email.hasHtml === 'boolean'
      ? email.hasHtml
      : typeof email.html === 'string' && email.html.trim().length > 0
  const { html: _omittedHtml, ...rest } = email
  return {
    ...rest,
    hasHtml,
  }
}

function normalizeEmailList(rawList: unknown): EmailItem[] {
  if (!Array.isArray(rawList)) return []
  const emails: EmailItem[] = []
  for (const item of rawList) {
    const normalized = normalizeEmail(item)
    if (normalized && normalized.id.length > 0) {
      emails.push(normalized)
    }
  }
  return emails
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || error.name === 'TimeoutError')
  )
}

function classifyHttpError(
  status: number,
  message: string,
  retryAfterHeader: string | null,
  fallbackEligible: boolean,
): UpstreamCallError {
  if (status === 401 || status === 403 || AUTH_ERROR_PATTERN.test(message)) {
    return new UpstreamCallError(
      message || 'Authentication failed. Check your API key and namespace.',
      401,
      'AUTH_FAILED',
      { fallbackEligible: false },
    )
  }
  if (status === 429) {
    return new UpstreamCallError(
      message || 'Rate limit exceeded by Testmail API.',
      429,
      'RATE_LIMITED',
      {
        retryAfterSeconds: parseRetryAfterHeader(retryAfterHeader),
        fallbackEligible: false,
      },
    )
  }
  const propagatedStatus = status >= 400 && status < 600 ? status : 502
  return new UpstreamCallError(
    message || `Upstream API responded with HTTP ${status}.`,
    propagatedStatus,
    'UPSTREAM_ERROR',
    { fallbackEligible },
  )
}

function buildListQuery(req: ValidatedEmailsRequest): {
  query: string
  variables: Record<string, unknown>
} {
  const varDefs: string[] = ['$namespace: String!', '$limit: Int', '$offset: Int']
  const args: string[] = ['namespace: $namespace', 'limit: $limit', 'offset: $offset']
  const variables: Record<string, unknown> = {
    namespace: req.namespace,
    limit: req.limit,
    offset: req.offset,
  }

  if (req.tag) {
    varDefs.push('$tag: String')
    args.push('tag: $tag')
    variables.tag = req.tag
  } else if (req.tag_prefix) {
    varDefs.push('$tag_prefix: String')
    args.push('tag_prefix: $tag_prefix')
    variables.tag_prefix = req.tag_prefix
  }

  if (req.timestamp_from !== undefined) {
    varDefs.push('$timestamp_from: Float')
    args.push('timestamp_from: $timestamp_from')
    variables.timestamp_from = req.timestamp_from
  }
  if (req.timestamp_to !== undefined) {
    varDefs.push('$timestamp_to: Float')
    args.push('timestamp_to: $timestamp_to')
    variables.timestamp_to = req.timestamp_to
  }

  const filterClauses: string[] = []
  if (req.from) {
    varDefs.push('$filterFrom: String!')
    variables.filterFrom = toWildcardPattern(req.from)
    filterClauses.push('{ field: from, match: wildcard, action: include, value: $filterFrom }')
  }
  if (req.subject) {
    varDefs.push('$filterSubject: String!')
    variables.filterSubject = toWildcardPattern(req.subject)
    filterClauses.push(
      '{ field: subject, match: wildcard, action: include, value: $filterSubject }',
    )
  }
  if (req.body) {
    varDefs.push('$filterText: String!')
    variables.filterText = toWildcardPattern(req.body)
    filterClauses.push('{ field: text, match: wildcard, action: include, value: $filterText }')
  }
  if (filterClauses.length > 0) {
    args.push(`advanced_filters: [${filterClauses.join(', ')}]`)
  }

  if (req.sort_field) {
    args.push(`advanced_sorts: [{ field: ${req.sort_field}, order: ${req.sort_order} }]`)
  }

  const query = `query ListInbox(${varDefs.join(', ')}) {
  inbox(${args.join(', ')}) {
    result
    message
    count
    emails {
      ${LIST_EMAIL_FIELDS}
    }
  }
}`

  return { query, variables }
}

function buildVerifyQuery(req: ValidatedEmailsRequest): {
  query: string
  variables: Record<string, unknown>
} {
  return {
    query: `query VerifyInbox($namespace: String!) {
  inbox(namespace: $namespace, limit: 1) {
    result
    message
    count
  }
}`,
    variables: {
      namespace: req.namespace,
    },
  }
}

function buildDetailQuery(req: ValidatedEmailsRequest): {
  query: string
  variables: Record<string, unknown>
} {
  return {
    query: `query EmailDetail($namespace: String!, $emailId: String!) {
  inbox(
    namespace: $namespace
    limit: 1
    advanced_filters: [{ field: id, match: exact, action: include, value: $emailId }]
  ) {
    result
    message
    count
    emails {
      ${DETAIL_EMAIL_FIELDS}
    }
  }
}`,
    variables: {
      namespace: req.namespace,
      emailId: req.emailId ?? '',
    },
  }
}

function buildWaitQuery(req: ValidatedEmailsRequest): {
  query: string
  variables: Record<string, unknown>
} {
  const varDefs: string[] = ['$namespace: String!']
  const args: string[] = ['namespace: $namespace']
  const variables: Record<string, unknown> = {
    namespace: req.namespace,
  }

  if (req.tag) {
    varDefs.push('$tag: String')
    args.push('tag: $tag')
    variables.tag = req.tag
  } else if (req.tag_prefix) {
    varDefs.push('$tag_prefix: String')
    args.push('tag_prefix: $tag_prefix')
    variables.tag_prefix = req.tag_prefix
  }

  if (req.timestamp_from !== undefined) {
    varDefs.push('$timestamp_from: Float')
    args.push('timestamp_from: $timestamp_from')
    variables.timestamp_from = req.timestamp_from
  }

  args.push('limit: 10', 'livequery: true')

  const query = `query WaitInbox(${varDefs.join(', ')}) {
  inbox(${args.join(', ')}) {
    result
    message
    count
    emails {
      ${LIST_EMAIL_FIELDS}
    }
  }
}`

  return { query, variables }
}

async function callGraphQL(
  req: ValidatedEmailsRequest,
  query: string,
  variables: Record<string, unknown>,
  timeoutMs: number,
  isWait: boolean,
): Promise<{ timedOut: true } | { timedOut: false; inbox: GraphQLInboxPayload }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  let response: Response
  try {
    response = await fetch(TESTMAIL_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${req.apikey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
      redirect: isWait ? 'manual' : 'follow',
    })
  } catch (error) {
    clearTimeout(timer)
    if (isAbortError(error)) {
      if (isWait) {
        return { timedOut: true }
      }
      throw new UpstreamCallError('Request to Testmail API timed out.', 504, 'TIMEOUT', {
        fallbackEligible: false,
      })
    }
    const detail = error instanceof Error ? error.message : 'Network error'
    throw new UpstreamCallError(
      `Failed to reach Testmail API: ${sanitizeSecret(detail, req.apikey)}`,
      502,
      'NETWORK_ERROR',
      { fallbackEligible: false },
    )
  }

  if (isWait && (response.status === 307 || response.type === 'opaqueredirect')) {
    clearTimeout(timer)
    return { timedOut: true }
  }

  const retryAfterHeader = response.headers.get('retry-after')
  let text: string
  try {
    text = await response.text()
  } catch (error) {
    if (isAbortError(error)) {
      if (isWait) {
        return { timedOut: true }
      }
      throw new UpstreamCallError('Timed out reading Testmail API response.', 504, 'TIMEOUT', {
        fallbackEligible: false,
      })
    }
    throw new UpstreamCallError('Failed reading Testmail API response.', 502, 'NETWORK_ERROR', {
      fallbackEligible: false,
    })
  } finally {
    clearTimeout(timer)
  }

  let payload: GraphQLResponseBody | null
  try {
    payload = text.length > 0 ? (JSON.parse(text) as GraphQLResponseBody) : null
  } catch {
    payload = null
  }

  if (!response.ok) {
    const gqlErrors = Array.isArray(payload?.errors)
      ? payload.errors
          .map((e) => (isRecord(e) && typeof e.message === 'string' ? e.message : ''))
          .filter((m) => m.length > 0)
          .join('; ')
      : ''
    const inboxMessage =
      typeof payload?.data?.inbox?.message === 'string' ? payload.data.inbox.message : ''
    const errorMsg =
      gqlErrors || inboxMessage || `Testmail GraphQL API returned HTTP ${response.status}.`

    throw classifyHttpError(
      response.status,
      sanitizeSecret(errorMsg, req.apikey),
      retryAfterHeader,
      true,
    )
  }

  if (!payload) {
    throw new UpstreamCallError(
      'Testmail GraphQL API returned an empty or non-JSON response.',
      502,
      'UPSTREAM_ERROR',
      { fallbackEligible: true },
    )
  }

  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const gqlMessage = sanitizeSecret(
      payload.errors
        .map((e) => (isRecord(e) && typeof e.message === 'string' ? e.message : ''))
        .filter((m) => m.length > 0)
        .join('; ') || 'Testmail GraphQL error.',
      req.apikey,
    )
    if (AUTH_ERROR_PATTERN.test(gqlMessage)) {
      throw new UpstreamCallError(gqlMessage, 401, 'AUTH_FAILED', { fallbackEligible: false })
    }
    throw new UpstreamCallError(gqlMessage, 502, 'UPSTREAM_ERROR', { fallbackEligible: true })
  }

  const inbox = payload.data?.inbox
  if (!inbox) {
    throw new UpstreamCallError(
      'Testmail GraphQL API returned no inbox payload.',
      502,
      'UPSTREAM_ERROR',
      { fallbackEligible: true },
    )
  }

  if (isWait && inbox.result === 'timeout') {
    return { timedOut: true }
  }

  if (inbox.result && inbox.result !== 'success') {
    const msg = sanitizeSecret(
      inbox.message || `Testmail inbox query failed (${inbox.result}).`,
      req.apikey,
    )
    if (AUTH_ERROR_PATTERN.test(msg)) {
      throw new UpstreamCallError(msg, 401, 'AUTH_FAILED', { fallbackEligible: false })
    }
    throw new UpstreamCallError(msg, 502, 'UPSTREAM_ERROR', { fallbackEligible: true })
  }

  return { timedOut: false, inbox }
}

function filterFallbackEmails(emails: EmailItem[], req: ValidatedEmailsRequest): EmailItem[] {
  let list = emails

  if (req.from) {
    const needle = req.from.toLowerCase()
    list = list.filter((e) => e.from.toLowerCase().includes(needle))
  }
  if (req.subject) {
    const needle = req.subject.toLowerCase()
    list = list.filter((e) => e.subject.toLowerCase().includes(needle))
  }
  if (req.body) {
    const needle = req.body.toLowerCase()
    list = list.filter((e) => {
      const text = (e.text ?? '').toLowerCase()
      const html = (e.html ?? '').toLowerCase()
      return text.includes(needle) || html.includes(needle)
    })
  }

  return list
}

function sortFallbackEmails(list: EmailItem[], req: ValidatedEmailsRequest): EmailItem[] {
  if (req.sort_field) {
    const field = req.sort_field
    const dir = req.sort_order === 'asc' ? 1 : -1
    list = [...list].sort((a, b) => {
      if (field === 'timestamp') {
        return (a.timestamp - b.timestamp) * dir
      }
      if (field === 'spam_score') {
        return ((a.spam_score ?? 0) - (b.spam_score ?? 0)) * dir
      }
      const av = String(a[field] ?? '').toLowerCase()
      const bv = String(b[field] ?? '').toLowerCase()
      return av.localeCompare(bv) * dir
    })
  }

  return list
}

async function fetchJsonPage(
  req: ValidatedEmailsRequest,
  params: URLSearchParams,
  timeoutMs: number,
): Promise<{ payload: JsonFallbackResponseBody } | HandlerResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  let response: Response
  try {
    response = await fetch(`${TESTMAIL_JSON_URL}?${params.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
  } catch (error) {
    clearTimeout(timer)
    if (isAbortError(error)) {
      return makeErrorResult(504, 'TIMEOUT', 'Testmail JSON fallback request timed out.', {
        apikey: req.apikey,
      })
    }
    const detail = error instanceof Error ? error.message : 'Network error'
    return makeErrorResult(
      502,
      'NETWORK_ERROR',
      `Failed to reach Testmail JSON API: ${detail}`,
      { apikey: req.apikey },
    )
  }

  const retryAfterHeader = response.headers.get('retry-after')
  let payload: JsonFallbackResponseBody | null
  try {
    const raw = await response.text()
    payload = raw.length > 0 ? (JSON.parse(raw) as JsonFallbackResponseBody) : null
  } catch (error) {
    if (isAbortError(error)) {
      return makeErrorResult(504, 'TIMEOUT', 'Timed out reading Testmail JSON API response.', {
        apikey: req.apikey,
      })
    }
    payload = null
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    const upstreamMsg =
      typeof payload?.message === 'string' && payload.message.length > 0
        ? payload.message
        : `Testmail JSON API returned HTTP ${response.status}.`
    const err = classifyHttpError(response.status, upstreamMsg, retryAfterHeader, false)
    return makeErrorResult(err.status, err.errorCode, err.message, {
      retryAfterSeconds: err.retryAfterSeconds,
      apikey: req.apikey,
    })
  }

  if (!payload || (payload.result && payload.result !== 'success')) {
    const msg =
      typeof payload?.message === 'string' && payload.message.length > 0
        ? payload.message
        : 'Testmail JSON API request failed.'
    if (AUTH_ERROR_PATTERN.test(msg)) {
      return makeErrorResult(401, 'AUTH_FAILED', msg, { apikey: req.apikey })
    }
    return makeErrorResult(502, 'UPSTREAM_ERROR', msg, { apikey: req.apikey })
  }

  return { payload }
}

async function callJsonFallback(
  req: ValidatedEmailsRequest,
  timeoutMs: number,
): Promise<HandlerResult> {
  // JSON only supports newest-first ordering. Other sorts need all matching rows.
  const isDetail = req.action === 'detail'
  const globalSort =
    req.action === 'list' &&
    req.sort_field !== undefined &&
    (req.sort_field !== 'timestamp' || req.sort_order !== 'desc')
  const params = new URLSearchParams()
  params.set('apikey', req.apikey)
  params.set('namespace', req.namespace)
  params.set('pretty', 'false')

  if (req.action === 'verify') {
    params.set('limit', '1')
  } else {
    params.set('limit', String(globalSort || isDetail ? MAX_LIMIT : req.limit))
    if (isDetail) {
      params.set('headers', 'true')
      params.set('spam_report', 'true')
    } else if (req.sort_field === 'spam_score') {
      params.set('spam_report', 'true')
    }
    if (!globalSort && !isDetail && req.offset > 0) params.set('offset', String(req.offset))
    if (req.tag) {
      params.set('tag', req.tag)
    } else if (req.tag_prefix) {
      params.set('tag_prefix', req.tag_prefix)
    }
    if (req.timestamp_from !== undefined) {
      params.set('timestamp_from', String(req.timestamp_from))
    }
    if (req.timestamp_to !== undefined) {
      params.set('timestamp_to', String(req.timestamp_to))
    }
  }

  const deadline = Date.now() + timeoutMs
  const first = await fetchJsonPage(req, params, timeoutMs)
  if ('status' in first) return first
  const { payload } = first

  if (req.action === 'verify') {
    return {
      status: 200,
      body: {
        ok: true,
        result: 'success',
        source: 'json-fallback',
        message: 'Credentials verified.',
        count: typeof payload.count === 'number' ? payload.count : 0,
      },
    }
  }

  const matches: EmailItem[] = []
  let page = payload
  let scanned = 0
  const total = payload.count ?? (isDetail ? 0 : req.offset) + (payload.emails?.length ?? 0)
  while (true) {
    const rows = Array.isArray(page.emails) ? page.emails : []
    if (
      (globalSort || (isDetail && payload.count !== undefined)) &&
      (!Number.isSafeInteger(payload.count) ||
        (page.count !== undefined && page.count !== total) ||
        (page.offset !== undefined && page.offset !== scanned) ||
        scanned + rows.length > total ||
        (!rows.length && scanned < total))
    ) {
      return makeErrorResult(502, 'UPSTREAM_ERROR', 'Incomplete Testmail JSON result set.')
    }
    const normalized = normalizeEmailList(rows)
    scanned += rows.length
    if (isDetail) {
      // JSON has no ID filter. Never substitute another message from the same time window.
      const email = normalized.find((item) => item.id === req.emailId) ?? null
      if (email || scanned >= total) {
        return {
          status: 200,
          body: {
            ok: true,
            result: 'success',
            source: 'json-fallback',
            count: email ? 1 : 0,
            email,
            emails: email ? [email] : [],
          },
        }
      }
    } else {
      matches.push(...filterFallbackEmails(normalized, req).map(toLeanListEmail))
      if (!globalSort || scanned >= total) break
    }

    const remaining = deadline - Date.now()
    if (remaining <= 0) {
      return makeErrorResult(504, 'TIMEOUT', 'Testmail JSON fallback request timed out.')
    }
    params.set('offset', String(scanned))
    const next = await fetchJsonPage(req, params, remaining)
    if ('status' in next) return next
    page = next.payload
  }

  // With the default order the cursor counts upstream rows, including filtered-out emails.
  const emails = globalSort
    ? sortFallbackEmails(matches, req).slice(req.offset, req.offset + req.limit)
    : matches
  const count = globalSort ? matches.length : total
  const nextOffset = req.offset + (globalSort ? emails.length : scanned)
  const hasMore = nextOffset > req.offset && nextOffset < count

  return {
    status: 200,
    body: {
      ok: true,
      result: 'success',
      source: 'json-fallback',
      count,
      offset: req.offset,
      nextOffset,
      hasMore,
      limit: req.limit,
      emails,
    },
  }
}

export async function executeTestmailRequest(
  req: ValidatedEmailsRequest,
): Promise<HandlerResult> {
  const startedAt = Date.now()

  try {
    if (req.action === 'verify') {
      const { query, variables } = buildVerifyQuery(req)
      const outcome = await callGraphQL(req, query, variables, DEFAULT_TIMEOUT_MS, false)
      if (outcome.timedOut) {
        return makeErrorResult(504, 'TIMEOUT', 'Verification request timed out.', {
          apikey: req.apikey,
        })
      }
      return {
        status: 200,
        body: {
          ok: true,
          result: 'success',
          source: 'graphql',
          message: 'Credentials verified.',
          count: typeof outcome.inbox.count === 'number' ? outcome.inbox.count : 0,
        },
      }
    }

    if (req.action === 'list') {
      const { query, variables } = buildListQuery(req)
      const outcome = await callGraphQL(req, query, variables, DEFAULT_TIMEOUT_MS, false)
      if (outcome.timedOut) {
        return makeErrorResult(504, 'TIMEOUT', 'Inbox list request timed out.', {
          apikey: req.apikey,
        })
      }
      const emails = normalizeEmailList(outcome.inbox.emails).map(toLeanListEmail)
      const total =
        typeof outcome.inbox.count === 'number' ? outcome.inbox.count : req.offset + emails.length
      const nextOffset = req.offset + emails.length
      const hasMore = emails.length > 0 && nextOffset < total
      return {
        status: 200,
        body: {
          ok: true,
          result: 'success',
          source: 'graphql',
          count: total,
          offset: req.offset,
          nextOffset,
          hasMore,
          limit: req.limit,
          emails,
        },
      }
    }

    if (req.action === 'detail') {
      const { query, variables } = buildDetailQuery(req)
      const outcome = await callGraphQL(req, query, variables, DEFAULT_TIMEOUT_MS, false)
      if (outcome.timedOut) {
        return makeErrorResult(504, 'TIMEOUT', 'Email detail request timed out.', {
          apikey: req.apikey,
        })
      }
      const emails = normalizeEmailList(outcome.inbox.emails)
      return {
        status: 200,
        body: {
          ok: true,
          result: 'success',
          source: 'graphql',
          count: emails.length,
          email: emails[0] ?? null,
          emails,
        },
      }
    }

    // action === 'wait'
    const waitTimeoutMs = Math.min(req.timeout_ms || DEFAULT_WAIT_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS)
    const { query, variables } = buildWaitQuery(req)
    const outcome = await callGraphQL(req, query, variables, waitTimeoutMs, true)
    if (outcome.timedOut) {
      return {
        status: 200,
        body: {
          ok: true,
          result: 'timeout',
          livequeryTimeout: true,
          source: 'graphql',
          emails: [],
        },
      }
    }
    const emails = normalizeEmailList(outcome.inbox.emails).map(toLeanListEmail)
    return {
      status: 200,
      body: {
        ok: true,
        result: 'success',
        livequeryTimeout: false,
        source: 'graphql',
        count: typeof outcome.inbox.count === 'number' ? outcome.inbox.count : emails.length,
        emails,
      },
    }
  } catch (error) {
    if (error instanceof UpstreamCallError) {
      const canFallback =
        error.fallbackEligible &&
        (req.action === 'list' || req.action === 'verify' || req.action === 'detail') &&
        error.errorCode !== 'AUTH_FAILED' &&
        error.errorCode !== 'RATE_LIMITED'

      if (canFallback) {
        const elapsed = Date.now() - startedAt
        const remainingBudget = DEFAULT_TIMEOUT_MS - elapsed
        if (remainingBudget >= 2000) {
          return callJsonFallback(req, remainingBudget)
        }
      }

      return makeErrorResult(error.status, error.errorCode, error.message, {
        retryAfterSeconds: error.retryAfterSeconds,
        apikey: req.apikey,
      })
    }

    const detail = error instanceof Error ? error.message : 'Unexpected server error.'
    return makeErrorResult(502, 'UPSTREAM_ERROR', detail, { apikey: req.apikey })
  }
}
