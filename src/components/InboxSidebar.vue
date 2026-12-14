<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Check,
  Close,
  Filter,
  Message,
  MessageBox,
  Paperclip,
  Search,
  SortDown,
  SortUp,
} from '@element-plus/icons-vue'
import type {
  EmailItem,
  LocalQuickFilter,
  ServerSearchFilters,
  SortField,
} from '@/types/email'
import {
  formatFullDate,
  formatRelativeTime,
  formatSenderName,
  getMailSnippet,
} from '@/utils/formatters'

type TimePreset = 'any' | '1h' | '24h' | '3d' | 'custom'

const props = defineProps<{
  items: EmailItem[]
  filteredItems: EmailItem[]
  totalCount: number
  currentId: string | null
  loading: boolean
  hasMore: boolean
  mobile: boolean
  quickSearch: string
  localFilter: LocalQuickFilter
  serverFilters: ServerSearchFilters
  unreadCount: number
  otpCount: number
  attachmentCount: number
  htmlCount: number
  isRead: (id: string) => boolean
  hiddenOnMobile?: boolean
}>()

const emit = defineEmits<{
  'update:quickSearch': [value: string]
  'update:localFilter': [value: LocalQuickFilter]
  select: [email: EmailItem]
  toggleRead: [id: string]
  markAllRead: []
  loadMore: []
  filterByTag: [tag: string]
  applyServerFilters: [filters: Partial<ServerSearchFilters>]
  resetServerFilters: []
  resetLocalFilters: []
  loadDemo: []
}>()

const searchInputRef = ref<HTMLInputElement | null>(null)
const advancedOpen = ref(false)

// Local draft for server filter form
const draftFrom = ref('')
const draftSubject = ref('')
const draftBody = ref('')
const draftSortField = ref<SortField>('timestamp')
const draftSortOrder = ref<'desc' | 'asc'>('desc')
const timePreset = ref<TimePreset>('any')
const customDateRange = ref<[Date, Date] | undefined>(undefined)

function handleCustomDateChange(val: unknown) {
  if (Array.isArray(val) && val.length === 2 && val[0] instanceof Date && val[1] instanceof Date) {
    customDateRange.value = [val[0], val[1]]
  } else {
    customDateRange.value = undefined
  }
}

function syncDraftFromProps() {
  draftFrom.value = props.serverFilters.from
  draftSubject.value = props.serverFilters.subject
  draftBody.value = props.serverFilters.body
  draftSortField.value = props.serverFilters.sortField
  draftSortOrder.value = props.serverFilters.sortOrder
  if (props.serverFilters.timestampFrom === null && props.serverFilters.timestampTo === null) {
    timePreset.value = 'any'
    customDateRange.value = undefined
  }
}

watch(
  () => ({ ...props.serverFilters }),
  () => {
    syncDraftFromProps()
  },
  { immediate: true },
)

const activeServerFilterCount = computed(() => {
  let count = 0
  if (props.serverFilters.from.trim()) count += 1
  if (props.serverFilters.subject.trim()) count += 1
  if (props.serverFilters.body.trim()) count += 1
  if (props.serverFilters.timestampFrom !== null || props.serverFilters.timestampTo !== null) {
    count += 1
  }
  if (props.serverFilters.sortField !== 'timestamp' || props.serverFilters.sortOrder !== 'desc') {
    count += 1
  }
  return count
})

const sortOptions: { label: string; value: SortField }[] = [
  { label: '接收时间', value: 'timestamp' },
  { label: '邮件主题', value: 'subject' },
  { label: '发件人', value: 'from' },
  { label: 'Tag 标签', value: 'tag' },
  { label: 'Spam 评分', value: 'spam_score' },
]

const timePresetOptions: { label: string; value: TimePreset }[] = [
  { label: '不限', value: 'any' },
  { label: '最近1小时', value: '1h' },
  { label: '最近24小时', value: '24h' },
  { label: '最近3天', value: '3d' },
  { label: '自定义', value: 'custom' },
]

function computeTimeBounds(): { timestampFrom: number | null; timestampTo: number | null } {
  const now = Date.now()
  switch (timePreset.value) {
    case '1h':
      return { timestampFrom: now - 3600 * 1000, timestampTo: null }
    case '24h':
      return { timestampFrom: now - 24 * 3600 * 1000, timestampTo: null }
    case '3d':
      return { timestampFrom: now - 3 * 24 * 3600 * 1000, timestampTo: null }
    case 'custom':
      if (customDateRange.value && customDateRange.value.length === 2) {
        return {
          timestampFrom: customDateRange.value[0].getTime(),
          timestampTo: customDateRange.value[1].getTime(),
        }
      }
      return { timestampFrom: null, timestampTo: null }
    case 'any':
    default:
      return { timestampFrom: null, timestampTo: null }
  }
}

function handleApplyServerFilters() {
  const { timestampFrom, timestampTo } = computeTimeBounds()
  emit('applyServerFilters', {
    from: draftFrom.value.trim(),
    subject: draftSubject.value.trim(),
    body: draftBody.value.trim(),
    timestampFrom,
    timestampTo,
    sortField: draftSortField.value,
    sortOrder: draftSortOrder.value,
  })
}

function handleResetServerFilters() {
  timePreset.value = 'any'
  customDateRange.value = undefined
  emit('resetServerFilters')
}

function isHighSpam(item: EmailItem): boolean {
  return typeof item.spam_score === 'number' && item.spam_score >= 5
}

function focusSearch() {
  searchInputRef.value?.focus()
  searchInputRef.value?.select()
}

defineExpose({ focusSearch })
</script>

<template>
  <aside class="pk-inbox" :class="{ 'is-hidden-mobile': hiddenOnMobile }">
    <!-- Controls Header -->
    <div class="pk-inbox-controls">
      <div class="pk-search-row">
        <div class="pk-search-box">
          <el-icon class="pk-search-icon"><Search /></el-icon>
          <input
            ref="searchInputRef"
            :value="quickSearch"
            type="text"
            placeholder="搜索主题、发件人、验证码..."
            aria-label="本地快速搜索"
            @input="emit('update:quickSearch', ($event.target as HTMLInputElement).value)"
          />
          <button
            v-if="quickSearch"
            type="button"
            class="pk-search-clear"
            aria-label="清除搜索"
            @click="emit('update:quickSearch', '')"
          >
            <el-icon :size="13"><Close /></el-icon>
          </button>
          <kbd v-else class="pk-kbd">/</kbd>
        </div>

        <el-tooltip content="服务端高级筛选与排序" placement="top">
          <button
            type="button"
            class="pk-adv-toggle"
            :class="{ 'is-active': advancedOpen || activeServerFilterCount > 0 }"
            :aria-expanded="advancedOpen"
            @click="advancedOpen = !advancedOpen"
          >
            <el-icon :size="15"><Filter /></el-icon>
            <span v-if="activeServerFilterCount > 0" class="pk-adv-count pk-tabular">
              {{ activeServerFilterCount }}
            </span>
          </button>
        </el-tooltip>
      </div>

      <!-- Collapsible Advanced Server Filter Panel -->
      <div v-if="advancedOpen" class="pk-adv-panel">
        <div class="pk-adv-title-row">
          <span class="pk-adv-title">服务端高级筛选（Testmail GraphQL）</span>
          <button type="button" class="pk-adv-close" @click="advancedOpen = false">收起</button>
        </div>

        <div class="pk-adv-grid">
          <el-input
            v-model="draftFrom"
            size="small"
            placeholder="发件人包含（from）"
            clearable
            @keyup.enter="handleApplyServerFilters"
          />
          <el-input
            v-model="draftSubject"
            size="small"
            placeholder="主题包含（subject）"
            clearable
            @keyup.enter="handleApplyServerFilters"
          />
          <el-input
            v-model="draftBody"
            size="small"
            placeholder="正文包含（body）"
            clearable
            @keyup.enter="handleApplyServerFilters"
          />
        </div>

        <!-- Time range presets -->
        <div class="pk-adv-section">
          <span class="pk-adv-label">时间范围</span>
          <div class="pk-time-presets">
            <button
              v-for="preset in timePresetOptions"
              :key="preset.value"
              type="button"
              class="pk-preset-chip"
              :class="{ 'is-active': timePreset === preset.value }"
              @click="timePreset = preset.value"
            >
              {{ preset.label }}
            </button>
          </div>
          <el-date-picker
            v-if="timePreset === 'custom'"
            :model-value="customDateRange ?? ''"
            type="datetimerange"
            :single-panel="mobile"
            size="small"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            style="width: 100%; margin-top: 6px"
            @update:model-value="handleCustomDateChange"
          />
        </div>

        <!-- Sort -->
        <div class="pk-adv-sort-row">
          <el-select v-model="draftSortField" size="small" style="flex: 1">
            <el-option
              v-for="opt in sortOptions"
              :key="opt.value"
              :label="`按${opt.label}排序`"
              :value="opt.value"
            />
          </el-select>
          <el-button
            size="small"
            @click="draftSortOrder = draftSortOrder === 'desc' ? 'asc' : 'desc'"
          >
            <el-icon class="el-icon--left">
              <SortDown v-if="draftSortOrder === 'desc'" />
              <SortUp v-else />
            </el-icon>
            {{ draftSortOrder === 'desc' ? '降序' : '升序' }}
          </el-button>
        </div>

        <div class="pk-adv-actions">
          <el-button size="small" @click="handleResetServerFilters">重置</el-button>
          <el-button size="small" type="primary" :loading="loading" @click="handleApplyServerFilters">
            应用服务端筛选
          </el-button>
        </div>
      </div>

      <!-- Quick Local Filter Chips + Mark All Read -->
      <div class="pk-filter-row">
        <div class="pk-filter-chips">
          <button
            type="button"
            class="pk-filter-chip"
            :class="{ 'is-active': localFilter === 'all' }"
            @click="emit('update:localFilter', 'all')"
          >
            全部 <span class="pk-tabular">{{ items.length }}</span>
          </button>
          <button
            type="button"
            class="pk-filter-chip"
            :class="{ 'is-active': localFilter === 'unread' }"
            @click="emit('update:localFilter', 'unread')"
          >
            未读 <span class="pk-tabular">{{ unreadCount }}</span>
          </button>
          <button
            type="button"
            class="pk-filter-chip"
            :class="{ 'is-active': localFilter === 'otp' }"
            @click="emit('update:localFilter', 'otp')"
          >
            验证码 <span class="pk-tabular">{{ otpCount }}</span>
          </button>
          <button
            type="button"
            class="pk-filter-chip"
            :class="{ 'is-active': localFilter === 'attachments' }"
            @click="emit('update:localFilter', 'attachments')"
          >
            附件 <span class="pk-tabular">{{ attachmentCount }}</span>
          </button>
          <button
            type="button"
            class="pk-filter-chip"
            :class="{ 'is-active': localFilter === 'html' }"
            @click="emit('update:localFilter', 'html')"
          >
            HTML <span class="pk-tabular">{{ htmlCount }}</span>
          </button>
        </div>

        <button
          v-if="unreadCount > 0"
          type="button"
          class="pk-mark-all-btn"
          title="将当前列表全部标为已读"
          @click="emit('markAllRead')"
        >
          <el-icon :size="12"><Check /></el-icon>
          <span>全部已读</span>
        </button>
      </div>
    </div>

    <!-- Email List -->
    <div class="pk-inbox-list" role="listbox" aria-label="邮件列表">
      <!-- Skeleton Loader -->
      <template v-if="loading && !items.length">
        <div v-for="n in 6" :key="n" class="pk-mail-skeleton" aria-hidden="true">
          <el-skeleton animated :rows="2" />
        </div>
      </template>

      <!-- Mail Items -->
      <template v-else-if="filteredItems.length">
        <div
          v-for="item in filteredItems"
          :key="item.id"
          role="option"
          tabindex="0"
          :aria-selected="currentId === item.id"
          class="pk-mail-row"
          :class="{
            'is-selected': currentId === item.id,
            'is-unread': !isRead(item.id),
          }"
          @click="emit('select', item)"
          @keydown.enter.prevent="emit('select', item)"
          @keydown.space.prevent="emit('select', item)"
        >
          <div class="pk-mail-row-top">
            <div class="pk-mail-sender-wrap">
              <span
                v-if="!isRead(item.id)"
                class="pk-unread-dot"
                title="未读邮件"
              ></span>
              <span class="pk-mail-sender">{{ formatSenderName(item) }}</span>
            </div>

            <div class="pk-mail-top-right">
              <span
                class="pk-mail-time pk-tabular"
                :title="formatFullDate(item.timestamp || item.date)"
              >
                {{ formatRelativeTime(item.timestamp || item.date) }}
              </span>
              <button
                type="button"
                class="pk-row-read-btn"
                :title="isRead(item.id) ? '标为未读' : '标为已读'"
                :aria-label="isRead(item.id) ? '标为未读' : '标为已读'"
                @click.stop="emit('toggleRead', item.id)"
              >
                <el-icon :size="13">
                  <Message v-if="isRead(item.id)" />
                  <Check v-else />
                </el-icon>
              </button>
            </div>
          </div>

          <div class="pk-mail-subject">{{ item.subject || '（无主题）' }}</div>
          <div class="pk-mail-preview">{{ getMailSnippet(item) }}</div>

          <div
            v-if="
              item._otp ||
              item.tag ||
              (item.attachments && item.attachments.length) ||
              isHighSpam(item)
            "
            class="pk-mail-tags"
          >
            <span v-if="item._otp" class="pk-mini-pill pk-mini-otp pk-mono pk-tabular">
              验证码 {{ item._otp }}
            </span>
            <button
              v-if="item.tag"
              type="button"
              class="pk-mini-pill pk-mini-tag pk-mono"
              title="点击按此 Tag 筛选"
              @click.stop="emit('filterByTag', item.tag)"
            >
              #{{ item.tag }}
            </button>
            <span
              v-if="item.attachments && item.attachments.length"
              class="pk-mini-pill pk-mini-att pk-tabular"
            >
              <el-icon :size="11"><Paperclip /></el-icon>
              {{ item.attachments.length }}
            </span>
            <span v-if="isHighSpam(item)" class="pk-mini-pill pk-mini-danger pk-tabular">
              Spam {{ (item.spam_score ?? 0).toFixed(1) }}
            </span>
          </div>
        </div>

        <!-- Load More Pagination -->
        <div v-if="hasMore" class="pk-load-more-wrap">
          <el-button
            :loading="loading"
            style="width: 100%"
            @click="emit('loadMore')"
          >
            {{ loading ? '正在加载更多...' : '加载更多邮件' }}
          </el-button>
        </div>
      </template>

      <!-- Empty List State -->
      <div v-else class="pk-inbox-empty">
        <div class="pk-empty-icon">
          <el-icon :size="24"><MessageBox /></el-icon>
        </div>
        <p class="pk-empty-title">
          {{
            items.length
              ? '没有匹配的筛选结果'
              : hasMore
                ? '当前页暂无匹配邮件'
                : '收件箱为空'
          }}
        </p>
        <p class="pk-empty-sub">
          {{
            items.length
              ? '尝试清空搜索词或切换筛选标签'
              : hasMore
                ? '后续分页可能包含符合条件的邮件，点击继续加载下一页'
                : '在顶部输入 Namespace 与 API Key 获取邮件，或先体验内置演示数据'
          }}
        </p>
        <div class="pk-empty-actions">
          <el-button
            v-if="items.length"
            size="small"
            @click="emit('resetLocalFilters')"
          >
            重置本地筛选
          </el-button>
          <el-button
            v-if="hasMore"
            size="small"
            type="primary"
            :loading="loading"
            @click="emit('loadMore')"
          >
            {{ loading ? '正在加载...' : '继续加载下一页' }}
          </el-button>
          <el-button
            v-if="!items.length && !hasMore"
            size="small"
            type="primary"
            plain
            @click="emit('loadDemo')"
          >
            体验内置演示数据
          </el-button>
        </div>
      </div>
    </div>

    <!-- Footer Status Bar -->
    <div class="pk-inbox-foot">
      <span class="pk-tabular">
        显示 {{ filteredItems.length }} / {{ totalCount || items.length }} 封
      </span>
      <span class="pk-foot-hints">
        <kbd class="pk-kbd">J</kbd><kbd class="pk-kbd">K</kbd> 切换 ·
        <kbd class="pk-kbd">/</kbd> 搜索 ·
        <kbd class="pk-kbd">R</kbd> 刷新
      </span>
    </div>
  </aside>
</template>

<style scoped>
.pk-inbox {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--pk-surface);
  border: 1px solid var(--pk-border);
  border-radius: var(--pk-radius-lg);
  box-shadow: var(--pk-shadow-card);
  overflow: hidden;
}

.pk-inbox-controls {
  padding: 12px 12px 10px;
  border-bottom: 1px solid var(--pk-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 9px;
  background: var(--pk-surface);
}

.pk-search-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.pk-search-box {
  flex: 1;
  min-width: 0;
  height: 35px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 9px;
  border-radius: var(--pk-radius-sm);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    background-color 0.15s ease;
}

.pk-search-box:focus-within {
  background: var(--pk-surface);
  border-color: var(--pk-accent-border);
  box-shadow: 0 0 0 3px var(--pk-accent-soft);
}

.pk-search-icon {
  color: var(--pk-ink-muted);
  font-size: 14px;
  flex-shrink: 0;
}

.pk-search-box input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--pk-ink);
  font-family: var(--pk-font-sans);
  font-size: 13px;
}

.pk-search-box input::placeholder {
  color: var(--pk-ink-faint);
}

.pk-search-clear {
  border: none;
  background: transparent;
  color: var(--pk-ink-muted);
  width: 20px;
  height: 20px;
  border-radius: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.pk-search-clear:hover {
  color: var(--pk-ink);
  background: var(--pk-border-subtle);
}

.pk-adv-toggle {
  position: relative;
  height: 35px;
  min-width: 35px;
  padding: 0 8px;
  border-radius: var(--pk-radius-sm);
  border: 1px solid var(--pk-border);
  background: var(--pk-surface-subtle);
  color: var(--pk-ink-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pk-adv-toggle:hover {
  color: var(--pk-ink);
  border-color: var(--pk-border-strong);
}

.pk-adv-toggle.is-active {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
}

.pk-adv-count {
  font-size: 11px;
  font-weight: 700;
}

/* Advanced Server Filter Panel */
.pk-adv-panel {
  padding: 11px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.pk-adv-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pk-adv-title {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-adv-close {
  border: none;
  background: transparent;
  font-size: 11.5px;
  color: var(--pk-ink-muted);
  cursor: pointer;
}

.pk-adv-close:hover {
  color: var(--pk-accent);
}

.pk-adv-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pk-adv-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.pk-adv-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--pk-ink-secondary);
}

.pk-time-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.pk-preset-chip {
  border: 1px solid var(--pk-border);
  background: var(--pk-surface);
  color: var(--pk-ink-secondary);
  font-size: 11.5px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.pk-preset-chip:hover {
  border-color: var(--pk-border-strong);
  color: var(--pk-ink);
}

.pk-preset-chip.is-active {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
  font-weight: 600;
}

.pk-adv-sort-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pk-adv-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding-top: 2px;
}

/* Quick filter chips */
.pk-filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.pk-filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}

.pk-filter-chip {
  border: 1px solid var(--pk-border);
  background: var(--pk-surface);
  color: var(--pk-ink-secondary);
  font-family: var(--pk-font-sans);
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 7px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.14s ease;
}

.pk-filter-chip span {
  font-size: 10.5px;
  opacity: 0.78;
}

.pk-filter-chip:hover {
  border-color: var(--pk-border-strong);
  color: var(--pk-ink);
}

.pk-filter-chip.is-active {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
}

.pk-mark-all-btn {
  border: none;
  background: transparent;
  color: var(--pk-accent);
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 6px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.pk-mark-all-btn:hover {
  background: var(--pk-accent-soft);
}

/* List container */
.pk-inbox-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pk-mail-skeleton {
  padding: 12px;
  border-radius: var(--pk-radius-md);
  border: 1px solid var(--pk-border-subtle);
}

/* Mail row card (full crisp border, no left-side bar) */
.pk-mail-row {
  position: relative;
  text-align: left;
  width: 100%;
  padding: 11px 12px;
  border-radius: var(--pk-radius-md);
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    box-shadow 0.14s ease;
  outline: none;
}

.pk-mail-row:hover {
  background: var(--pk-surface-hover);
  border-color: var(--pk-border);
}

.pk-mail-row:focus-visible {
  border-color: var(--pk-accent);
  box-shadow: 0 0 0 2px var(--pk-accent-soft);
}

.pk-mail-row.is-selected {
  background: var(--pk-surface-selected);
  border-color: var(--pk-accent-border);
  box-shadow: var(--pk-shadow-xs);
}

.pk-mail-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
}

.pk-mail-sender-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.pk-unread-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pk-accent);
  flex-shrink: 0;
}

.pk-mail-sender {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pk-ink-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-mail-row.is-unread .pk-mail-sender {
  color: var(--pk-ink);
  font-weight: 700;
}

.pk-mail-top-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.pk-mail-time {
  font-size: 11.5px;
  color: var(--pk-ink-muted);
  white-space: nowrap;
}

.pk-row-read-btn {
  opacity: 0;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  border: 1px solid var(--pk-border);
  background: var(--pk-surface);
  color: var(--pk-ink-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.14s ease;
}

.pk-mail-row:hover .pk-row-read-btn,
.pk-mail-row:focus-within .pk-row-read-btn {
  opacity: 1;
}

.pk-row-read-btn:hover {
  color: var(--pk-accent);
  border-color: var(--pk-accent-border);
}

.pk-mail-subject {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--pk-ink-secondary);
  margin-bottom: 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-mail-row.is-unread .pk-mail-subject {
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-mail-preview {
  font-size: 12px;
  line-height: 1.45;
  color: var(--pk-ink-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pk-mail-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 7px;
}

.pk-mini-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 600;
  padding: 1.5px 7px;
  border-radius: 5px;
  border: 1px solid transparent;
  line-height: 1.4;
}

.pk-mini-otp {
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
}

.pk-mini-tag {
  color: var(--pk-ink-secondary);
  background: var(--pk-surface-subtle);
  border-color: var(--pk-border);
  cursor: pointer;
  transition: all 0.14s ease;
}

.pk-mini-tag:hover {
  color: var(--pk-accent);
  border-color: var(--pk-accent-border);
  background: var(--pk-accent-soft);
}

.pk-mini-att {
  color: var(--pk-ink-secondary);
  background: var(--pk-surface-subtle);
  border-color: var(--pk-border);
}

.pk-mini-danger {
  color: var(--pk-danger);
  background: var(--pk-danger-soft);
  border-color: var(--pk-danger-border);
}

.pk-load-more-wrap {
  padding: 6px 2px 4px;
}

/* Empty inbox */
.pk-inbox-empty {
  margin: auto 0;
  padding: 36px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.pk-empty-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
  color: var(--pk-ink-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.pk-empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-empty-sub {
  margin: 0 0 6px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--pk-ink-muted);
  max-width: 260px;
}

.pk-empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

/* Footer */
.pk-inbox-foot {
  padding: 8px 12px;
  border-top: 1px solid var(--pk-border-subtle);
  background: var(--pk-surface-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--pk-ink-muted);
  flex-shrink: 0;
}

.pk-foot-hints {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

@media (max-width: 560px) {
  .pk-foot-hints {
    display: none;
  }
}
</style>
