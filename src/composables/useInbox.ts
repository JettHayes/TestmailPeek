import { computed, getCurrentScope, onScopeDispose, reactive, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type {
  EmailItem,
  EmailsApiRequest,
  InboxErrorState,
  LocalQuickFilter,
  ServerSearchFilters,
  TagMatchMode,
} from '@/types/email'
import { createDemoEmails, createIncomingMockEmail } from '@/services/mockData'
import { isAbortError, requestTestmailApi, TestmailApiError } from '@/services/testmailApi'
import { htmlToPlainText } from '@/utils/formatters'
import { extractOtpCode } from '@/utils/otpExtractor'

export type AutoRefreshInterval = 0 | 15 | 30 | 60

export interface UseInboxDeps {
  namespace: Ref<string>
  apikey: Ref<string>
  markRead: (id: string) => void
  isRead: (id: string) => boolean
}

const DEFAULT_PAGE_LIMIT = 30
const WAIT_SLICE_TIMEOUT_MS = 7500
const WAIT_CLIENT_TIMEOUT_MS = 12000

function createDefaultFilters(): ServerSearchFilters {
  return {
    tag: '',
    tagMatchMode: 'prefix',
    from: '',
    subject: '',
    body: '',
    timestampFrom: null,
    timestampTo: null,
    sortField: 'timestamp',
    sortOrder: 'desc',
  }
}

function emailHasHtml(email: EmailItem): boolean {
  if (typeof email.hasHtml === 'boolean') return email.hasHtml
  return Boolean(email.html && email.html.trim())
}

function enrichEmail(email: EmailItem): EmailItem {
  const derivedText =
    email._derivedText ||
    (email.text && email.text.trim() ? email.text : email.html ? htmlToPlainText(email.html) : '')

  const enriched: EmailItem = {
    ...email,
    hasHtml: emailHasHtml(email),
    _derivedText: derivedText,
  }

  enriched._otp = extractOtpCode(enriched)
  return enriched
}

function deduplicateEmails(list: EmailItem[]): EmailItem[] {
  const seen = new Set<string>()
  const result: EmailItem[] = []
  for (const item of list) {
    if (!item.id || seen.has(item.id)) continue
    seen.add(item.id)
    result.push(item)
  }
  return result
}

function applyLocalServerFilters(emails: EmailItem[], filters: ServerSearchFilters): EmailItem[] {
  const tagNeedle = filters.tag.trim().toLowerCase()
  const fromNeedle = filters.from.trim().toLowerCase()
  const subjectNeedle = filters.subject.trim().toLowerCase()
  const bodyNeedle = filters.body.trim().toLowerCase()

  const filtered = emails.filter((item) => {
    if (tagNeedle) {
      const itemTag = (item.tag ?? '').toLowerCase()
      if (filters.tagMatchMode === 'exact') {
        if (itemTag !== tagNeedle) return false
      } else if (!itemTag.startsWith(tagNeedle)) {
        return false
      }
    }

    if (fromNeedle && !(item.from ?? '').toLowerCase().includes(fromNeedle)) {
      return false
    }

    if (subjectNeedle && !(item.subject ?? '').toLowerCase().includes(subjectNeedle)) {
      return false
    }

    if (bodyNeedle) {
      const haystack = `${item.text ?? ''}\n${item._derivedText ?? ''}`.toLowerCase()
      if (!haystack.includes(bodyNeedle)) return false
    }

    if (filters.timestampFrom !== null && item.timestamp < filters.timestampFrom) {
      return false
    }

    if (filters.timestampTo !== null && item.timestamp > filters.timestampTo) {
      return false
    }

    return true
  })

  return sortEmails(filtered, filters)
}

function sortEmails(emails: EmailItem[], filters: ServerSearchFilters): EmailItem[] {
  const direction = filters.sortOrder === 'asc' ? 1 : -1
  return [...emails].sort((a, b) => {
    switch (filters.sortField) {
      case 'subject':
        return (a.subject ?? '').localeCompare(b.subject ?? '') * direction
      case 'from':
        return (a.from ?? '').localeCompare(b.from ?? '') * direction
      case 'tag':
        return (a.tag ?? '').localeCompare(b.tag ?? '') * direction
      case 'spam_score':
        return ((a.spam_score ?? -1) - (b.spam_score ?? -1)) * direction
      case 'timestamp':
      default:
        return (a.timestamp - b.timestamp) * direction
    }
  })
}

function delayWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = (): void => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export function useInbox(deps: UseInboxDeps) {
  const items = ref<EmailItem[]>([])
  const totalCount = ref<number>(0)
  const offset = ref<number>(0)
  const nextOffset = ref<number>(0)
  const serverHasMore = ref<boolean>(false)
  const current = ref<EmailItem | null>(null)
  const loading = ref<boolean>(false)
  const detailLoading = ref<boolean>(false)
  const isDemoMode = ref<boolean>(false)
  const errorState = ref<InboxErrorState | null>(null)
  const apiSource = ref<'graphql' | 'json-fallback' | 'mock' | null>(null)

  const serverFilters = reactive<ServerSearchFilters>(createDefaultFilters())
  const quickSearch = ref<string>('')
  const localFilter = ref<LocalQuickFilter>('all')

  // Demo backing store so livequery mock emails persist across demo refreshes/filters
  let demoPool: EmailItem[] = []
  let lastListQuery = ''

  // In-memory full detail cache & request cancellation controllers
  const detailCache = new Map<string, EmailItem>()
  let listAbortController: AbortController | null = null
  let activeListSeq = 0
  let detailAbortController: AbortController | null = null
  let activeDetailSeq = 0

  // Auto-refresh state
  const autoRefreshSeconds = ref<AutoRefreshInterval>(0)
  const refreshCountdown = ref<number>(0)
  let autoRefreshTimer: number | null = null

  // LiveQuery wait state
  const waitingForMail = ref<boolean>(false)
  const waitTag = ref<string>('')
  const waitElapsedSeconds = ref<number>(0)
  const waitMaxSeconds = ref<number>(60)
  let waitAbortController: AbortController | null = null
  let waitTicker: number | null = null

  const hasMore = computed<boolean>(() => !isDemoMode.value && serverHasMore.value)

  const unreadCount = computed<number>(
    () => items.value.filter((item) => !deps.isRead(item.id)).length,
  )

  const otpCount = computed<number>(
    () => items.value.filter((item) => Boolean(item._otp)).length,
  )

  const attachmentCount = computed<number>(
    () => items.value.filter((item) => (item.attachments?.length ?? 0) > 0).length,
  )

  const htmlCount = computed<number>(
    () => items.value.filter((item) => emailHasHtml(item)).length,
  )

  const filteredItems = computed<EmailItem[]>(() => {
    const query = quickSearch.value.trim().toLowerCase()

    return items.value.filter((item) => {
      switch (localFilter.value) {
        case 'unread':
          if (deps.isRead(item.id)) return false
          break
        case 'otp':
          if (!item._otp) return false
          break
        case 'attachments':
          if ((item.attachments?.length ?? 0) === 0) return false
          break
        case 'html':
          if (!emailHasHtml(item)) return false
          break
        case 'all':
        default:
          break
      }

      if (!query) return true

      const haystack = [
        item.subject,
        item.from,
        item.to,
        item.tag,
        item._otp,
        item.text,
        item._derivedText,
      ]
        .filter(Boolean)
        .join('\n')
        .toLowerCase()

      return haystack.includes(query)
    })
  })

  function mergeWithDetailCache(email: EmailItem): EmailItem {
    const cached = detailCache.get(email.id)
    if (cached && cached._detailLoaded) {
      return enrichEmail({
        ...email,
        ...cached,
        _detailLoaded: true,
      })
    }
    return enrichEmail(email)
  }

  function stopAutoRefreshTimer(): void {
    if (autoRefreshTimer !== null) {
      window.clearInterval(autoRefreshTimer)
      autoRefreshTimer = null
    }
  }

  function setAutoRefresh(sec: AutoRefreshInterval): void {
    autoRefreshSeconds.value = sec
    stopAutoRefreshTimer()

    if (sec === 0) {
      refreshCountdown.value = 0
      return
    }

    refreshCountdown.value = sec
    autoRefreshTimer = window.setInterval(() => {
      // Automatically pause countdown when page tab is hidden or another fetch/wait is active
      if (typeof document !== 'undefined' && document.hidden) {
        return
      }
      if (loading.value || waitingForMail.value) {
        return
      }
      if (refreshCountdown.value > 1) {
        refreshCountdown.value -= 1
      } else {
        refreshCountdown.value = autoRefreshSeconds.value
        void fetchEmails(0, { silent: true })
      }
    }, 1000)
  }

  function exitDemoMode(): void {
    if (!isDemoMode.value) return
    stopWaitingForMail()
    if (detailAbortController) {
      detailAbortController.abort()
      detailAbortController = null
    }
    isDemoMode.value = false
    demoPool = []
    lastListQuery = ''
    detailCache.clear()
    items.value = []
    totalCount.value = 0
    offset.value = 0
    nextOffset.value = 0
    serverHasMore.value = false
    current.value = null
    errorState.value = null
    apiSource.value = null
  }

  async function fetchEmails(
    requestedOffset = 0,
    options?: { silent?: boolean; exitDemo?: boolean },
  ): Promise<boolean> {
    let targetOffset = Math.max(0, requestedOffset)
    const silent = options?.silent ?? false
    const ns = deps.namespace.value.trim()
    const key = deps.apikey.value.trim()

    // Leave demo mode cleanly when the user submits real credentials
    if (isDemoMode.value && options?.exitDemo && ns && key) {
      exitDemoMode()
    }

    if (isDemoMode.value) {
      const selectedIdBefore = current.value?.id ?? null
      if (demoPool.length === 0) {
        demoPool = createDemoEmails().map((item) => enrichEmail(item))
      }
      const filteredDemo = applyLocalServerFilters(demoPool, serverFilters)
      items.value = deduplicateEmails(filteredDemo)
      totalCount.value = items.value.length
      offset.value = 0
      nextOffset.value = items.value.length
      serverHasMore.value = false
      apiSource.value = 'mock'
      errorState.value = null

      if (selectedIdBefore) {
        const matched = items.value.find((m) => m.id === selectedIdBefore)
        current.value = matched ?? null
      }
      return true
    }

    if (!ns || !key) {
      return false
    }

    // Cancel any in-flight list request
    if (listAbortController) {
      listAbortController.abort()
    }
    const controller = new AbortController()
    listAbortController = controller
    const seq = ++activeListSeq

    if (!silent) {
      loading.value = true
    }

    const payload: EmailsApiRequest = {
      action: 'list',
      namespace: ns,
      apikey: key,
      limit: DEFAULT_PAGE_LIMIT,
      offset: targetOffset,
      sort_field: serverFilters.sortField,
      sort_order: serverFilters.sortOrder,
    }

    const trimmedTag = serverFilters.tag.trim()
    if (trimmedTag) {
      if (serverFilters.tagMatchMode === 'exact') {
        payload.tag = trimmedTag
      } else {
        payload.tag_prefix = trimmedTag
      }
    }
    if (serverFilters.from.trim()) payload.from = serverFilters.from.trim()
    if (serverFilters.subject.trim()) payload.subject = serverFilters.subject.trim()
    if (serverFilters.body.trim()) payload.body = serverFilters.body.trim()
    if (serverFilters.timestampFrom !== null) payload.timestamp_from = serverFilters.timestampFrom
    if (serverFilters.timestampTo !== null) payload.timestamp_to = serverFilters.timestampTo
    const queryKey = JSON.stringify({ ...payload, apikey: undefined, offset: undefined })
    if (targetOffset > 0 && queryKey !== lastListQuery) {
      targetOffset = 0
      payload.offset = 0
    }

    try {
      const response = await requestTestmailApi(payload, { signal: controller.signal })
      if (seq !== activeListSeq || controller.signal.aborted) {
        return false
      }

      const incoming = (response.emails ?? []).map((item) => mergeWithDetailCache(item))
      const mergedList =
        targetOffset > 0
          ? deduplicateEmails([...items.value, ...incoming])
          : deduplicateEmails(incoming)

      items.value = mergedList
      const resolvedTotal =
        typeof response.count === 'number' && response.count >= mergedList.length
          ? response.count
          : mergedList.length
      const resolvedNextOffset =
        typeof response.nextOffset === 'number'
          ? response.nextOffset
          : targetOffset + incoming.length
      totalCount.value = resolvedTotal
      offset.value = targetOffset
      nextOffset.value = resolvedNextOffset
      serverHasMore.value =
        typeof response.hasMore === 'boolean'
          ? response.hasMore
          : incoming.length > 0 && resolvedNextOffset < resolvedTotal
      apiSource.value = response.source ?? null
      errorState.value = null

      // A first-page background refresh cannot exclude emails on pages it did not fetch
      const preserveLaterPageSelection = silent && queryKey === lastListQuery && serverHasMore.value
      lastListQuery = queryKey

      // Reconcile the response-time selection so a pending request cannot undo user navigation
      const selectedId = current.value?.id
      if (selectedId) {
        const refreshedMatch = mergedList.find((m) => m.id === selectedId)
        if (refreshedMatch) {
          current.value = refreshedMatch
        } else if (targetOffset === 0 && !preserveLaterPageSelection) {
          if (detailAbortController) {
            detailAbortController.abort()
            detailAbortController = null
          }
          current.value = null
        }
      }

      return true
    } catch (error) {
      if (seq !== activeListSeq || controller.signal.aborted || isAbortError(error)) {
        return false
      }

      if (error instanceof TestmailApiError) {
        errorState.value = {
          code: error.code,
          message: error.message,
          retryAfterSeconds: error.retryAfterSeconds,
        }
        // Automatically pause auto-refresh on rate limiting to avoid further throttling
        if (error.code === 'RATE_LIMITED' && autoRefreshSeconds.value > 0) {
          setAutoRefresh(0)
        }
      } else {
        errorState.value = {
          code: 'NETWORK_ERROR',
          message: '获取邮件列表失败，请稍后重试',
        }
      }
      return false
    } finally {
      if (seq === activeListSeq) {
        loading.value = false
        if (listAbortController === controller) {
          listAbortController = null
        }
      }
    }
  }

  async function selectEmail(email: EmailItem): Promise<void> {
    detailAbortController?.abort()
    detailAbortController = null
    const seq = ++activeDetailSeq
    deps.markRead(email.id)

    const cached = detailCache.get(email.id)
    if (cached && cached._detailLoaded) {
      const enrichedCached = enrichEmail({ ...email, ...cached, _detailLoaded: true })
      current.value = enrichedCached
      detailLoading.value = false
      return
    }

    current.value = email

    if (email._detailLoaded || isDemoMode.value) {
      detailLoading.value = false
      return
    }

    const ns = deps.namespace.value.trim()
    const key = deps.apikey.value.trim()
    if (!ns || !key) return

    const controller = new AbortController()
    detailAbortController = controller
    detailLoading.value = true

    try {
      const response = await requestTestmailApi(
        {
          action: 'detail',
          namespace: ns,
          apikey: key,
          emailId: email.id,
          // Narrow the JSON fallback to the selected message's timestamp.
          ...(email.timestamp > 0
            ? { timestamp_from: email.timestamp - 1, timestamp_to: email.timestamp + 1 }
            : {}),
        },
        { signal: controller.signal },
      )

      if (seq !== activeDetailSeq || controller.signal.aborted) return

      if (response.email?.id === email.id) {
        const detailed = enrichEmail({
          ...email,
          ...response.email,
          _detailLoaded: true,
        })
        detailCache.set(detailed.id, detailed)
        if (detailCache.size > 60) {
          const oldest = detailCache.keys().next().value
          if (oldest !== undefined) detailCache.delete(oldest)
        }

        // Update item in list in-place
        const idx = items.value.findIndex((item) => item.id === detailed.id)
        if (idx !== -1) {
          const nextItems = [...items.value]
          nextItems[idx] = detailed
          items.value = nextItems
        }

        // Only update current selection if user is still viewing this email
        if (current.value?.id === detailed.id) {
          current.value = detailed
        }
      } else {
        errorState.value = { code: 'UPSTREAM_ERROR', message: '邮件已过期或不存在，请刷新收件箱' }
      }
    } catch (error) {
      if (seq !== activeDetailSeq || controller.signal.aborted || isAbortError(error)) {
        return
      }
      if (error instanceof TestmailApiError) {
        if (error.code === 'RATE_LIMITED') setAutoRefresh(0)
        errorState.value = {
          code: error.code,
          message: error.message,
          retryAfterSeconds: error.retryAfterSeconds,
        }
      }
    } finally {
      if (seq === activeDetailSeq) {
        detailLoading.value = false
        if (detailAbortController === controller) {
          detailAbortController = null
        }
      }
    }
  }

  function clearWaitTicker(): void {
    if (waitTicker !== null) {
      window.clearInterval(waitTicker)
      waitTicker = null
    }
  }

  function stopWaitingForMail(): void {
    if (waitAbortController) {
      waitAbortController.abort()
      waitAbortController = null
    }
    clearWaitTicker()
    waitingForMail.value = false
  }

  function integrateArrivedEmail(arrived: EmailItem): EmailItem {
    const enriched = enrichEmail(arrived)

    // Waiting may target a different tag. Show the arrival without mixing inboxes.
    if (applyLocalServerFilters([enriched], serverFilters).length > 0) {
      const existed = items.value.some((item) => item.id === enriched.id)
      const updated = deduplicateEmails([enriched, ...items.value])
      items.value = sortEmails(updated, serverFilters)
      if (!existed) totalCount.value += 1
    }

    if (isDemoMode.value) {
      demoPool = deduplicateEmails([enriched, ...demoPool])
    }

    return enriched
  }

  async function startWaitingForMail(
    tag: string,
    matchMode: TagMatchMode,
    maxSeconds = 60,
    onArrived?: (email: EmailItem) => void,
  ): Promise<EmailItem | null> {
    stopWaitingForMail()

    const cleanTag = tag.trim()
    const boundedMax = Math.max(5, Math.min(300, Math.round(maxSeconds)))
    const controller = new AbortController()
    waitAbortController = controller

    waitingForMail.value = true
    waitTag.value = cleanTag
    waitElapsedSeconds.value = 0
    waitMaxSeconds.value = boundedMax
    errorState.value = null

    const startedAtMs = Date.now()
    // 2s clock-skew buffer so emails arriving right as wait starts are captured
    const timestampFromMs = startedAtMs - 2000
    const knownIds = new Set(items.value.map((item) => item.id))

    waitTicker = window.setInterval(() => {
      waitElapsedSeconds.value = Math.min(
        boundedMax,
        Math.floor((Date.now() - startedAtMs) / 1000),
      )
    }, 1000)

    try {
      if (isDemoMode.value) {
        const mockDelayMs = Math.min(2500, boundedMax * 1000)
        await delayWithAbort(mockDelayMs, controller.signal)
        if (controller.signal.aborted) return null

        const incoming = createIncomingMockEmail(
          deps.namespace.value.trim() || 'demo',
          cleanTag || 'live',
        )
        const integrated = integrateArrivedEmail(incoming)
        stopWaitingForMail()
        void selectEmail(integrated)
        onArrived?.(integrated)
        return integrated
      }

      const ns = deps.namespace.value.trim()
      const key = deps.apikey.value.trim()
      if (!ns || !key) {
        stopWaitingForMail()
        return null
      }

      while (!controller.signal.aborted) {
        const elapsedMs = Date.now() - startedAtMs
        const remainingMs = boundedMax * 1000 - elapsedMs
        if (remainingMs <= 0) {
          break
        }

        const sliceTimeoutMs = Math.min(WAIT_SLICE_TIMEOUT_MS, remainingMs)
        const payload: EmailsApiRequest = {
          action: 'wait',
          namespace: ns,
          apikey: key,
          timestamp_from: timestampFromMs,
          timeout_ms: sliceTimeoutMs,
        }

        if (cleanTag) {
          if (matchMode === 'exact') {
            payload.tag = cleanTag
          } else {
            payload.tag_prefix = cleanTag
          }
        }

        try {
          const response = await requestTestmailApi(payload, {
            signal: controller.signal,
            timeoutMs: Math.min(WAIT_CLIENT_TIMEOUT_MS, remainingMs),
          })
          if (controller.signal.aborted || Date.now() - startedAtMs >= boundedMax * 1000) {
            return null
          }

          const candidates: EmailItem[] = []
          if (response.email) candidates.push(response.email)
          if (response.emails && response.emails.length > 0) {
            candidates.push(...response.emails)
          }

          const fresh = candidates.find((c) => c.id && !knownIds.has(c.id))
          if (fresh) {
            const integrated = integrateArrivedEmail(fresh)
            stopWaitingForMail()
            void selectEmail(integrated)
            onArrived?.(integrated)
            return integrated
          }

          if (response.livequeryTimeout || response.result === 'timeout') {
            continue
          }

          // Small pause before next poll slice if upstream returned immediately with no new email
          const timeLeft = boundedMax * 1000 - (Date.now() - startedAtMs)
          await delayWithAbort(Math.min(1000, Math.max(0, timeLeft)), controller.signal)
        } catch (error) {
          if (isAbortError(error) || controller.signal.aborted) {
            return null
          }

          if (error instanceof TestmailApiError) {
            if (error.code === 'TIMEOUT') {
              // Bounded slice timed out; continue loop until maxSeconds
              continue
            }
            errorState.value = {
              code: error.code,
              message: error.message,
              retryAfterSeconds: error.retryAfterSeconds,
            }
            if (error.code === 'RATE_LIMITED' && autoRefreshSeconds.value > 0) {
              setAutoRefresh(0)
            }
            return null
          }

          errorState.value = {
            code: 'NETWORK_ERROR',
            message: '等待新邮件时发生网络错误',
          }
          return null
        }
      }

      return null
    } catch (error) {
      if (isAbortError(error)) {
        return null
      }
      return null
    } finally {
      if (waitAbortController === controller) {
        if (Date.now() - startedAtMs >= boundedMax * 1000) waitElapsedSeconds.value = boundedMax
        stopWaitingForMail()
      }
    }
  }

  function enterDemoMode(): void {
    stopAutoRefreshTimer()
    autoRefreshSeconds.value = 0
    refreshCountdown.value = 0
    stopWaitingForMail()

    if (listAbortController) {
      listAbortController.abort()
      listAbortController = null
    }
    if (detailAbortController) {
      detailAbortController.abort()
      detailAbortController = null
    }

    isDemoMode.value = true
    errorState.value = null
    apiSource.value = 'mock'
    resetServerFilters()
    quickSearch.value = ''
    localFilter.value = 'all'

    demoPool = createDemoEmails().map((item) => enrichEmail(item))
    items.value = [...demoPool]
    totalCount.value = demoPool.length
    offset.value = 0
    current.value = demoPool[0] ?? null
  }

  function resetServerFilters(): void {
    const defaults = createDefaultFilters()
    serverFilters.tag = defaults.tag
    serverFilters.tagMatchMode = defaults.tagMatchMode
    serverFilters.from = defaults.from
    serverFilters.subject = defaults.subject
    serverFilters.body = defaults.body
    serverFilters.timestampFrom = defaults.timestampFrom
    serverFilters.timestampTo = defaults.timestampTo
    serverFilters.sortField = defaults.sortField
    serverFilters.sortOrder = defaults.sortOrder
  }

  function resetInbox(): void {
    setAutoRefresh(0)
    stopWaitingForMail()

    if (listAbortController) {
      listAbortController.abort()
      listAbortController = null
    }
    if (detailAbortController) {
      detailAbortController.abort()
      detailAbortController = null
    }

    items.value = []
    totalCount.value = 0
    offset.value = 0
    nextOffset.value = 0
    serverHasMore.value = false
    current.value = null
    loading.value = false
    detailLoading.value = false
    isDemoMode.value = false
    errorState.value = null
    apiSource.value = null
    quickSearch.value = ''
    localFilter.value = 'all'
    demoPool = []
    lastListQuery = ''
    detailCache.clear()
  }

  // Invalidate the entire previous session before any pending request can update the UI.
  watch(
    [deps.namespace, deps.apikey],
    () => {
      if (!isDemoMode.value) resetInbox()
    },
    { flush: 'sync' },
  )

  const handleVisibilityChange = (): void => {
    if (
      typeof document !== 'undefined' &&
      !document.hidden &&
      autoRefreshSeconds.value > 0 &&
      refreshCountdown.value <= 0
    ) {
      refreshCountdown.value = autoRefreshSeconds.value
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      stopAutoRefreshTimer()
      stopWaitingForMail()
      if (listAbortController) listAbortController.abort()
      if (detailAbortController) detailAbortController.abort()
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    })
  }

  return {
    items,
    totalCount,
    offset,
    nextOffset,
    hasMore,
    current,
    loading,
    detailLoading,
    isDemoMode,
    errorState,
    apiSource,
    serverFilters,
    quickSearch,
    localFilter,
    filteredItems,
    unreadCount,
    otpCount,
    attachmentCount,
    htmlCount,
    fetchEmails,
    selectEmail,
    autoRefreshSeconds,
    refreshCountdown,
    setAutoRefresh,
    waitingForMail,
    waitTag,
    waitElapsedSeconds,
    waitMaxSeconds,
    startWaitingForMail,
    stopWaitingForMail,
    enterDemoMode,
    exitDemoMode,
    resetInbox,
    resetServerFilters,
  }
}
