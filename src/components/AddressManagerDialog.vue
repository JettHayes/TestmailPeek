<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CopyDocument,
  Delete,
  Filter,
  MagicStick,
  Plus,
  Bell,
} from '@element-plus/icons-vue'
import type { SavedTag } from '@/types/email'

const props = defineProps<{
  modelValue: boolean
  namespace: string
  tagDraft: string
  generatedAddress: string
  savedTags: SavedTag[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'update:tagDraft': [value: string]
  randomize: []
  saveTag: [tag: string, note: string]
  removeTag: [id: string]
  useFilter: [tag: string]
  waitForTag: [tag: string]
  copyAddress: [address: string]
}>()

const noteInput = ref('')

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val),
})

const draftModel = computed({
  get: () => props.tagDraft,
  set: (val: string) => emit('update:tagDraft', val),
})

const effectiveNamespace = computed(() => props.namespace.trim() || 'your-namespace')

const composedPreview = computed(() => {
  if (props.generatedAddress) {
    return props.generatedAddress
  }
  const cleanTag = props.tagDraft.trim() || 'test'
  return `${effectiveNamespace.value}.${cleanTag}@inbox.testmail.app`
})

function formatSavedAddress(tag: string): string {
  return `${effectiveNamespace.value}.${tag}@inbox.testmail.app`
}

function handleSaveTag() {
  const cleanTag = props.tagDraft.trim()
  if (!cleanTag) return
  emit('saveTag', cleanTag, noteInput.value.trim())
  noteInput.value = ''
}

function handleUseFilter(tag: string) {
  emit('useFilter', tag)
  visible.value = false
}

function handleWaitForTag(tag: string) {
  emit('waitForTag', tag)
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    title="测试邮箱地址与常用 Tag 管理"
    width="560px"
    align-center
    destroy-on-close
    class="pk-address-dialog"
  >
    <div class="pk-addr-body">
      <p class="pk-addr-desc">
        向任意带标签的地址发送邮件，Testmail 会自动路由到当前命名空间并按 Tag 隔离归类。
      </p>

      <!-- Custom tag composer -->
      <div class="pk-addr-section">
        <label class="pk-field-label">自定义 Tag 标签</label>
        <div class="pk-tag-composer">
          <el-input
            v-model="draftModel"
            placeholder="例如：signup.qa / otp-01"
            class="pk-mono-input"
            clearable
            @keyup.enter="handleSaveTag"
          >
            <template #prepend>#</template>
          </el-input>
          <el-button @click="emit('randomize')">
            <el-icon class="el-icon--left"><MagicStick /></el-icon>
            随机生成
          </el-button>
        </div>

        <!-- Preview box -->
        <div class="pk-preview-box">
          <div class="pk-preview-addr pk-mono" :title="composedPreview">
            {{ composedPreview }}
          </div>
          <el-button
            type="primary"
            size="small"
            @click="emit('copyAddress', composedPreview)"
          >
            <el-icon class="el-icon--left"><CopyDocument /></el-icon>
            复制地址
          </el-button>
        </div>

        <!-- Quick actions for current draft -->
        <div class="pk-draft-save-row">
          <el-input
            v-model="noteInput"
            placeholder="可选备注（如：注册验证 / 账单通知）"
            size="small"
            maxlength="40"
            @keyup.enter="handleSaveTag"
          />
          <el-button
            size="small"
            type="primary"
            plain
            :disabled="!tagDraft.trim()"
            @click="handleSaveTag"
          >
            <el-icon class="el-icon--left"><Plus /></el-icon>
            保存为常用 Tag
          </el-button>
        </div>

        <div v-if="tagDraft.trim()" class="pk-quick-draft-actions">
          <el-button size="small" text @click="handleUseFilter(tagDraft.trim())">
            <el-icon class="el-icon--left"><Filter /></el-icon>
            按此 Tag 筛选收件箱
          </el-button>
          <el-button size="small" text type="primary" @click="handleWaitForTag(tagDraft.trim())">
            <el-icon class="el-icon--left"><Bell /></el-icon>
            等待此 Tag 新邮件
          </el-button>
        </div>
      </div>

      <!-- Saved frequent tags -->
      <div class="pk-addr-section">
        <div class="pk-section-head">
          <span class="pk-field-label">常用 Tag 地址簿</span>
          <span class="pk-count-badge pk-tabular">{{ savedTags.length }}</span>
        </div>

        <div v-if="savedTags.length" class="pk-saved-list">
          <div v-for="item in savedTags" :key="item.id" class="pk-saved-row">
            <div class="pk-saved-info">
              <div class="pk-saved-top">
                <span class="pk-saved-tag pk-mono">#{{ item.tag }}</span>
                <span v-if="item.note" class="pk-saved-note">{{ item.note }}</span>
              </div>
              <div class="pk-saved-addr pk-mono">
                {{ formatSavedAddress(item.tag) }}
              </div>
            </div>

            <div class="pk-saved-actions">
              <el-tooltip content="复制完整地址" placement="top">
                <el-button
                  size="small"
                  circle
                  @click="emit('copyAddress', formatSavedAddress(item.tag))"
                >
                  <el-icon><CopyDocument /></el-icon>
                </el-button>
              </el-tooltip>
              <el-tooltip content="按此 Tag 筛选" placement="top">
                <el-button size="small" circle @click="handleUseFilter(item.tag)">
                  <el-icon><Filter /></el-icon>
                </el-button>
              </el-tooltip>
              <el-tooltip content="等待此 Tag 新邮件" placement="top">
                <el-button size="small" circle type="primary" plain @click="handleWaitForTag(item.tag)">
                  <el-icon><Bell /></el-icon>
                </el-button>
              </el-tooltip>
              <el-tooltip content="删除" placement="top">
                <el-button size="small" circle text type="danger" @click="emit('removeTag', item.id)">
                  <el-icon><Delete /></el-icon>
                </el-button>
              </el-tooltip>
            </div>
          </div>
        </div>

        <div v-else class="pk-saved-empty">
          尚未保存常用 Tag。输入自定义 Tag 后点击「保存为常用 Tag」，方便下次一键复制或等待收信。
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.pk-addr-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.pk-addr-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--pk-ink-secondary);
}

.pk-addr-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pk-section-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pk-field-label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--pk-ink);
  letter-spacing: -0.01em;
}

.pk-count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 19px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pk-accent);
  background: var(--pk-accent-soft);
}

.pk-tag-composer {
  display: flex;
  gap: 8px;
}

.pk-mono-input :deep(.el-input__inner) {
  font-family: var(--pk-font-mono);
  font-size: 13px;
}

.pk-preview-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 13px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border);
}

.pk-preview-addr {
  font-size: 13px;
  font-weight: 500;
  color: var(--pk-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-draft-save-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.pk-quick-draft-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: -2px;
}

.pk-saved-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 248px;
  overflow-y: auto;
  padding-right: 2px;
}

.pk-saved-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--pk-radius-md);
  background: var(--pk-surface-subtle);
  border: 1px solid var(--pk-border-subtle);
  transition: border-color 0.15s ease;
}

.pk-saved-row:hover {
  border-color: var(--pk-border-strong);
}

.pk-saved-info {
  min-width: 0;
  flex: 1;
}

.pk-saved-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}

.pk-saved-tag {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pk-accent);
}

.pk-saved-note {
  font-size: 12px;
  color: var(--pk-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-saved-addr {
  font-size: 11.5px;
  color: var(--pk-ink-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-saved-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.pk-saved-empty {
  padding: 18px 14px;
  text-align: center;
  font-size: 12.5px;
  color: var(--pk-ink-muted);
  background: var(--pk-surface-subtle);
  border: 1px dashed var(--pk-border);
  border-radius: var(--pk-radius-md);
}

@media (max-width: 580px) {
  .pk-address-dialog :deep(.el-dialog) {
    width: 92vw !important;
  }

  .pk-preview-box,
  .pk-saved-row {
    flex-direction: column;
    align-items: stretch;
  }

  .pk-saved-actions {
    justify-content: flex-end;
  }
}
</style>
