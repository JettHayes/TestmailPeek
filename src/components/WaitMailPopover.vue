<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Bell, CopyDocument, InfoFilled, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import type { SavedTag, TagMatchMode } from '@/types/email'

const props = defineProps<{
  modelValue: boolean
  namespace: string
  hasCredentials: boolean
  savedTags: SavedTag[]
  waiting: boolean
  waitTag: string
  elapsedSeconds: number
  maxSeconds: number
  initialTag?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  start: [payload: { tag: string; matchMode: TagMatchMode; maxSeconds: number }]
  stop: []
  copyAddress: [address: string]
}>()

const tagInput = ref('')
const matchMode = ref<TagMatchMode>('exact')
const durationSeconds = ref<number>(60)

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val),
})

watch(
  () => props.initialTag,
  (val) => {
    if (val) {
      tagInput.value = val
    }
  },
  { immediate: true },
)

watch(
  () => props.modelValue,
  (open) => {
    if (open && props.waitTag) {
      tagInput.value = props.waitTag
    } else if (open && props.initialTag) {
      tagInput.value = props.initialTag
    }
  },
)

const targetAddress = computed(() => {
  const ns = props.namespace.trim() || 'your-namespace'
  const tag = (props.waiting ? props.waitTag : tagInput.value).trim()
  if (!tag) return `${ns}.<任意Tag>@inbox.testmail.app`
  return `${ns}.${tag}@inbox.testmail.app`
})

const progressPercent = computed(() => {
  if (!props.maxSeconds || props.maxSeconds <= 0) return 0
  return Math.min(100, Math.round((props.elapsedSeconds / props.maxSeconds) * 100))
})

const remainingSeconds = computed(() => {
  return Math.max(0, props.maxSeconds - props.elapsedSeconds)
})

function handleStart() {
  emit('start', {
    tag: tagInput.value.trim(),
    matchMode: matchMode.value,
    maxSeconds: durationSeconds.value,
  })
}

function selectSavedTag(tag: string) {
  tagInput.value = tag
}
</script>

<template>
  <el-dialog
    v-model="visible"
    title="等待新邮件（LiveQuery 实时监听）"
    width="500px"
    align-center
    class="pk-wait-dialog"
  >
    <div class="pk-wait-body">
      <!-- Active waiting status banner -->
      <div v-if="waiting" class="pk-wait-active-card">
        <div class="pk-wait-active-top">
          <div class="pk-wait-live-label">
            <span class="pk-live-dot is-indigo"></span>
            <span>正在监听新邮件到达...</span>
          </div>
          <span class="pk-wait-timer pk-mono pk-tabular">
            已等待 {{ elapsedSeconds }}s / {{ maxSeconds }}s
          </span>
        </div>

        <div class="pk-progress-track">
          <div class="pk-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
        </div>

        <div class="pk-wait-active-meta">
          <span v-if="waitTag" class="pk-mono">目标 Tag：#{{ waitTag }}</span>
          <span v-else>监听当前命名空间全部新邮件</span>
          <span class="pk-tabular">剩余 {{ remainingSeconds }}s</span>
        </div>

        <div class="pk-wait-active-actions">
          <el-button
            v-if="waitTag"
            size="small"
            @click="emit('copyAddress', targetAddress)"
          >
            <el-icon class="el-icon--left"><CopyDocument /></el-icon>
            复制收件地址
          </el-button>
          <el-button type="danger" plain size="small" @click="emit('stop')">
            <el-icon class="el-icon--left"><VideoPause /></el-icon>
            停止等待
          </el-button>
        </div>
      </div>

      <!-- Configuration form -->
      <template v-else>
        <div class="pk-wait-field">
          <label class="pk-field-label">监听 Tag（留空则监听整个命名空间）</label>
          <el-input
            v-model="tagInput"
            placeholder="例如：signup.test 或留空"
            class="pk-mono-input"
            clearable
          >
            <template #prepend>#</template>
          </el-input>

          <div v-if="savedTags.length" class="pk-saved-chips">
            <span class="pk-chip-hint">常用：</span>
            <button
              v-for="item in savedTags.slice(0, 6)"
              :key="item.id"
              type="button"
              class="pk-tag-chip pk-mono"
              :class="{ 'is-active': tagInput === item.tag }"
              @click="selectSavedTag(item.tag)"
            >
              #{{ item.tag }}
            </button>
          </div>
        </div>

        <div class="pk-wait-row-2">
          <div class="pk-wait-field">
            <label class="pk-field-label">Tag 匹配方式</label>
            <div class="pk-seg-control">
              <button
                type="button"
                class="pk-seg-opt"
                :class="{ 'is-active': matchMode === 'exact' }"
                @click="matchMode = 'exact'"
              >
                精确匹配
              </button>
              <button
                type="button"
                class="pk-seg-opt"
                :class="{ 'is-active': matchMode === 'prefix' }"
                @click="matchMode = 'prefix'"
              >
                前缀匹配
              </button>
            </div>
          </div>

          <div class="pk-wait-field">
            <label class="pk-field-label">最长等待时间</label>
            <div class="pk-seg-control pk-tabular">
              <button
                v-for="sec in [30, 60, 90]"
                :key="sec"
                type="button"
                class="pk-seg-opt"
                :class="{ 'is-active': durationSeconds === sec }"
                @click="durationSeconds = sec"
              >
                {{ sec }}s
              </button>
            </div>
          </div>
        </div>

        <div class="pk-target-preview">
          <span class="pk-target-label">发信测试地址</span>
          <div class="pk-target-row">
            <code class="pk-mono">{{ targetAddress }}</code>
            <el-button
              v-if="tagInput.trim()"
              size="small"
              text
              type="primary"
              @click="emit('copyAddress', targetAddress)"
            >
              复制
            </el-button>
          </div>
        </div>
      </template>

      <!-- Quota & Serverless compatibility notice -->
      <div class="pk-wait-notice">
        <el-icon class="pk-notice-icon"><InfoFilled /></el-icon>
        <div>
          采用分段有界 <strong>LiveQuery</strong>（每次短连接约 7–8 秒），兼顾 Vercel Hobby 10 秒函数超时限制与 Testmail API 额度保护；新邮件到达时将自动高亮选中并弹出通知。
        </div>
      </div>

      <div v-if="!waiting" class="pk-wait-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button
          type="primary"
          :disabled="!hasCredentials"
          @click="handleStart"
        >
          <el-icon class="el-icon--left"><VideoPlay /></el-icon>
          {{ hasCredentials ? '开始等待新邮件' : '请先输入凭证' }}
        </el-button>
      </div>
      <div v-else class="pk-wait-footer">
        <span class="pk-bg-hint">
          <el-icon><Bell /></el-icon>
          关闭弹窗后仍会在后台继续监听
        </span>
        <el-button @click="visible = false">后台继续</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.pk-wait-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pk-wait-active-card {
  padding: 16px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-accent-soft);
  border: 1px solid var(--pk-accent-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pk-wait-active-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pk-wait-live-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-wait-timer {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pk-accent);
}

.pk-progress-track {
  height: 6px;
  border-radius: 999px;
  background: var(--pk-surface);
  overflow: hidden;
  border: 1px solid var(--pk-border-subtle);
}

.pk-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--pk-accent-solid), #00c4ff);
  transition: width 0.35s ease;
}

.pk-wait-active-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pk-ink-secondary);
}

.pk-wait-active-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.pk-wait-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.pk-field-label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--pk-ink);
}

.pk-mono-input :deep(.el-input__inner) {
  font-family: var(--pk-font-mono);
  font-size: 13px;
}

.pk-saved-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.pk-chip-hint {
  font-size: 12px;
  color: var(--pk-ink-muted);
}

.pk-tag-chip {
  border: 1px solid var(--pk-border);
  background: var(--pk-surface-subtle);
  color: var(--pk-ink-secondary);
  font-size: 11.5px;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pk-tag-chip:hover {
  border-color: var(--pk-accent-border);
  color: var(--pk-accent);
}

.pk-tag-chip.is-active {
  background: var(--pk-accent-soft);
  border-color: var(--pk-accent-border);
  color: var(--pk-accent);
  font-weight: 600;
}

.pk-wait-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.pk-seg-control {
  display: flex;
  padding: 3px;
  border-radius: var(--pk-radius-sm);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
  gap: 3px;
}

.pk-seg-opt {
  flex: 1;
  border: none;
  background: transparent;
  color: var(--pk-ink-secondary);
  font-size: 12.5px;
  font-weight: 600;
  padding: 6px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pk-seg-opt:hover {
  color: var(--pk-ink);
}

.pk-seg-opt.is-active {
  background: var(--pk-surface);
  color: var(--pk-accent);
  box-shadow: var(--pk-shadow-xs);
}

.pk-target-preview {
  padding: 10px 12px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border-subtle);
}

.pk-target-label {
  display: block;
  font-size: 11.5px;
  color: var(--pk-ink-muted);
  margin-bottom: 4px;
}

.pk-target-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pk-target-row code {
  font-size: 12.5px;
  color: var(--pk-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-wait-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: var(--pk-radius-sm);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border-subtle);
  font-size: 12px;
  line-height: 1.55;
  color: var(--pk-ink-muted);
}

.pk-notice-icon {
  margin-top: 2px;
  color: var(--pk-accent);
  flex-shrink: 0;
}

.pk-wait-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

.pk-bg-hint {
  margin-right: auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--pk-ink-muted);
}

@media (max-width: 540px) {
  .pk-wait-dialog :deep(.el-dialog) {
    width: 92vw !important;
  }

  .pk-wait-row-2 {
    grid-template-columns: 1fr;
  }
}
</style>
