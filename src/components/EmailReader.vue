<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ArrowDown,
  Check,
  CopyDocument,
  Document,
  Download,
  Lock,
  Message,
  Paperclip,
  Picture,
  TopRight,
  WarningFilled,
} from '@element-plus/icons-vue'
import type { EmailItem } from '@/types/email'
import { exportEmailAsHtml, exportEmailAsJson, exportEmailAsTxt } from '@/utils/exportEmail'
import {
  formatAddressList,
  formatFileSize,
  formatFullDate,
  formatRelativeTime,
  htmlToPlainText,
} from '@/utils/formatters'
import { extractLinksFromEmail, normalizeHref } from '@/utils/linkExtractor'
import { sanitizeEmailHtml } from '@/utils/sanitizeHtml'

type InspectorTab = 'html' | 'text' | 'source' | 'links' | 'headers'
type ViewportMode = 'desktop' | 'tablet' | 'mobile'

const props = defineProps<{
  email: EmailItem
  detailLoading: boolean
  isRead: boolean
}>()

const emit = defineEmits<{
  toggleRead: [id: string]
  copy: [text: string, successMessage: string]
  filterByTag: [tag: string]
}>()

const activeTab = ref<InspectorTab>('html')
const viewportMode = ref<ViewportMode>('desktop')
const emailCanvasDark = ref(false)
const allowExternalImages = ref(false)
const showRawJson = ref(false)

// Reset external image consent & select appropriate default tab when switching emails
watch(
  () => props.email.id,
  () => {
    allowExternalImages.value = false
    showRawJson.value = false
    if (props.email.html && props.email.html.trim()) {
      activeTab.value = 'html'
    } else {
      activeTab.value = 'text'
    }
  },
  { immediate: true },
)

// If detail finishes loading and HTML arrives while user was auto-parked on text, switch to html
watch(
  () => props.email.html,
  (nextHtml, prevHtml) => {
    if (!prevHtml && nextHtml && nextHtml.trim() && activeTab.value === 'text') {
      activeTab.value = 'html'
    }
  },
)

const hasHtml = computed(() => Boolean(props.email.html && props.email.html.trim()))

const sanitizedHtml = computed(() => {
  if (!hasHtml.value) {
    return { srcdoc: '', blockedExternalCount: 0 }
  }
  return sanitizeEmailHtml(props.email.html ?? '', allowExternalImages.value)
})

const plainTextContent = computed(() => {
  if (props.email.text && props.email.text.trim()) {
    return props.email.text
  }
  if (props.email._derivedText && props.email._derivedText.trim()) {
    return props.email._derivedText
  }
  if (props.email.html) {
    return htmlToPlainText(props.email.html)
  }
  return ''
})

const extractedLinks = computed(() => extractLinksFromEmail(props.email))

const formattedFrom = computed(
  () => formatAddressList(props.email.from, props.email.from_parsed) || '-',
)
const formattedTo = computed(
  () => formatAddressList(props.email.to, props.email.to_parsed) || '-',
)
const formattedCc = computed(() => formatAddressList(props.email.cc, props.email.cc_parsed))

const hasSpamScore = computed(
  () => typeof props.email.spam_score === 'number' && Number.isFinite(props.email.spam_score),
)

const spamPillClass = computed(() => {
  const score = props.email.spam_score ?? 0
  if (score >= 5) return 'pk-pill-danger'
  if (score >= 2.5) return 'pk-pill-warning'
  return 'pk-pill-success'
})

const normalizedHeaders = computed(() => {
  if (!props.email.headers || !props.email.headers.length) return []
  return props.email.headers.map((h) => {
    const colonIdx = h.line.indexOf(':')
    const value =
      colonIdx !== -1 && h.line.slice(0, colonIdx).trim().toLowerCase() === h.key.toLowerCase()
        ? h.line.slice(colonIdx + 1).trim()
        : h.line
    return {
      key: h.key,
      value,
    }
  })
})

const formattedRawJson = computed(() => {
  const { _derivedText, _otp, _detailLoaded, ...publicData } = props.email
  void _derivedText
  void _otp
  void _detailLoaded
  return JSON.stringify(publicData, null, 2)
})

function authBadgeClass(status?: string | null): string {
  const norm = (status ?? '').trim().toLowerCase()
  if (norm === 'pass') return 'pk-pill-success'
  if (norm === 'fail' || norm === 'softfail' || norm === 'permerror') return 'pk-pill-danger'
  return 'pk-pill-neutral'
}

function handleExport(format: unknown) {
  if (format === 'html') {
    exportEmailAsHtml(props.email)
  } else if (format === 'txt') {
    exportEmailAsTxt(props.email)
  } else if (format === 'json') {
    exportEmailAsJson(props.email)
  }
}
</script>

<template>
  <article class="pk-reader-card">
    <!-- Subtle top loading progress line when fetching detail -->
    <div v-if="detailLoading" class="pk-detail-loading-bar" aria-label="正在加载完整邮件详情">
      <div class="pk-detail-loading-shimmer"></div>
    </div>

    <!-- Header -->
    <header class="pk-reader-head">
      <div class="pk-reader-title-row">
        <h1 class="pk-reader-subject">{{ email.subject || '（无主题）' }}</h1>

        <div class="pk-reader-head-actions">
          <button
            v-if="email.tag"
            type="button"
            class="pk-status-pill pk-pill-indigo pk-mono pk-clickable-pill"
            title="点击按此 Tag 筛选"
            @click="emit('filterByTag', email.tag)"
          >
            #{{ email.tag }}
          </button>

          <button
            v-if="hasSpamScore"
            type="button"
            class="pk-status-pill pk-tabular pk-clickable-pill"
            :class="spamPillClass"
            title="点击查看 SpamAssassin 诊断"
            @click="activeTab = 'headers'"
          >
            Spam {{ (email.spam_score ?? 0).toFixed(1) }} ·
            {{ (email.spam_score ?? 0) < 5 ? '安全' : '偏高' }}
          </button>

          <el-tooltip :content="isRead ? '标为未读' : '标为已读'" placement="top">
            <el-button size="small" @click="emit('toggleRead', email.id)">
              <el-icon class="el-icon--left">
                <Message v-if="isRead" />
                <Check v-else />
              </el-icon>
              {{ isRead ? '标为未读' : '标为已读' }}
            </el-button>
          </el-tooltip>

          <!-- Export Dropdown -->
          <el-dropdown trigger="click" @command="handleExport">
            <el-button size="small">
              <el-icon class="el-icon--left"><Download /></el-icon>
              导出
              <el-icon class="el-icon--right"><ArrowDown /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="html">
                  <el-icon style="margin-right: 6px"><Document /></el-icon>
                  导出安全预览 (.html)
                </el-dropdown-item>
                <el-dropdown-item command="txt">
                  <el-icon style="margin-right: 6px"><Document /></el-icon>
                  导出纯文本 (.txt)
                </el-dropdown-item>
                <el-dropdown-item command="json">
                  <el-icon style="margin-right: 6px"><Document /></el-icon>
                  导出 JSON (.json)
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>

      <!-- Auto-extracted OTP Quick Copy Banner -->
      <div v-if="email._otp" class="pk-otp-bar">
        <div class="pk-otp-left">
          <span class="pk-otp-label">自动识别验证码</span>
          <code class="pk-otp-code pk-mono pk-tabular">{{ email._otp }}</code>
        </div>
        <el-button
          type="primary"
          size="small"
          @click="emit('copy', email._otp, `验证码 ${email._otp} 已复制`)"
        >
          <el-icon class="el-icon--left"><CopyDocument /></el-icon>
          一键复制
        </el-button>
      </div>

      <!-- Full Metadata Grid -->
      <div class="pk-meta-grid">
        <div class="pk-meta-item">
          <span class="pk-meta-label">发件人</span>
          <button
            type="button"
            class="pk-meta-value pk-copyable"
            title="点击复制发件人"
            @click="emit('copy', formattedFrom, '发件人已复制')"
          >
            <span class="pk-mono">{{ formattedFrom }}</span>
          </button>
        </div>

        <div class="pk-meta-item">
          <span class="pk-meta-label">收件人</span>
          <button
            type="button"
            class="pk-meta-value pk-copyable"
            title="点击复制收件人"
            @click="emit('copy', formattedTo, '收件人已复制')"
          >
            <span class="pk-mono">{{ formattedTo }}</span>
          </button>
        </div>

        <div v-if="formattedCc" class="pk-meta-item">
          <span class="pk-meta-label">抄送 CC</span>
          <button
            type="button"
            class="pk-meta-value pk-copyable"
            title="点击复制抄送地址"
            @click="emit('copy', formattedCc, '抄送地址已复制')"
          >
            <span class="pk-mono">{{ formattedCc }}</span>
          </button>
        </div>

        <div class="pk-meta-item">
          <span class="pk-meta-label">接收时间</span>
          <span class="pk-meta-value pk-tabular">
            {{ formatFullDate(email.timestamp || email.date) }}
            <span class="pk-meta-rel">({{ formatRelativeTime(email.timestamp || email.date) }})</span>
          </span>
        </div>

        <div v-if="email.messageId" class="pk-meta-item pk-meta-wide">
          <span class="pk-meta-label">Message-ID</span>
          <button
            type="button"
            class="pk-meta-value pk-copyable"
            title="点击复制 Message-ID"
            @click="emit('copy', email.messageId, 'Message-ID 已复制')"
          >
            <span class="pk-mono">{{ email.messageId }}</span>
          </button>
        </div>
      </div>

      <!-- Attachments Bar -->
      <div v-if="email.attachments && email.attachments.length" class="pk-attachments-bar">
        <a
          v-for="(att, idx) in email.attachments"
          :key="att.checksum || att.cid || att.filename || idx"
          :href="normalizeHref(att.downloadUrl ?? '', false) ?? undefined"
          target="_blank"
          rel="noopener noreferrer"
          class="pk-att-chip"
        >
          <el-icon :size="14"><Paperclip /></el-icon>
          <span class="pk-att-name">{{ att.filename }}</span>
          <span class="pk-att-size pk-tabular">{{ formatFileSize(att.size) }}</span>
        </a>
      </div>
    </header>

    <!-- Inspector Tabs & Contextual Toolbar -->
    <div class="pk-inspector-bar">
      <div class="pk-tabs" role="tablist" aria-label="邮件内容视图">
        <button
          v-if="hasHtml"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'html'"
          class="pk-tab"
          :class="{ 'is-active': activeTab === 'html' }"
          @click="activeTab = 'html'"
        >
          HTML 预览
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'text'"
          class="pk-tab"
          :class="{ 'is-active': activeTab === 'text' }"
          @click="activeTab = 'text'"
        >
          纯文本
        </button>
        <button
          v-if="hasHtml"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'source'"
          class="pk-tab"
          :class="{ 'is-active': activeTab === 'source' }"
          @click="activeTab = 'source'"
        >
          HTML 源码
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'links'"
          class="pk-tab"
          :class="{ 'is-active': activeTab === 'links' }"
          @click="activeTab = 'links'"
        >
          提取链接
          <span class="pk-tab-count pk-tabular">{{ extractedLinks.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'headers'"
          class="pk-tab"
          :class="{ 'is-active': activeTab === 'headers' }"
          @click="activeTab = 'headers'"
        >
          邮件头与诊断
        </button>
      </div>

      <!-- Contextual Actions -->
      <div class="pk-inspector-actions">
        <template v-if="activeTab === 'html' && hasHtml">
          <div class="pk-segmented" role="group" aria-label="预览视口宽度">
            <button
              type="button"
              class="pk-seg-btn"
              :class="{ 'is-active': viewportMode === 'desktop' }"
              @click="viewportMode = 'desktop'"
            >
              桌面
            </button>
            <button
              type="button"
              class="pk-seg-btn pk-tabular"
              :class="{ 'is-active': viewportMode === 'tablet' }"
              @click="viewportMode = 'tablet'"
            >
              768px
            </button>
            <button
              type="button"
              class="pk-seg-btn pk-tabular"
              :class="{ 'is-active': viewportMode === 'mobile' }"
              @click="viewportMode = 'mobile'"
            >
              375px
            </button>
          </div>

          <el-button
            size="small"
            :type="emailCanvasDark ? 'primary' : 'default'"
            :plain="emailCanvasDark"
            @click="emailCanvasDark = !emailCanvasDark"
          >
            {{ emailCanvasDark ? '深色画布' : '标准白底' }}
          </el-button>
        </template>

        <template v-else-if="activeTab === 'text'">
          <el-button
            size="small"
            @click="emit('copy', plainTextContent, '纯文本内容已复制')"
          >
            <el-icon class="el-icon--left"><CopyDocument /></el-icon>
            复制纯文本
          </el-button>
        </template>

        <template v-else-if="activeTab === 'source'">
          <el-button
            size="small"
            @click="emit('copy', email.html || '', 'HTML 源码已复制')"
          >
            <el-icon class="el-icon--left"><CopyDocument /></el-icon>
            复制源码
          </el-button>
        </template>

        <template v-else-if="activeTab === 'headers'">
          <el-button size="small" @click="showRawJson = !showRawJson">
            {{ showRawJson ? '结构化视图' : '原始 JSON' }}
          </el-button>
          <el-button
            size="small"
            @click="emit('copy', formattedRawJson, '原始 JSON 已复制')"
          >
            <el-icon class="el-icon--left"><CopyDocument /></el-icon>
            复制 JSON
          </el-button>
        </template>
      </div>
    </div>

    <!-- Content Viewport -->
    <div class="pk-reader-body">
      <!-- Detail loading skeleton fallback when body is not loaded yet -->
      <div
        v-if="detailLoading && !hasHtml && !plainTextContent"
        class="pk-detail-skeleton"
      >
        <el-skeleton animated :rows="8" />
      </div>

      <!-- 1. HTML Preview -->
      <div
        v-else-if="activeTab === 'html' && hasHtml"
        class="pk-html-panel"
      >
        <!-- External image privacy protection banner -->
        <div
          v-if="sanitizedHtml.blockedExternalCount > 0 && !allowExternalImages"
          class="pk-privacy-banner"
        >
          <div class="pk-privacy-left">
            <el-icon class="pk-privacy-icon"><Lock /></el-icon>
            <span class="pk-tabular">
              已拦截 <strong>{{ sanitizedHtml.blockedExternalCount }}</strong> 个外部图片/追踪资源，以保护隐私
            </span>
          </div>
          <el-button
            size="small"
            type="primary"
            plain
            @click="allowExternalImages = true"
          >
            <el-icon class="el-icon--left"><Picture /></el-icon>
            加载外部图片
          </el-button>
        </div>

        <div
          class="pk-html-stage"
          :class="[`is-${viewportMode}`, { 'is-canvas-dark': emailCanvasDark }]"
        >
          <div class="pk-iframe-shell">
            <div v-if="viewportMode !== 'desktop'" class="pk-device-ruler pk-mono pk-tabular">
              {{ viewportMode === 'tablet' ? 'Tablet · 768px' : 'Mobile · 375px' }}
            </div>
            <iframe
              :srcdoc="sanitizedHtml.srcdoc"
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              referrerpolicy="no-referrer"
              class="pk-iframe"
              title="HTML 邮件安全沙箱预览"
            ></iframe>
          </div>
        </div>
      </div>

      <!-- 2. Plain Text View -->
      <div v-else-if="activeTab === 'text'" class="pk-text-stage">
        <pre class="pk-plaintext">{{ plainTextContent || '（该邮件无纯文本内容）' }}</pre>
      </div>

      <!-- 3. HTML Source View -->
      <div v-else-if="activeTab === 'source'" class="pk-code-stage">
        <pre class="pk-code-block pk-mono">{{ email.html || '' }}</pre>
      </div>

      <!-- 4. Extracted Links View -->
      <div v-else-if="activeTab === 'links'" class="pk-links-stage">
        <div v-if="extractedLinks.length" class="pk-links-list">
          <div
            v-for="(link, idx) in extractedLinks"
            :key="`${link.href}-${idx}`"
            class="pk-link-row"
          >
            <div class="pk-link-info">
              <div class="pk-link-label">{{ link.label || '链接地址' }}</div>
              <div class="pk-link-url pk-mono">{{ link.href }}</div>
            </div>
            <div class="pk-link-actions">
              <el-button
                size="small"
                @click="emit('copy', link.href, '链接已复制')"
              >
                复制
              </el-button>
              <a
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
                class="pk-link-open"
              >
                <el-button size="small" type="primary" plain>
                  打开
                  <el-icon class="el-icon--right"><TopRight /></el-icon>
                </el-button>
              </a>
            </div>
          </div>
        </div>
        <div v-else class="pk-pane-empty">
          当前邮件中未提取到可访问的超链接。
        </div>
      </div>

      <!-- 5. Headers & Diagnostics View -->
      <div v-else-if="activeTab === 'headers'" class="pk-diag-stage">
        <template v-if="showRawJson">
          <pre class="pk-code-block pk-mono">{{ formattedRawJson }}</pre>
        </template>

        <template v-else>
          <!-- Auth & Deliverability Diagnostics (SPF / DKIM / Sender IP) -->
          <div class="pk-diag-section">
            <div class="pk-diag-section-head">
              <h4>发信认证与投递诊断</h4>
              <div class="pk-auth-badges">
                <span v-if="email.SPF" class="pk-status-pill pk-mono" :class="authBadgeClass(email.SPF)">
                  SPF: {{ email.SPF }}
                </span>
                <span v-if="email.dkim" class="pk-status-pill pk-mono" :class="authBadgeClass(email.dkim)">
                  DKIM: {{ email.dkim }}
                </span>
                <span v-if="email.sender_ip" class="pk-status-pill pk-pill-neutral pk-mono">
                  IP: {{ email.sender_ip }}
                </span>
                <span v-if="!email.SPF && !email.dkim && !email.sender_ip" class="pk-diag-muted-inline">
                  暂无认证记录
                </span>
              </div>
            </div>
          </div>

          <!-- SpamAssassin Report -->
          <div class="pk-diag-section">
            <div class="pk-diag-section-head">
              <h4>SpamAssassin 反垃圾评分</h4>
              <span
                v-if="hasSpamScore"
                class="pk-status-pill pk-tabular"
                :class="spamPillClass"
              >
                <el-icon v-if="(email.spam_score ?? 0) >= 5"><WarningFilled /></el-icon>
                得分 {{ (email.spam_score ?? 0).toFixed(2) }} / 5.00
              </span>
            </div>
            <pre v-if="email.spam_report" class="pk-spam-report pk-mono">{{ email.spam_report }}</pre>
            <p v-else class="pk-diag-muted">
              {{ detailLoading ? '正在加载 SpamAssassin 报告...' : '此邮件未返回 SpamAssassin 分析报告。' }}
            </p>
          </div>

          <!-- Headers Table -->
          <div class="pk-diag-section">
            <div class="pk-diag-section-head">
              <h4>原始邮件头 ({{ normalizedHeaders.length }})</h4>
            </div>
            <div v-if="normalizedHeaders.length" class="pk-headers-table">
              <div
                v-for="(h, idx) in normalizedHeaders"
                :key="`${h.key}-${idx}`"
                class="pk-header-row"
              >
                <span class="pk-header-key pk-mono">{{ h.key }}</span>
                <span class="pk-header-val pk-mono">{{ h.value }}</span>
              </div>
            </div>
            <p v-else class="pk-diag-muted">
              {{
                detailLoading
                  ? '正在加载完整邮件头信息...'
                  : '未包含原始邮件头字段（可点击上方「原始 JSON」查看全部返回字段）。'
              }}
            </p>
          </div>
        </template>
      </div>
    </div>
  </article>
</template>

<style scoped>
.pk-reader-card {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--pk-surface);
  border: 1px solid var(--pk-border);
  border-radius: var(--pk-radius-lg);
  box-shadow: var(--pk-shadow-card);
  overflow: hidden;
}

.pk-detail-loading-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  background: var(--pk-accent-soft);
  overflow: hidden;
  z-index: 10;
}

.pk-detail-loading-shimmer {
  width: 42%;
  height: 100%;
  background: linear-gradient(90deg, transparent, var(--pk-accent), transparent);
  animation: pk-shimmer 1.1s infinite linear;
}

@keyframes pk-shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(340%);
  }
}

/* Header */
.pk-reader-head {
  padding: 18px 22px 14px;
  border-bottom: 1px solid var(--pk-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
}

.pk-reader-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.pk-reader-subject {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.35;
  color: var(--pk-ink);
  flex: 1;
  min-width: min(220px, 100%);
  overflow-wrap: anywhere;
}

.pk-reader-head-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.pk-clickable-pill {
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.pk-clickable-pill:hover {
  opacity: 0.85;
}

/* OTP Banner */
.pk-otp-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-accent-soft);
  border: 1px solid var(--pk-accent-border);
}

.pk-otp-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.pk-otp-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--pk-accent);
}

.pk-otp-code {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--pk-ink);
}

/* Metadata Grid */
.pk-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 18px;
}

.pk-meta-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: 12.5px;
}

.pk-meta-wide {
  grid-column: 1 / -1;
}

.pk-meta-label {
  color: var(--pk-ink-muted);
  font-weight: 600;
  flex-shrink: 0;
  min-width: 58px;
}

.pk-meta-value {
  color: var(--pk-ink-secondary);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-copyable {
  border: none;
  background: transparent;
  padding: 1px 5px;
  margin-left: -5px;
  border-radius: 5px;
  cursor: pointer;
  text-align: left;
  font-size: inherit;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;
}

.pk-copyable:hover {
  background: var(--pk-surface-subtle);
  color: var(--pk-accent);
}

.pk-meta-rel {
  color: var(--pk-ink-muted);
  margin-left: 4px;
}

/* Attachments */
.pk-attachments-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pk-att-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 8px;
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
  color: var(--pk-ink);
  font-size: 12px;
  text-decoration: none;
  transition: all 0.15s ease;
}

.pk-att-chip:hover {
  border-color: var(--pk-accent-border);
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
}

.pk-att-name {
  font-weight: 600;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-att-size {
  font-size: 11px;
  color: var(--pk-ink-muted);
}

/* Inspector Toolbar */
.pk-inspector-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 18px;
  min-height: 44px;
  border-bottom: 1px solid var(--pk-border);
  background: var(--pk-surface-subtle);
  flex-wrap: wrap;
  flex-shrink: 0;
}

.pk-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  overflow-x: auto;
}

.pk-tab {
  position: relative;
  border: none;
  background: transparent;
  color: var(--pk-ink-secondary);
  font-family: var(--pk-font-sans);
  font-size: 13px;
  font-weight: 600;
  padding: 11px 12px;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: color 0.15s ease;
}

.pk-tab:hover {
  color: var(--pk-ink);
}

.pk-tab.is-active {
  color: var(--pk-accent);
}

.pk-tab.is-active::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 0;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: var(--pk-accent);
}

.pk-tab-count {
  font-size: 11px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--pk-border);
  color: var(--pk-ink-secondary);
}

.pk-tab.is-active .pk-tab-count {
  background: var(--pk-accent-soft);
  color: var(--pk-accent);
}

.pk-inspector-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
}

.pk-segmented {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--pk-surface);
  border: 1px solid var(--pk-border);
  gap: 2px;
}

.pk-seg-btn {
  border: none;
  background: transparent;
  color: var(--pk-ink-secondary);
  font-family: var(--pk-font-sans);
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 9px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.pk-seg-btn:hover {
  color: var(--pk-ink);
}

.pk-seg-btn.is-active {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
}

/* Body Viewport */
.pk-reader-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pk-detail-skeleton {
  padding: 24px;
}

/* HTML Panel + Privacy Bar */
.pk-html-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.pk-privacy-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 18px;
  background: var(--pk-warning-soft);
  border-bottom: 1px solid var(--pk-warning-border);
  font-size: 12.5px;
  color: var(--pk-ink);
  flex-wrap: wrap;
}

.pk-privacy-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pk-privacy-icon {
  color: var(--pk-warning);
  font-size: 15px;
}

.pk-html-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  justify-content: center;
  overflow: auto;
  background: var(--pk-surface-subtle);
  padding: 0;
}

.pk-html-stage.is-tablet,
.pk-html-stage.is-mobile {
  padding: 18px 16px;
}

.pk-iframe-shell {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  transition: width 0.2s ease;
}

.pk-html-stage.is-tablet .pk-iframe-shell {
  width: 768px;
  max-width: 100%;
  border-radius: 12px;
  border: 1px solid var(--pk-border-strong);
  box-shadow: var(--pk-shadow-card);
  overflow: hidden;
}

.pk-html-stage.is-mobile .pk-iframe-shell {
  width: 375px;
  max-width: 100%;
  border-radius: 14px;
  border: 1px solid var(--pk-border-strong);
  box-shadow: var(--pk-shadow-card);
  overflow: hidden;
}

.pk-device-ruler {
  padding: 5px 12px;
  font-size: 11px;
  color: var(--pk-ink-muted);
  background: var(--pk-surface-subtle);
  border-bottom: 1px solid var(--pk-border);
  text-align: center;
}

.pk-iframe {
  flex: 1;
  width: 100%;
  min-height: 360px;
  border: none;
  background: #ffffff;
}

.pk-html-stage.is-canvas-dark .pk-iframe {
  filter: invert(0.91) hue-rotate(180deg);
}

/* Plain Text & Source */
.pk-text-stage,
.pk-code-stage,
.pk-links-stage,
.pk-diag-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 20px 22px;
}

.pk-plaintext {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: var(--pk-font-sans);
  font-size: 14px;
  line-height: 1.7;
  color: var(--pk-ink);
}

.pk-code-block {
  margin: 0;
  padding: 16px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
  font-size: 12px;
  line-height: 1.6;
  color: var(--pk-ink);
  white-space: pre-wrap;
  word-break: break-all;
}

/* Extracted Links */
.pk-links-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pk-link-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border-subtle);
}

.pk-link-info {
  min-width: 0;
  flex: 1;
}

.pk-link-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pk-ink);
  margin-bottom: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-link-url {
  font-size: 11.5px;
  color: var(--pk-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-link-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.pk-link-open {
  text-decoration: none;
}

.pk-pane-empty {
  padding: 40px 20px;
  text-align: center;
  color: var(--pk-ink-muted);
  font-size: 13.5px;
}

/* Diagnostics & Headers */
.pk-diag-stage {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.pk-diag-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
}

.pk-diag-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.pk-diag-section-head h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-auth-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.pk-diag-muted-inline {
  font-size: 12px;
  color: var(--pk-ink-muted);
}

.pk-diag-muted {
  margin: 0;
  font-size: 12.5px;
  color: var(--pk-ink-muted);
}

.pk-spam-report {
  margin: 0;
  padding: 12px;
  border-radius: var(--pk-radius-sm);
  background: var(--pk-surface);
  border: 1px solid var(--pk-border-subtle);
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pk-ink-secondary);
  white-space: pre-wrap;
  word-break: break-word;
}

.pk-headers-table {
  display: flex;
  flex-direction: column;
  border-radius: var(--pk-radius-sm);
  background: var(--pk-surface);
  border: 1px solid var(--pk-border-subtle);
  overflow: hidden;
}

.pk-header-row {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 12px;
  padding: 8px 12px;
  font-size: 12px;
  border-bottom: 1px solid var(--pk-border-subtle);
}

.pk-header-row:last-child {
  border-bottom: none;
}

.pk-header-key {
  font-weight: 600;
  color: var(--pk-accent);
  word-break: break-word;
}

.pk-header-val {
  color: var(--pk-ink-secondary);
  word-break: break-all;
}

@media (max-width: 720px) {
  .pk-reader-head {
    max-height: 40dvh;
    overflow-y: auto;
    padding: 14px 14px 12px;
  }

  .pk-meta-grid {
    grid-template-columns: 1fr;
  }

  .pk-header-row {
    grid-template-columns: 1fr;
    gap: 2px;
  }

  .pk-link-row {
    flex-direction: column;
    align-items: stretch;
  }

  .pk-link-actions {
    justify-content: flex-end;
  }
}
</style>
