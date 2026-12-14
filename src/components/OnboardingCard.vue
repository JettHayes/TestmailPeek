<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  Connection,
  Key,
  MessageBox,
  RefreshRight,
  Timer,
  WarningFilled,
  Promotion,
  Filter,
  Link as LinkIcon,
} from '@element-plus/icons-vue'
import type { InboxErrorState } from '@/types/email'

const props = defineProps<{
  errorState: InboxErrorState | null
  hasCredentials: boolean
  hasLoadedOnce: boolean
  hasActiveFilters: boolean
  loading: boolean
  namespace: string
}>()

const emit = defineEmits<{
  loadDemo: []
  retry: []
  openAddressManager: []
  resetFilters: []
  focusCredentials: []
  verifyConnection: []
}>()

const rateLimitRemaining = ref(0)
let countdownTimer: number | null = null

function clearCountdown() {
  if (countdownTimer !== null) {
    window.clearInterval(countdownTimer)
    countdownTimer = null
  }
}

watch(
  () => props.errorState,
  (err) => {
    clearCountdown()
    if (err?.code === 'RATE_LIMITED' && err.retryAfterSeconds && err.retryAfterSeconds > 0) {
      rateLimitRemaining.value = Math.ceil(err.retryAfterSeconds)
      countdownTimer = window.setInterval(() => {
        if (rateLimitRemaining.value > 0) {
          rateLimitRemaining.value -= 1
        } else {
          clearCountdown()
        }
      }, 1000)
    } else {
      rateLimitRemaining.value = 0
    }
  },
  { immediate: true },
)

onBeforeUnmount(clearCountdown)

type ViewMode = 'auth' | 'rate_limit' | 'network' | 'empty_inbox' | 'welcome'

const viewMode = computed<ViewMode>(() => {
  if (props.errorState) {
    if (props.errorState.code === 'AUTH_FAILED' || props.errorState.code === 'VALIDATION_ERROR') {
      return 'auth'
    }
    if (props.errorState.code === 'RATE_LIMITED') {
      return 'rate_limit'
    }
    return 'network'
  }
  if (props.hasCredentials && props.hasLoadedOnce) {
    return 'empty_inbox'
  }
  return 'welcome'
})
</script>

<template>
  <div class="pk-onboarding-stage">
    <div class="pk-onboarding-card" :class="`is-${viewMode}`">
      <!-- 1. AUTH FAILED -->
      <template v-if="viewMode === 'auth'">
        <div class="pk-state-icon is-danger">
          <el-icon :size="24"><Key /></el-icon>
        </div>
        <div class="pk-state-badge is-danger">鉴权校验失败</div>
        <h2>Namespace 或 API Key 无效</h2>
        <p class="pk-state-desc">
          {{
            errorState?.message ||
            'Testmail 拒绝了当前凭证请求。请确认顶部输入的 Namespace 与 API Key 是否准确、未包含多余空格，且对应命名空间处于可用状态。'
          }}
        </p>
        <div class="pk-state-hints">
          <div class="pk-hint-item">
            <span class="pk-hint-dot"></span>
            <span>可在 Testmail 控制台的 API Keys 页面复制最新密钥</span>
          </div>
          <div class="pk-hint-item">
            <span class="pk-hint-dot"></span>
            <span>修改凭证后可点击「测试连接」验证通路是否恢复</span>
          </div>
        </div>
        <div class="pk-state-actions">
          <el-button type="primary" @click="emit('focusCredentials')"> 检查顶部凭证 </el-button>
          <el-button :loading="loading" @click="emit('verifyConnection')">
            <el-icon class="el-icon--left"><Connection /></el-icon>
            测试连接
          </el-button>
          <el-button text @click="emit('loadDemo')">体验演示数据</el-button>
        </div>
      </template>

      <!-- 2. RATE LIMITED -->
      <template v-else-if="viewMode === 'rate_limit'">
        <div class="pk-state-icon is-warning">
          <el-icon :size="24"><Timer /></el-icon>
        </div>
        <div class="pk-state-badge is-warning">API 请求频率受限</div>
        <h2>已达到 Testmail API 配额或速率限制</h2>
        <p class="pk-state-desc">
          {{
            errorState?.message ||
            '当前命名空间的请求频率触发了 Testmail 限流策略（Free / Essential 套餐有单位时间请求上限）。系统已自动暂停轮询刷新以保护你的剩余额度。'
          }}
        </p>
        <div v-if="rateLimitRemaining > 0" class="pk-rate-countdown pk-tabular">
          建议等待 <strong>{{ rateLimitRemaining }}s</strong> 后重试
        </div>
        <div class="pk-state-actions">
          <el-button
            type="primary"
            :disabled="rateLimitRemaining > 0"
            :loading="loading"
            @click="emit('retry')"
          >
            <el-icon class="el-icon--left"><RefreshRight /></el-icon>
            {{ rateLimitRemaining > 0 ? `冷却中 (${rateLimitRemaining}s)` : '立即重试' }}
          </el-button>
          <el-button @click="emit('loadDemo')">切换演示数据</el-button>
        </div>
      </template>

      <!-- 3. NETWORK / TIMEOUT / UPSTREAM ERROR -->
      <template v-else-if="viewMode === 'network'">
        <div class="pk-state-icon is-danger">
          <el-icon :size="24"><WarningFilled /></el-icon>
        </div>
        <div class="pk-state-badge is-danger">
          {{ errorState?.code === 'TIMEOUT' ? '请求响应超时' : '网络或上游服务异常' }}
        </div>
        <h2>暂时无法连接到 Testmail 服务</h2>
        <p class="pk-state-desc">
          {{
            errorState?.message ||
            '请求未能顺利到达 Testmail API，可能是本地网络波动、代理配置异常或上游服务短暂不可用。'
          }}
        </p>
        <div class="pk-state-actions">
          <el-button type="primary" :loading="loading" @click="emit('retry')">
            <el-icon class="el-icon--left"><RefreshRight /></el-icon>
            重试加载
          </el-button>
          <el-button @click="emit('verifyConnection')">测试连接</el-button>
          <el-button text @click="emit('loadDemo')">查看演示数据</el-button>
        </div>
      </template>

      <!-- 4. EMPTY INBOX (CONNECTED WITH 0 EMAILS) -->
      <template v-else-if="viewMode === 'empty_inbox'">
        <div class="pk-state-icon is-indigo">
          <el-icon :size="24"><MessageBox /></el-icon>
        </div>
        <div class="pk-state-badge is-indigo">
          已连接 · <span class="pk-mono">{{ namespace }}</span>
        </div>
        <h2>{{ hasActiveFilters ? '当前筛选条件下暂无邮件' : '收件箱目前为空' }}</h2>
        <p class="pk-state-desc">
          <template v-if="hasActiveFilters">
            未检索到符合当前服务端筛选条件的邮件。你可以清空筛选条件查看全部邮件，或生成新的测试地址发信。
          </template>
          <template v-else>
            当前命名空间下暂无可显示的邮件。请注意 Testmail 邮件保留周期：<strong>Free 套餐保留 1 天</strong>，<strong>Essential 套餐保留 1–3 天</strong>，过期邮件会被服务端自动清理。
          </template>
        </p>
        <div class="pk-state-actions">
          <el-button type="primary" @click="emit('openAddressManager')">
            <el-icon class="el-icon--left"><Promotion /></el-icon>
            生成测试地址
          </el-button>
          <el-button v-if="hasActiveFilters" @click="emit('resetFilters')">
            <el-icon class="el-icon--left"><Filter /></el-icon>
            重置筛选条件
          </el-button>
          <el-button v-else :loading="loading" @click="emit('retry')">
            <el-icon class="el-icon--left"><RefreshRight /></el-icon>
            刷新收件箱
          </el-button>
        </div>
      </template>

      <!-- 5. INITIAL WELCOME (NO CREDENTIALS) -->
      <template v-else>
        <div class="pk-welcome-pill">
          <span class="pk-live-dot is-indigo"></span>
          <span>Testmail.app 现代精密调试工作台</span>
        </div>
        <h2>把 Testmail 的原始 API，变成高效率邮件调试台</h2>
        <p class="pk-state-desc">
          在顶部输入你的 <strong>Namespace</strong> 与 <strong>API Key</strong>
          即可实时拉取收件箱，支持 DOMPurify 沙箱安全预览、外链图片隐私拦截、实时等待新邮件（LiveQuery）、验证码一键提取与全量邮件头诊断。
        </p>

        <div class="pk-feature-grid">
          <div class="pk-feature-tile">
            <div class="pk-tile-title">安全 HTML 沙箱</div>
            <div class="pk-tile-sub">默认拦截追踪像素与外链图片，支持 768px / 375px 视口</div>
          </div>
          <div class="pk-feature-tile">
            <div class="pk-tile-title">实时等待新邮件</div>
            <div class="pk-tile-sub">基于有界 LiveQuery，新验证码到达即刻桌面提醒</div>
          </div>
          <div class="pk-feature-tile">
            <div class="pk-tile-title">服务端精准筛选</div>
            <div class="pk-tile-sub">按 Tag、发件人、主题、正文与时间区间直连检索</div>
          </div>
          <div class="pk-feature-tile">
            <div class="pk-tile-title">地址簿与多格式导出</div>
            <div class="pk-tile-sub">常用测试 Tag 收藏，一键导出 HTML / TXT / JSON</div>
          </div>
        </div>

        <div class="pk-state-actions">
          <el-button type="primary" size="large" @click="emit('loadDemo')">
            加载内置演示邮件体验
          </el-button>
          <a
            href="https://testmail.app/console"
            target="_blank"
            rel="noopener noreferrer"
            class="pk-console-link"
          >
            <el-button size="large">
              <el-icon class="el-icon--left"><LinkIcon /></el-icon>
              前往 Testmail 控制台
            </el-button>
          </a>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pk-onboarding-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 12px;
  overflow-y: auto;
}

.pk-onboarding-card {
  width: 100%;
  max-width: 620px;
  background: var(--pk-surface);
  border: 1px solid var(--pk-border);
  border-radius: var(--pk-radius-xl);
  box-shadow: var(--pk-shadow-card);
  padding: 36px 38px;
  position: relative;
}

.pk-welcome-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border: 1px solid var(--pk-accent-border);
  margin-bottom: 18px;
}

.pk-state-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  border: 1px solid transparent;
}

.pk-state-icon.is-danger {
  color: var(--pk-danger);
  background: var(--pk-danger-soft);
  border-color: var(--pk-danger-border);
}

.pk-state-icon.is-warning {
  color: var(--pk-warning);
  background: var(--pk-warning-soft);
  border-color: var(--pk-warning-border);
}

.pk-state-icon.is-indigo {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
}

.pk-state-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  margin-bottom: 12px;
}

.pk-state-badge.is-danger {
  color: var(--pk-danger);
  background: var(--pk-danger-soft);
}

.pk-state-badge.is-warning {
  color: var(--pk-warning);
  background: var(--pk-warning-soft);
}

.pk-state-badge.is-indigo {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
}

.pk-onboarding-card h2 {
  margin: 0 0 10px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.3;
  color: var(--pk-ink);
}

.pk-state-desc {
  margin: 0 0 22px;
  font-size: 14px;
  line-height: 1.65;
  color: var(--pk-ink-secondary);
}

.pk-state-desc strong {
  color: var(--pk-ink);
  font-weight: 600;
}

.pk-state-hints {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border-subtle);
  margin-bottom: 22px;
}

.pk-hint-item {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 13px;
  color: var(--pk-ink-secondary);
}

.pk-hint-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--pk-accent);
  flex-shrink: 0;
}

.pk-rate-countdown {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  margin-bottom: 22px;
  border-radius: var(--pk-radius-sm);
  background: var(--pk-warning-soft);
  border: 1px solid var(--pk-warning-border);
  color: var(--pk-warning);
  font-size: 13px;
  font-weight: 500;
}

.pk-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 24px;
}

.pk-feature-tile {
  padding: 13px 14px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border-subtle);
}

.pk-tile-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--pk-ink);
  margin-bottom: 3px;
}

.pk-tile-sub {
  font-size: 12px;
  line-height: 1.45;
  color: var(--pk-ink-muted);
}

.pk-state-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.pk-console-link {
  text-decoration: none;
}

@media (max-width: 640px) {
  .pk-onboarding-card {
    padding: 24px 20px;
  }

  .pk-feature-grid {
    grid-template-columns: 1fr;
  }
}
</style>
