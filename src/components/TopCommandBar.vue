<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Bell,
  CircleCheckFilled,
  CircleCloseFilled,
  Connection,
  Delete,
  Hide,
  Key,
  Monitor,
  Moon,
  Operation,
  PriceTag,
  Promotion,
  Refresh,
  Setting,
  Sunny,
  Timer,
  View,
} from '@element-plus/icons-vue'
import type {
  ConnectionStatus,
  ResolvedTheme,
  TagMatchMode,
  ThemePreference,
} from '@/types/email'

const props = defineProps<{
  namespace: string
  apikey: string
  rememberCredentials: boolean
  connectionStatus: ConnectionStatus
  connectionMessage: string
  tagFilter: string
  tagMatchMode: TagMatchMode
  loading: boolean
  hasItems: boolean
  isDemoMode: boolean
  autoRefreshSeconds: number
  refreshCountdown: number
  waitingForMail: boolean
  waitElapsedSeconds: number
  themePreference: ThemePreference
  resolvedTheme: ResolvedTheme
}>()

const emit = defineEmits<{
  'update:namespace': [value: string]
  'update:apikey': [value: string]
  'update:rememberCredentials': [value: boolean]
  'update:tagFilter': [value: string]
  'update:tagMatchMode': [value: TagMatchMode]
  fetch: []
  verifyConnection: []
  clearAll: []
  openAddressManager: []
  openWaitDialog: []
  setAutoRefresh: [seconds: number]
  setTheme: [pref: ThemePreference]
  loadDemo: []
}>()

const showApiKey = ref(false)
const mobileDrawerOpen = ref(false)
const nsInputRef = ref<HTMLInputElement | null>(null)

const nsModel = computed({
  get: () => props.namespace,
  set: (v: string) => emit('update:namespace', v),
})

const keyModel = computed({
  get: () => props.apikey,
  set: (v: string) => emit('update:apikey', v),
})

const rememberModel = computed({
  get: () => props.rememberCredentials,
  set: (v: boolean) => emit('update:rememberCredentials', v),
})

const tagModel = computed({
  get: () => props.tagFilter,
  set: (v: string) => emit('update:tagFilter', v),
})

const autoRefreshOptions = [
  { label: '关闭自动刷新', value: 0 },
  { label: '每 15 秒刷新', value: 15 },
  { label: '每 30 秒刷新', value: 30 },
  { label: '每 60 秒刷新', value: 60 },
]

const themeOptions: { label: string; value: ThemePreference }[] = [
  { label: '浅色模式', value: 'light' },
  { label: '深色模式', value: 'dark' },
  { label: '跟随系统', value: 'system' },
]

function toggleTagMatchMode() {
  emit('update:tagMatchMode', props.tagMatchMode === 'prefix' ? 'exact' : 'prefix')
}

function handleAutoRefreshCommand(cmd: unknown) {
  if (typeof cmd === 'number') {
    emit('setAutoRefresh', cmd)
  }
}

function handleThemeCommand(cmd: unknown) {
  if (cmd === 'light' || cmd === 'dark' || cmd === 'system') {
    emit('setTheme', cmd)
  }
}

function handleDesktopSubmit() {
  emit('fetch')
}

function handleMobileSubmit() {
  mobileDrawerOpen.value = false
  emit('fetch')
}

function focusCredentials() {
  if (window.innerWidth <= 900) {
    mobileDrawerOpen.value = true
    return
  }
  nsInputRef.value?.focus()
}

defineExpose({ focusCredentials })
</script>

<template>
  <header class="pk-topbar">
    <div class="pk-topbar-inner">
      <!-- Brand -->
      <div class="pk-brand">
        <div class="pk-brand-mark" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="M3 8l9 6 9-6" />
          </svg>
        </div>
        <div class="pk-brand-text">
          <span class="pk-brand-name">TestmailPeek</span>
          <span v-if="isDemoMode" class="pk-demo-pill">演示模式</span>
        </div>
      </div>

      <!-- Desktop Unified Stripe Segmented Command Strip -->
      <form class="pk-command-strip" autocomplete="off" @submit.prevent="handleDesktopSubmit">
        <label class="pk-seg-field pk-seg-ns">
          <el-icon class="pk-seg-icon"><Connection /></el-icon>
          <input
            ref="nsInputRef"
            v-model.trim="nsModel"
            type="text"
            placeholder="Namespace"
            aria-label="Testmail 命名空间"
            spellcheck="false"
          />
          <span
            v-if="connectionStatus === 'connected'"
            class="pk-conn-dot is-ok"
            :title="connectionMessage || '连接正常'"
          ></span>
          <span
            v-else-if="connectionStatus === 'error'"
            class="pk-conn-dot is-err"
            :title="connectionMessage || '连接失败'"
          ></span>
        </label>

        <span class="pk-seg-divider" aria-hidden="true"></span>

        <label class="pk-seg-field pk-seg-key">
          <el-icon class="pk-seg-icon"><Key /></el-icon>
          <input
            v-model.trim="keyModel"
            :type="showApiKey ? 'text' : 'password'"
            placeholder="API Key"
            aria-label="Testmail API 密钥"
            spellcheck="false"
          />
          <button
            type="button"
            class="pk-inline-icon-btn"
            :title="showApiKey ? '隐藏密钥' : '显示密钥'"
            :aria-label="showApiKey ? '隐藏密钥' : '显示密钥'"
            @click="showApiKey = !showApiKey"
          >
            <el-icon :size="14">
              <Hide v-if="showApiKey" />
              <View v-else />
            </el-icon>
          </button>
        </label>

        <span class="pk-seg-divider" aria-hidden="true"></span>

        <label class="pk-seg-field pk-seg-tag">
          <el-icon class="pk-seg-icon"><PriceTag /></el-icon>
          <input
            v-model.trim="tagModel"
            type="text"
            placeholder="Tag 筛选 (可选)"
            aria-label="按 Tag 筛选"
            spellcheck="false"
          />
          <button
            v-if="tagModel"
            type="button"
            class="pk-tag-mode-btn"
            :title="
              tagMatchMode === 'prefix'
                ? '当前：前缀匹配（点击切换精确匹配）'
                : '当前：精确匹配（点击切换前缀匹配）'
            "
            @click="toggleTagMatchMode"
          >
            {{ tagMatchMode === 'prefix' ? '前缀' : '精确' }}
          </button>
        </label>

        <!-- Credential Settings Popover -->
        <el-popover placement="bottom-end" :width="284" trigger="click">
          <template #reference>
            <button
              type="button"
              class="pk-seg-settings-btn"
              title="凭证选项与连接测试"
              aria-label="凭证选项与连接测试"
            >
              <el-icon :size="15"><Setting /></el-icon>
            </button>
          </template>
          <div class="pk-cred-popover">
            <div class="pk-cred-pop-head">
              <span class="pk-cred-pop-title">凭证与连接</span>
              <span
                v-if="connectionStatus === 'connected'"
                class="pk-conn-badge is-ok"
              >
                <el-icon><CircleCheckFilled /></el-icon>
                已连通
              </span>
              <span
                v-else-if="connectionStatus === 'error'"
                class="pk-conn-badge is-err"
              >
                <el-icon><CircleCloseFilled /></el-icon>
                连接异常
              </span>
            </div>

            <p v-if="connectionMessage" class="pk-conn-msg">
              {{ connectionMessage }}
            </p>

            <div class="pk-cred-row">
              <div class="pk-cred-row-text">
                <div class="pk-cred-row-title">在本设备记住凭证</div>
                <div class="pk-cred-row-sub">关闭后仅在当前会话生效</div>
              </div>
              <el-switch v-model="rememberModel" size="small" />
            </div>

            <div class="pk-cred-pop-actions">
              <el-button
                size="small"
                type="primary"
                plain
                :loading="connectionStatus === 'verifying'"
                @click="emit('verifyConnection')"
              >
                <el-icon class="el-icon--left"><Connection /></el-icon>
                测试连接
              </el-button>
              <el-button
                size="small"
                type="danger"
                plain
                @click="emit('clearAll')"
              >
                <el-icon class="el-icon--left"><Delete /></el-icon>
                清空凭证
              </el-button>
            </div>
          </div>
        </el-popover>

        <el-button
          type="primary"
          native-type="submit"
          size="small"
          :loading="loading"
          class="pk-fetch-btn"
        >
          <el-icon v-if="!loading" class="el-icon--left"><Refresh /></el-icon>
          <span>{{ hasItems ? '刷新' : '获取邮件' }}</span>
        </el-button>
      </form>

      <!-- Right Utility Triggers -->
      <div class="pk-topbar-actions">
        <!-- Mobile config button -->
        <button
          type="button"
          class="pk-tool-btn pk-mobile-only"
          :class="{ 'is-active': mobileDrawerOpen }"
          aria-label="打开连接配置"
          @click="mobileDrawerOpen = !mobileDrawerOpen"
        >
          <el-icon :size="15"><Operation /></el-icon>
          <span>连接</span>
        </button>

        <!-- Address Manager Dialog Trigger -->
        <button
          type="button"
          class="pk-tool-btn"
          title="测试邮箱地址与常用 Tag 管理"
          @click="emit('openAddressManager')"
        >
          <el-icon :size="15"><Promotion /></el-icon>
          <span class="pk-hide-lg">邮箱地址</span>
        </button>

        <!-- Wait For New Mail Trigger -->
        <button
          type="button"
          class="pk-tool-btn"
          :class="{ 'is-waiting': waitingForMail }"
          title="等待新邮件到达（LiveQuery）"
          @click="emit('openWaitDialog')"
        >
          <span v-if="waitingForMail" class="pk-live-dot is-indigo"></span>
          <el-icon v-else :size="15"><Bell /></el-icon>
          <span class="pk-hide-lg pk-tabular">
            {{ waitingForMail ? `等待中 ${waitElapsedSeconds}s` : '等待新邮件' }}
          </span>
        </button>

        <!-- Auto Refresh Dropdown -->
        <el-dropdown trigger="click" @command="handleAutoRefreshCommand">
          <button
            type="button"
            class="pk-tool-btn"
            :class="{ 'is-live': autoRefreshSeconds > 0 }"
            title="自动刷新频率"
          >
            <span v-if="autoRefreshSeconds > 0" class="pk-live-dot"></span>
            <el-icon v-else :size="15"><Timer /></el-icon>
            <span class="pk-hide-md pk-tabular">
              {{ autoRefreshSeconds > 0 ? `${refreshCountdown}s` : '自动刷新' }}
            </span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="opt in autoRefreshOptions"
                :key="opt.value"
                :command="opt.value"
                :class="{ 'is-active-item': autoRefreshSeconds === opt.value }"
              >
                {{ opt.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <!-- Theme Dropdown -->
        <el-dropdown trigger="click" @command="handleThemeCommand">
          <button
            type="button"
            class="pk-tool-btn pk-icon-only"
            title="切换外观主题"
            aria-label="切换外观主题"
          >
            <el-icon :size="16">
              <Moon v-if="resolvedTheme === 'dark'" />
              <Sunny v-else />
            </el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="opt in themeOptions"
                :key="opt.value"
                :command="opt.value"
                :class="{ 'is-active-item': themePreference === opt.value }"
              >
                <el-icon style="margin-right: 6px">
                  <Sunny v-if="opt.value === 'light'" />
                  <Moon v-else-if="opt.value === 'dark'" />
                  <Monitor v-else />
                </el-icon>
                {{ opt.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <!-- GitHub Link -->
        <a
          href="https://github.com/JettHayes/TestmailPeek"
          target="_blank"
          rel="noopener noreferrer"
          class="pk-tool-btn pk-icon-only pk-hide-sm"
          title="GitHub 仓库"
          aria-label="访问 GitHub 仓库"
        >
          <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M10 2a8 8 0 00-2.53 15.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0010 2z"
            />
          </svg>
        </a>
      </div>
    </div>

    <!-- Mobile Responsive Credential Drawer -->
    <div v-if="mobileDrawerOpen" class="pk-mobile-drawer">
      <form class="pk-mobile-form" @submit.prevent="handleMobileSubmit">
        <div class="pk-mobile-fields">
          <el-input v-model.trim="nsModel" placeholder="Namespace (命名空间)" clearable />
          <el-input
            v-model.trim="keyModel"
            :type="showApiKey ? 'text' : 'password'"
            placeholder="API Key (密钥)"
            show-password
          />
          <div class="pk-mobile-tag-row">
            <el-input v-model.trim="tagModel" placeholder="Tag 筛选 (可选)" clearable />
            <el-button @click="toggleTagMatchMode">
              {{ tagMatchMode === 'prefix' ? '前缀' : '精确' }}
            </el-button>
          </div>
        </div>

        <div class="pk-mobile-options-row">
          <label class="pk-mobile-switch-label">
            <span>记住凭证</span>
            <el-switch v-model="rememberModel" size="small" />
          </label>
          <span
            v-if="connectionStatus === 'connected'"
            class="pk-conn-badge is-ok"
          >
            已连通
          </span>
          <span
            v-else-if="connectionStatus === 'error'"
            class="pk-conn-badge is-err"
          >
            连接失败
          </span>
        </div>

        <div class="pk-mobile-actions">
          <el-button type="primary" native-type="submit" :loading="loading">
            获取邮件
          </el-button>
          <el-button
            :loading="connectionStatus === 'verifying'"
            @click="emit('verifyConnection')"
          >
            测试连接
          </el-button>
          <el-button @click="emit('loadDemo'); mobileDrawerOpen = false">
            演示数据
          </el-button>
          <el-button text type="danger" @click="emit('clearAll')">清空</el-button>
        </div>
      </form>
    </div>
  </header>
</template>

<style scoped>
.pk-topbar {
  position: relative;
  z-index: 30;
  background: var(--pk-surface-glass);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--pk-border);
  flex-shrink: 0;
}

.pk-topbar-inner {
  max-width: 1640px;
  margin: 0 auto;
  height: var(--pk-topbar-h);
  padding: 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

/* Brand */
.pk-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.pk-brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: linear-gradient(135deg, #635bff 0%, #4b42e8 100%);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(99, 91, 255, 0.34);
}

.pk-brand-mark svg {
  width: 18px;
  height: 18px;
}

.pk-brand-text {
  display: flex;
  align-items: center;
  gap: 7px;
}

.pk-brand-name {
  font-size: 15.5px;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: var(--pk-ink);
}

.pk-demo-pill {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--pk-warning);
  background: var(--pk-warning-soft);
  border: 1px solid var(--pk-warning-border);
}

/* Unified Segmented Credential Strip */
.pk-command-strip {
  flex: 1;
  max-width: 720px;
  min-width: 0;
  height: 40px;
  display: flex;
  align-items: center;
  padding: 3px 4px 3px 10px;
  background: var(--pk-surface);
  border: 1px solid var(--pk-border);
  border-radius: 11px;
  box-shadow: var(--pk-shadow-xs);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.pk-command-strip:focus-within {
  border-color: var(--pk-accent-border);
  box-shadow: 0 0 0 3px var(--pk-accent-soft);
}

.pk-seg-field {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 100%;
  padding: 0 6px;
}

.pk-seg-ns {
  flex: 0.95;
  min-width: 96px;
}

.pk-seg-key {
  flex: 1.35;
  min-width: 120px;
}

.pk-seg-tag {
  flex: 1;
  min-width: 100px;
}

.pk-seg-icon {
  color: var(--pk-ink-muted);
  font-size: 14px;
  flex-shrink: 0;
}

.pk-seg-field input {
  width: 100%;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--pk-ink);
  font-family: var(--pk-font-mono);
  font-size: 12.5px;
}

.pk-seg-field input::placeholder {
  font-family: var(--pk-font-sans);
  color: var(--pk-ink-faint);
}

.pk-seg-divider {
  width: 1px;
  height: 18px;
  background: var(--pk-border);
  flex-shrink: 0;
}

.pk-conn-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.pk-conn-dot.is-ok {
  background: var(--pk-success);
  box-shadow: 0 0 0 2px var(--pk-success-soft);
}

.pk-conn-dot.is-err {
  background: var(--pk-danger);
  box-shadow: 0 0 0 2px var(--pk-danger-soft);
}

.pk-inline-icon-btn {
  border: none;
  background: transparent;
  color: var(--pk-ink-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  cursor: pointer;
  flex-shrink: 0;
}

.pk-inline-icon-btn:hover {
  color: var(--pk-ink);
  background: var(--pk-surface-subtle);
}

.pk-tag-mode-btn {
  border: 1px solid var(--pk-accent-border);
  background: var(--pk-accent-soft);
  color: var(--pk-accent);
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 5px;
  cursor: pointer;
  flex-shrink: 0;
}

.pk-seg-settings-btn {
  border: none;
  background: transparent;
  color: var(--pk-ink-muted);
  width: 30px;
  height: 30px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  margin-right: 4px;
  transition: all 0.15s ease;
}

.pk-seg-settings-btn:hover {
  color: var(--pk-ink);
  background: var(--pk-surface-subtle);
}

.pk-fetch-btn {
  height: 32px;
  border-radius: 8px;
  padding: 0 12px;
  flex-shrink: 0;
}

/* Credential Popover */
.pk-cred-popover {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pk-cred-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pk-cred-pop-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-conn-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
}

.pk-conn-badge.is-ok {
  color: var(--pk-success);
  background: var(--pk-success-soft);
}

.pk-conn-badge.is-err {
  color: var(--pk-danger);
  background: var(--pk-danger-soft);
}

.pk-conn-msg {
  margin: 0;
  font-size: 12px;
  color: var(--pk-ink-secondary);
  background: var(--pk-surface-subtle);
  padding: 7px 10px;
  border-radius: 7px;
}

.pk-cred-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--pk-surface-subtle);
}

.pk-cred-row-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pk-ink);
}

.pk-cred-row-sub {
  font-size: 11px;
  color: var(--pk-ink-muted);
}

.pk-cred-pop-actions {
  display: flex;
  gap: 8px;
}

.pk-cred-pop-actions > * {
  flex: 1;
}

/* Right Action Bar */
.pk-topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.pk-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--pk-ink-secondary);
  font-family: var(--pk-font-sans);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.pk-tool-btn:hover {
  color: var(--pk-ink);
  background: var(--pk-surface-subtle);
  border-color: var(--pk-border);
}

.pk-tool-btn.is-active {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
}

.pk-tool-btn.is-waiting {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
}

.pk-tool-btn.is-live {
  color: var(--pk-success);
  background: var(--pk-success-soft);
  border-color: var(--pk-success-border);
}

.pk-tool-btn.pk-icon-only {
  width: 34px;
  padding: 0;
}

.pk-mobile-only {
  display: none;
}

/* Mobile Drawer */
.pk-mobile-drawer {
  border-top: 1px solid var(--pk-border);
  background: var(--pk-surface);
  padding: 14px 16px 16px;
  box-shadow: var(--pk-shadow-card);
}

.pk-mobile-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pk-mobile-fields {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pk-mobile-tag-row {
  display: flex;
  gap: 8px;
}

.pk-mobile-options-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 2px;
}

.pk-mobile-switch-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pk-ink-secondary);
}

.pk-mobile-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 1280px) {
  .pk-hide-lg {
    display: none;
  }
}

@media (max-width: 1060px) {
  .pk-hide-md {
    display: none;
  }
}

@media (max-width: 900px) {
  .pk-command-strip {
    display: none;
  }

  .pk-mobile-only {
    display: inline-flex;
  }

  .pk-topbar-inner {
    padding: 0 12px;
  }
}

@media (max-width: 560px) {
  .pk-hide-sm,
  .pk-demo-pill {
    display: none;
  }

  .pk-topbar-inner {
    gap: 6px;
    padding: 0 8px;
  }

  .pk-topbar-actions {
    gap: 2px;
  }

  .pk-tool-btn {
    padding: 0 7px;
  }

  .pk-mobile-drawer {
    max-height: calc(100dvh - var(--pk-topbar-h));
    overflow-y: auto;
  }
}
</style>
