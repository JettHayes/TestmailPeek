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
  // Client-side computed/cached metadata (not from Testmail server)
  _detailLoaded?: boolean
  _otp?: string | null
  _derivedText?: string
}

export type SortField = 'timestamp' | 'subject' | 'from' | 'tag' | 'spam_score'
export type SortOrder = 'desc' | 'asc'
export type TagMatchMode = 'prefix' | 'exact'

export interface ServerSearchFilters {
  tag: string
  tagMatchMode: TagMatchMode
  from: string
  subject: string
  body: string
  timestampFrom: number | null
  timestampTo: number | null
  sortField: SortField
  sortOrder: SortOrder
}

export type LocalQuickFilter = 'all' | 'unread' | 'otp' | 'attachments' | 'html'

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

export interface SavedTag {
  id: string
  tag: string
  note: string
  createdAt: number
}

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export interface ExtractedLink {
  href: string
  label: string
}

export interface SanitizedHtmlResult {
  srcdoc: string
  blockedExternalCount: number
}

export type ConnectionStatus = 'idle' | 'verifying' | 'connected' | 'error'

export interface InboxErrorState {
  code: ApiErrorCode
  message: string
  retryAfterSeconds?: number
}
