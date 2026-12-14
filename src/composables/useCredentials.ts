import { computed, ref, watch } from 'vue'
import type { ConnectionStatus } from '@/types/email'
import { requestTestmailApi, TestmailApiError } from '@/services/testmailApi'

const KEY_REMEMBER = 'pk_remember_creds'
const KEY_NAMESPACE = 'pk_namespace'
const KEY_APIKEY = 'pk_apikey'

const SENSITIVE_PARAM_KEYS = new Set(['apikey', 'api_key'])

function safeLocalGet(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeLocalSet(key: string, value: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors
  }
}

function safeLocalRemove(key: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
}

function safeSessionGet(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSessionSet(key: string, value: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // Ignore storage errors
  }
}

function safeSessionRemove(key: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
}

function scrubHashApiKey(hash: string): { cleanedHash: string; foundSecret: boolean } {
  if (!hash || !hash.startsWith('#')) {
    return { cleanedHash: hash, foundSecret: false }
  }

  const raw = hash.slice(1)
  let foundSecret = false

  // Case 1: Hash contains query params like #/inbox?apikey=xxx
  const qIndex = raw.indexOf('?')
  if (qIndex !== -1) {
    const prefix = raw.slice(0, qIndex)
    const params = new URLSearchParams(raw.slice(qIndex + 1))
    const keysToDelete: string[] = []
    params.forEach((_val, key) => {
      if (SENSITIVE_PARAM_KEYS.has(key.toLowerCase())) {
        keysToDelete.push(key)
        foundSecret = true
      }
    })
    keysToDelete.forEach((k) => params.delete(k))
    const qs = params.toString()
    return {
      cleanedHash: qs ? `#${prefix}?${qs}` : prefix ? `#${prefix}` : '',
      foundSecret,
    }
  }

  // Case 2: Hash itself is key=value pairs like #apikey=xxx&namespace=abc
  if (raw.includes('=')) {
    const params = new URLSearchParams(raw)
    const keysToDelete: string[] = []
    params.forEach((_val, key) => {
      if (SENSITIVE_PARAM_KEYS.has(key.toLowerCase())) {
        keysToDelete.push(key)
        foundSecret = true
      }
    })
    if (foundSecret) {
      keysToDelete.forEach((k) => params.delete(k))
      const qs = params.toString()
      return { cleanedHash: qs ? `#${qs}` : '', foundSecret: true }
    }
  }

  return { cleanedHash: hash, foundSecret: false }
}

function inspectAndScrubUrl(): { foundApiKey: boolean; urlNamespace: string } {
  if (typeof window === 'undefined') {
    return { foundApiKey: false, urlNamespace: '' }
  }

  let foundApiKey = false
  let urlNamespace = ''

  try {
    const url = new URL(window.location.href)
    const keysToDelete: string[] = []

    url.searchParams.forEach((value, key) => {
      const lower = key.toLowerCase()
      if (SENSITIVE_PARAM_KEYS.has(lower)) {
        keysToDelete.push(key)
        foundApiKey = true
      } else if (lower === 'namespace' && !urlNamespace) {
        urlNamespace = value.trim()
      }
    })

    keysToDelete.forEach((k) => url.searchParams.delete(k))

    const { cleanedHash, foundSecret } = scrubHashApiKey(url.hash)
    if (foundSecret) {
      foundApiKey = true
      url.hash = cleanedHash
    }

    if (foundApiKey) {
      const cleanedRelativeUrl = `${url.pathname}${url.search}${url.hash}`
      window.history.replaceState(window.history.state, '', cleanedRelativeUrl)
    }
  } catch {
    // Ignore malformed URL errors
  }

  return { foundApiKey, urlNamespace }
}

const namespace = ref<string>('')
const apikey = ref<string>('')
const rememberCredentials = ref<boolean>(false)
const connectionStatus = ref<ConnectionStatus>('idle')
const connectionMessage = ref<string>('')
const urlApiKeyWarning = ref<boolean>(false)

let verification: AbortController | null = null
watch(
  [namespace, apikey],
  () => {
    verification?.abort()
    verification = null
    connectionStatus.value = 'idle'
    connectionMessage.value = ''
  },
  { flush: 'sync' },
)

let initialized = false

function initializeOnce(): void {
  if (initialized) return
  initialized = true

  // 1. Immediately scrub any apikey/api_key from URL search or hash (NEVER read apikey from URL)
  const { foundApiKey, urlNamespace } = inspectAndScrubUrl()
  if (foundApiKey) {
    urlApiKeyWarning.value = true
  }

  // 2. Determine remember preference & hydrate stored credentials
  const storedRemember = safeLocalGet(KEY_REMEMBER)
  const storedLocalApiKey = safeLocalGet(KEY_APIKEY) ?? ''
  const storedLocalNs = safeLocalGet(KEY_NAMESPACE) ?? ''

  if (storedRemember === 'true' || (storedRemember === null && Boolean(storedLocalApiKey))) {
    rememberCredentials.value = true
    namespace.value = storedLocalNs.trim()
    apikey.value = storedLocalApiKey.trim()
  } else {
    rememberCredentials.value = false
    // Ensure no stale API key remains in localStorage when remember is disabled
    safeLocalRemove(KEY_APIKEY)
    namespace.value = (safeSessionGet(KEY_NAMESPACE) ?? storedLocalNs).trim()
    apikey.value = ''
  }

  // Allow non-sensitive namespace from URL query only if none loaded yet
  if (!namespace.value && urlNamespace) {
    namespace.value = urlNamespace
  }
}

const hasCredentials = computed<boolean>(
  () => namespace.value.trim().length > 0 && apikey.value.trim().length > 0,
)

function persistCredentials(options?: {
  namespace?: string
  apikey?: string
  remember?: boolean
}): void {
  if (options?.namespace !== undefined) {
    namespace.value = options.namespace
  }
  if (options?.apikey !== undefined) {
    apikey.value = options.apikey
  }
  if (options?.remember !== undefined) {
    rememberCredentials.value = options.remember
  }

  const cleanNs = namespace.value.trim()
  const cleanKey = apikey.value.trim()
  namespace.value = cleanNs
  apikey.value = cleanKey

  safeLocalSet(KEY_REMEMBER, rememberCredentials.value ? 'true' : 'false')

  if (rememberCredentials.value) {
    if (cleanNs) safeLocalSet(KEY_NAMESPACE, cleanNs)
    else safeLocalRemove(KEY_NAMESPACE)

    if (cleanKey) safeLocalSet(KEY_APIKEY, cleanKey)
    else safeLocalRemove(KEY_APIKEY)

    safeSessionRemove(KEY_NAMESPACE)
  } else {
    // Keep apikey strictly in memory when rememberCredentials is false
    safeLocalRemove(KEY_APIKEY)
    safeLocalRemove(KEY_NAMESPACE)

    if (cleanNs) safeSessionSet(KEY_NAMESPACE, cleanNs)
    else safeSessionRemove(KEY_NAMESPACE)
  }
}

function clearCredentials(): void {
  namespace.value = ''
  apikey.value = ''
  connectionStatus.value = 'idle'
  connectionMessage.value = ''

  safeLocalRemove(KEY_NAMESPACE)
  safeLocalRemove(KEY_APIKEY)
  safeLocalRemove(KEY_REMEMBER)
  safeSessionRemove(KEY_NAMESPACE)
}

async function verifyConnection(onRateLimit?: () => void): Promise<boolean> {
  const cleanNs = namespace.value.trim()
  const cleanKey = apikey.value.trim()

  if (!cleanNs || !cleanKey) {
    connectionStatus.value = 'error'
    connectionMessage.value = '请先填写 Namespace 和 API Key'
    return false
  }

  verification?.abort()
  const controller = new AbortController()
  verification = controller
  connectionStatus.value = 'verifying'
  connectionMessage.value = '正在验证 Testmail 连接...'

  try {
    await requestTestmailApi(
      { action: 'verify', namespace: cleanNs, apikey: cleanKey },
      { signal: controller.signal },
    )
    if (controller.signal.aborted) return false

    connectionStatus.value = 'connected'
    connectionMessage.value = '连接成功，Namespace 与 API Key 有效'
    return true
  } catch (error) {
    if (controller.signal.aborted) return false
    connectionStatus.value = 'error'

    if (error instanceof TestmailApiError) {
      switch (error.code) {
        case 'AUTH_FAILED':
          connectionMessage.value = '认证失败：Namespace 或 API Key 无效，请核对后重试'
          break
        case 'RATE_LIMITED':
          onRateLimit?.()
          connectionMessage.value = error.retryAfterSeconds
            ? `触发频率限制：请在 ${error.retryAfterSeconds} 秒后重试`
            : '触发频率限制：请稍后再试'
          break
        case 'NETWORK_ERROR':
          connectionMessage.value = '网络连接失败：无法访问 /api/emails 代理服务'
          break
        case 'TIMEOUT':
          connectionMessage.value = '连接超时：Testmail 上游响应过慢，请稍后重试'
          break
        default:
          connectionMessage.value = error.message || '连接验证失败，请稍后重试'
          break
      }
    } else {
      connectionMessage.value = '连接验证发生未知错误，请稍后重试'
    }

    return false
  } finally {
    if (verification === controller) verification = null
  }
}

export function useCredentials() {
  initializeOnce()

  return {
    namespace,
    apikey,
    rememberCredentials,
    connectionStatus,
    connectionMessage,
    urlApiKeyWarning,
    hasCredentials,
    persistCredentials,
    clearCredentials,
    verifyConnection,
  }
}
