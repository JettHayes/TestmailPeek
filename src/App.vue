<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage, ElNotification } from 'element-plus'
import { ArrowLeft } from '@element-plus/icons-vue'
import type { EmailItem, ServerSearchFilters, TagMatchMode } from '@/types/email'
import type { AutoRefreshInterval } from '@/composables/useInbox'
import { useCredentials } from '@/composables/useCredentials'
import { useInbox } from '@/composables/useInbox'
import { useReadState } from '@/composables/useReadState'
import { useSavedTags } from '@/composables/useSavedTags'
import { useTheme } from '@/composables/useTheme'
import { copyToClipboard, formatSenderName } from '@/utils/formatters'
import TopCommandBar from '@/components/TopCommandBar.vue'
import InboxSidebar from '@/components/InboxSidebar.vue'
import EmailReader from '@/components/EmailReader.vue'
import OnboardingCard from '@/components/OnboardingCard.vue'
import AddressManagerDialog from '@/components/AddressManagerDialog.vue'
import WaitMailPopover from '@/components/WaitMailPopover.vue'

interface ScrubbedWindow extends Window {
  __PK_URL_APIKEY_SCRUBBED__?: boolean
}

const { preference: themePreference, resolvedTheme, setTheme } = useTheme()

const {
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
} = useCredentials()

const {
  savedTags,
  activeTagDraft,
  generatedAddress,
  randomizeTag,
  saveTag,
  removeTag,
} = useSavedTags()

const { isRead, markRead, toggleRead, markAllRead, clearReadState } = useReadState()

const {
  items,
  totalCount,
  nextOffset,
  hasMore,
  current,
  loading,
  detailLoading,
  isDemoMode,
  errorState,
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
} = useInbox({
  namespace,
  apikey,
  markRead,
  isRead,
})

const topBarRef = ref<InstanceType<typeof TopCommandBar> | null>(null)
const sidebarRef = ref<InstanceType<typeof InboxSidebar> | null>(null)

const addressDialogOpen = ref(false)
const waitDialogOpen = ref(false)
const waitInitialTag = ref('')
const hasLoadedOnce = ref(false)
const mobileReaderOpen = ref(false)
const isMobileViewport = ref(typeof window !== 'undefined' ? window.innerWidth <= 900 : false)

const composedAddressPreview = computed(() =>
  generatedAddress(namespace.value || 'your-namespace', activeTagDraft.value),
)

const hasActiveServerFilters = computed(() => {
  return Boolean(
    serverFilters.tag.trim() ||
      serverFilters.from.trim() ||
      serverFilters.subject.trim() ||
      serverFilters.body.trim() ||
      serverFilters.timestampFrom !== null ||
      serverFilters.timestampTo !== null,
  )
})

// Track known email IDs so auto-refresh can notify when genuinely new emails arrive
let knownIds = new Set<string>()
let allowAutoRefreshNotify = false

watch([namespace, apikey], () => {
  if (isDemoMode.value) return
  knownIds.clear()
  allowAutoRefreshNotify = false
  hasLoadedOnce.value = false
  mobileReaderOpen.value = false
})

watch(
  items,
  (nextList) => {
    if (allowAutoRefreshNotify && autoRefreshSeconds.value > 0 && !loading.value) {
      const newlyArrived = nextList.filter((item) => item.id && !knownIds.has(item.id))
      if (newlyArrived.length > 0) {
        const first = newlyArrived[0]
        ElNotification({
          title: newlyArrived.length > 1 ? `收到 ${newlyArrived.length} 封新邮件` : '收到新邮件',
          message: `${formatSenderName(first)}：${first.subject || '（无主题）'}`,
          type: 'success',
          duration: 4500,
        })
      }
    }
    knownIds = new Set(nextList.map((item) => item.id))
  },
  { flush: 'post' },
)

watch(errorState, (error) => {
  if (!error) return
  ElNotification({
    title: '邮件请求失败',
    message: error.retryAfterSeconds
      ? `${error.message}（建议 ${error.retryAfterSeconds} 秒后重试）`
      : error.message,
    type: 'error',
    duration: 6000,
  })
})

async function handleCopy(text: string, successMessage: string) {
  if (!text) return
  const ok = await copyToClipboard(text)
  if (ok) {
    ElMessage.success(successMessage)
  } else {
    ElMessage.error('复制失败，请手动复制')
  }
}

function handleRememberChange(val: boolean) {
  rememberCredentials.value = val
  persistCredentials({ remember: val })
  ElMessage.info(val ? '已开启本地记住凭证' : '已关闭记住凭证，API Key 仅保存在当前内存')
}

async function handleFetch(requestedOffset = 0, options?: { exitDemo?: boolean }) {
  const leavingDemo = Boolean(isDemoMode.value && options?.exitDemo && hasCredentials.value)
  if (leavingDemo) {
    exitDemoMode()
    knownIds = new Set()
    mobileReaderOpen.value = false
  }

  if (!isDemoMode.value) {
    if (!hasCredentials.value) {
      ElMessage.warning('请先填写 Namespace 和 API Key')
      topBarRef.value?.focusCredentials()
      return
    }
    persistCredentials()
  }

  allowAutoRefreshNotify = false
  const ok = await fetchEmails(requestedOffset, { exitDemo: options?.exitDemo })
  hasLoadedOnce.value = true
  if (ok) {
    allowAutoRefreshNotify = true
    if (requestedOffset === 0 && !current.value) {
      if (items.value.length > 0) {
        await selectEmail(items.value[0])
      } else {
        mobileReaderOpen.value = false
      }
    }
  }
}

async function handleVerifyConnection() {
  if (!hasCredentials.value) {
    ElMessage.warning('请先填写 Namespace 和 API Key')
    topBarRef.value?.focusCredentials()
    return
  }
  persistCredentials()
  const ok = await verifyConnection(() => setAutoRefresh(0))
  if (!ok && connectionStatus.value !== 'error') return
  if (ok) {
    ElMessage.success(connectionMessage.value || 'Testmail 连接验证成功')
    if (isDemoMode.value) {
      await handleFetch(0, { exitDemo: true })
    }
  } else {
    ElMessage.error(connectionMessage.value || '连接验证失败')
  }
}

function handleClearAll() {
  clearCredentials()
  clearReadState()
  resetInbox()
  hasLoadedOnce.value = false
  mobileReaderOpen.value = false
  allowAutoRefreshNotify = false
  knownIds = new Set()
  ElMessage.success('已清空凭证与收件箱数据')
}

function handleLoadDemo() {
  allowAutoRefreshNotify = false
  enterDemoMode()
  hasLoadedOnce.value = true
  if (current.value) {
    markRead(current.value.id)
  }
  ElMessage.success('已加载内置演示邮件')
}

async function handleSelectEmail(email: EmailItem) {
  if (isMobileViewport.value) mobileReaderOpen.value = true
  await selectEmail(email)
}

function handleMarkAllRead() {
  markAllRead(filteredItems.value.map((item) => item.id))
  ElMessage.success('已全部标为已读')
}

async function handleFilterByTag(tag: string) {
  serverFilters.tag = tag
  serverFilters.tagMatchMode = 'exact'
  await handleFetch(0)
}

async function handleApplyServerFilters(partial: Partial<ServerSearchFilters>) {
  Object.assign(serverFilters, partial)
  await handleFetch(0)
}

async function handleResetServerFilters() {
  resetServerFilters()
  await handleFetch(0)
}

function handleResetLocalFilters() {
  quickSearch.value = ''
  localFilter.value = 'all'
}

function handleSetAutoRefresh(sec: number) {
  const valid: AutoRefreshInterval = sec === 15 || sec === 30 || sec === 60 ? sec : 0
  setAutoRefresh(valid)
  if (valid > 0) {
    allowAutoRefreshNotify = true
    ElMessage.success(`已开启每 ${valid} 秒自动刷新`)
  } else {
    ElMessage.info('已关闭自动刷新')
  }
}

function handleSaveTag(tag: string, note: string) {
  const saved = saveTag(tag, note)
  if (saved) {
    ElMessage.success(`已保存常用 Tag #${saved.tag}`)
  }
}

function handleOpenWaitForTag(tag: string) {
  waitInitialTag.value = tag
  waitDialogOpen.value = true
}

async function handleStartWait(payload: {
  tag: string
  matchMode: TagMatchMode
  maxSeconds: number
}) {
  if (!isDemoMode.value && !hasCredentials.value) {
    ElMessage.warning('请先填写 Namespace 和 API Key')
    return
  }

  ElMessage.info(
    payload.tag ? `正在等待 #${payload.tag} 的新邮件...` : '正在等待当前命名空间的新邮件...',
  )

  allowAutoRefreshNotify = false
  const arrived = await startWaitingForMail(
    payload.tag,
    payload.matchMode,
    payload.maxSeconds,
    (email) => {
      ElNotification({
        title: email._otp ? `新邮件到达 · 验证码 ${email._otp}` : '新邮件到达',
        message: `${formatSenderName(email)}：${email.subject || '（无主题）'}`,
        type: 'success',
        duration: 6000,
      })
      waitDialogOpen.value = false
      if (isMobileViewport.value) {
        mobileReaderOpen.value = true
      }
    },
  )

  if (!waitingForMail.value && autoRefreshSeconds.value > 0) allowAutoRefreshNotify = true
  if (
    !arrived &&
    !waitingForMail.value &&
    !errorState.value &&
    waitElapsedSeconds.value >= waitMaxSeconds.value
  ) {
    ElMessage.info('等待已结束，暂未收到新邮件')
  }
}

function handleStopWait() {
  stopWaitingForMail()
  ElMessage.info('已停止等待新邮件')
}

function handleResize() {
  isMobileViewport.value = window.innerWidth <= 900
  if (!isMobileViewport.value) {
    mobileReaderOpen.value = false
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}

function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return

  if (event.key === 'Escape') {
    if (addressDialogOpen.value) {
      addressDialogOpen.value = false
      return
    }
    if (waitDialogOpen.value) {
      waitDialogOpen.value = false
      return
    }
    if (mobileReaderOpen.value) {
      mobileReaderOpen.value = false
      return
    }
  }

  if (isEditableElement(event.target)) return

  if (event.key === '/') {
    event.preventDefault()
    sidebarRef.value?.focusSearch()
    return
  }

  if (event.key === 'r' || event.key === 'R') {
    if (hasCredentials.value || isDemoMode.value) {
      event.preventDefault()
      void handleFetch(0)
    }
    return
  }

  if (
    event.key === 'j' ||
    event.key === 'J' ||
    event.key === 'ArrowDown' ||
    event.key === 'k' ||
    event.key === 'K' ||
    event.key === 'ArrowUp'
  ) {
    const list = filteredItems.value
    if (!list.length) return
    event.preventDefault()
    const currentIdx = current.value ? list.findIndex((m) => m.id === current.value?.id) : -1
    const isNext = event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown'
    const nextIdx = isNext
      ? currentIdx < list.length - 1
        ? currentIdx + 1
        : 0
      : currentIdx > 0
        ? currentIdx - 1
        : list.length - 1
    void handleSelectEmail(list[nextIdx])
  }
}

onMounted(() => {
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', handleKeydown)

  // Check if URL contained apikey (scrubbed either by index.html inline script or useCredentials)
  let inlineScrubbed = false
  try {
    inlineScrubbed =
      Boolean((window as ScrubbedWindow).__PK_URL_APIKEY_SCRUBBED__) ||
      window.sessionStorage.getItem('pk_url_apikey_scrubbed') === '1'
    window.sessionStorage.removeItem('pk_url_apikey_scrubbed')
  } catch {
    // ignore storage errors
  }

  if (urlApiKeyWarning.value || inlineScrubbed) {
    ElMessage.warning({
      message: '检测到 URL 中包含敏感 API Key，已自动清除地址栏参数，请勿在链接中暴露密钥',
      duration: 6000,
    })
  }

  // Auto-load inbox if credentials were already persisted
  if (hasCredentials.value) {
    void handleFetch(0)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="pk-app">
    <!-- Architectural vertical blueprint hairlines + diagonal aurora mesh -->
    <div class="pk-blueprint-bg" aria-hidden="true">
      <div class="pk-aurora-mesh"></div>
      <div class="pk-grid-guides">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>

    <!-- Top Command Bar -->
    <TopCommandBar
      ref="topBarRef"
      :namespace="namespace"
      :apikey="apikey"
      :remember-credentials="rememberCredentials"
      :connection-status="connectionStatus"
      :connection-message="connectionMessage"
      :tag-filter="serverFilters.tag"
      :tag-match-mode="serverFilters.tagMatchMode"
      :loading="loading"
      :has-items="items.length > 0"
      :is-demo-mode="isDemoMode"
      :auto-refresh-seconds="autoRefreshSeconds"
      :refresh-countdown="refreshCountdown"
      :waiting-for-mail="waitingForMail"
      :wait-elapsed-seconds="waitElapsedSeconds"
      :theme-preference="themePreference"
      :resolved-theme="resolvedTheme"
      @update:namespace="namespace = $event"
      @update:apikey="apikey = $event"
      @update:remember-credentials="handleRememberChange"
      @update:tag-filter="serverFilters.tag = $event"
      @update:tag-match-mode="serverFilters.tagMatchMode = $event"
      @fetch="handleFetch(0, { exitDemo: true })"
      @verify-connection="handleVerifyConnection"
      @clear-all="handleClearAll"
      @open-address-manager="addressDialogOpen = true"
      @open-wait-dialog="waitDialogOpen = true"
      @set-auto-refresh="handleSetAutoRefresh"
      @set-theme="setTheme"
      @load-demo="handleLoadDemo"
    />

    <!-- Main Two-Column Workspace -->
    <main class="pk-workspace">
      <InboxSidebar
        ref="sidebarRef"
        :items="items"
        :filtered-items="filteredItems"
        :total-count="totalCount"
        :current-id="current?.id ?? null"
        :loading="loading"
        :has-more="hasMore"
        :mobile="isMobileViewport"
        :quick-search="quickSearch"
        :local-filter="localFilter"
        :server-filters="serverFilters"
        :unread-count="unreadCount"
        :otp-count="otpCount"
        :attachment-count="attachmentCount"
        :html-count="htmlCount"
        :is-read="isRead"
        :hidden-on-mobile="isMobileViewport && mobileReaderOpen"
        @update:quick-search="quickSearch = $event"
        @update:local-filter="localFilter = $event"
        @select="handleSelectEmail"
        @toggle-read="toggleRead"
        @mark-all-read="handleMarkAllRead"
        @load-more="handleFetch(nextOffset)"
        @filter-by-tag="handleFilterByTag"
        @apply-server-filters="handleApplyServerFilters"
        @reset-server-filters="handleResetServerFilters"
        @reset-local-filters="handleResetLocalFilters"
        @load-demo="handleLoadDemo"
      />

      <section
        class="pk-reader-stage"
        :class="{ 'is-open-mobile': isMobileViewport && mobileReaderOpen }"
      >
        <div v-if="isMobileViewport && mobileReaderOpen" class="pk-mobile-back">
          <el-button size="small" @click="mobileReaderOpen = false">
            <el-icon class="el-icon--left"><ArrowLeft /></el-icon>
            返回收件箱
          </el-button>
        </div>

        <EmailReader
          v-if="current"
          :email="current"
          :detail-loading="detailLoading"
          :is-read="isRead(current.id)"
          @toggle-read="toggleRead"
          @copy="handleCopy"
          @filter-by-tag="handleFilterByTag"
        />

        <OnboardingCard
          v-else
          :error-state="errorState"
          :has-credentials="hasCredentials"
          :has-loaded-once="hasLoadedOnce"
          :has-active-filters="hasActiveServerFilters"
          :loading="loading"
          :namespace="namespace"
          @load-demo="handleLoadDemo"
          @retry="handleFetch(0)"
          @open-address-manager="addressDialogOpen = true"
          @reset-filters="handleResetServerFilters"
          @focus-credentials="topBarRef?.focusCredentials()"
          @verify-connection="handleVerifyConnection"
        />
      </section>
    </main>

    <!-- Modals -->
    <AddressManagerDialog
      v-model="addressDialogOpen"
      :namespace="namespace"
      :tag-draft="activeTagDraft"
      :generated-address="composedAddressPreview"
      :saved-tags="savedTags"
      @update:tag-draft="activeTagDraft = $event"
      @randomize="randomizeTag()"
      @save-tag="handleSaveTag"
      @remove-tag="removeTag"
      @use-filter="handleFilterByTag"
      @wait-for-tag="handleOpenWaitForTag"
      @copy-address="(addr) => handleCopy(addr, '测试收件地址已复制')"
    />

    <WaitMailPopover
      v-model="waitDialogOpen"
      :namespace="namespace"
      :has-credentials="hasCredentials || isDemoMode"
      :saved-tags="savedTags"
      :waiting="waitingForMail"
      :wait-tag="waitTag"
      :elapsed-seconds="waitElapsedSeconds"
      :max-seconds="waitMaxSeconds"
      :initial-tag="waitInitialTag"
      @start="handleStartWait"
      @stop="handleStopWait"
      @copy-address="(addr) => handleCopy(addr, '收件地址已复制')"
    />
  </div>
</template>
