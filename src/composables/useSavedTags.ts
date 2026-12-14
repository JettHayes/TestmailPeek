import { ref } from 'vue'
import type { SavedTag } from '@/types/email'

const STORAGE_KEY = 'pk_saved_tags'
const MAX_SAVED_TAGS = 100
const RANDOM_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

function sanitizeTagSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^[._-]+|[._-]+$/g, '')
}

function loadSavedTags(): SavedTag[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter((item): item is SavedTag => {
        if (!item || typeof item !== 'object') return false
        const candidate = item as Partial<SavedTag>
        return (
          typeof candidate.id === 'string' &&
          typeof candidate.tag === 'string' &&
          candidate.tag.trim().length > 0 &&
          typeof candidate.note === 'string' &&
          typeof candidate.createdAt === 'number'
        )
      })
      .slice(0, MAX_SAVED_TAGS)
  } catch {
    return []
  }
}

function persistSavedTags(tags: SavedTag[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tags.slice(0, MAX_SAVED_TAGS)))
  } catch {
    // Ignore storage write errors
  }
}

function generateRandomSuffix(length = 6): string {
  let result = ''
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length)
    crypto.getRandomValues(bytes)
    for (let i = 0; i < length; i += 1) {
      result += RANDOM_ALPHABET[bytes[i] % RANDOM_ALPHABET.length]
    }
    return result
  }

  for (let i = 0; i < length; i += 1) {
    result += RANDOM_ALPHABET[Math.floor(Math.random() * RANDOM_ALPHABET.length)]
  }
  return result
}

const savedTags = ref<SavedTag[]>(loadSavedTags())
const activeTagDraft = ref<string>('test')

function generatedAddress(namespace: string, tagOverride?: string): string {
  const cleanNs = namespace.trim().toLowerCase()
  if (!cleanNs) return ''

  const rawTag = tagOverride !== undefined ? tagOverride : activeTagDraft.value
  const cleanTag = sanitizeTagSegment(rawTag) || 'test'
  return `${cleanNs}.${cleanTag}@inbox.testmail.app`
}

function randomizeTag(prefix = 't'): string {
  const cleanPrefix = sanitizeTagSegment(prefix)
  const suffix = generateRandomSuffix(6)
  const nextTag = cleanPrefix ? `${cleanPrefix}-${suffix}` : suffix
  activeTagDraft.value = nextTag
  return nextTag
}

function saveTag(tag?: string, note = ''): SavedTag | null {
  const cleanTag = sanitizeTagSegment(tag ?? activeTagDraft.value)
  if (!cleanTag) return null

  const cleanNote = note.trim()
  const existingIndex = savedTags.value.findIndex((item) => item.tag === cleanTag)

  if (existingIndex !== -1) {
    const existing = savedTags.value[existingIndex]
    const updated: SavedTag = {
      ...existing,
      note: cleanNote || existing.note,
      createdAt: Date.now(),
    }
    const nextList = [
      updated,
      ...savedTags.value.slice(0, existingIndex),
      ...savedTags.value.slice(existingIndex + 1),
    ]
    savedTags.value = nextList
    persistSavedTags(nextList)
    return updated
  }

  const created: SavedTag = {
    id: `tag-${Date.now()}-${generateRandomSuffix(4)}`,
    tag: cleanTag,
    note: cleanNote,
    createdAt: Date.now(),
  }

  const nextList = [created, ...savedTags.value].slice(0, MAX_SAVED_TAGS)
  savedTags.value = nextList
  persistSavedTags(nextList)
  return created
}

function removeTag(idOrTag: string): void {
  const target = idOrTag.trim()
  if (!target) return
  const nextList = savedTags.value.filter((item) => item.id !== target && item.tag !== target)
  if (nextList.length !== savedTags.value.length) {
    savedTags.value = nextList
    persistSavedTags(nextList)
  }
}

export function useSavedTags() {
  return {
    savedTags,
    activeTagDraft,
    generatedAddress,
    randomizeTag,
    saveTag,
    removeTag,
  }
}
