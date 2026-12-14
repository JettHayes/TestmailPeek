import { ref } from 'vue'

const STORAGE_KEY = 'pk_read_ids'
const MAX_READ_IDS = 1000

function loadReadIdList(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const unique: string[] = []
    const seen = new Set<string>()
    for (const entry of parsed) {
      if (typeof entry === 'string' && entry.trim() && !seen.has(entry)) {
        seen.add(entry)
        unique.push(entry)
      }
    }
    return unique.slice(-MAX_READ_IDS)
  } catch {
    return []
  }
}

function saveReadIdList(list: string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-MAX_READ_IDS)))
  } catch {
    // Ignore storage write errors
  }
}

// Maintain insertion order for LRU-like pruning at MAX_READ_IDS
let orderedIds: string[] = loadReadIdList()
const readIds = ref<Set<string>>(new Set(orderedIds))

function syncState(): void {
  if (orderedIds.length > MAX_READ_IDS) {
    orderedIds = orderedIds.slice(-MAX_READ_IDS)
  }
  readIds.value = new Set(orderedIds)
  saveReadIdList(orderedIds)
}

function isRead(id: string): boolean {
  if (!id) return false
  return readIds.value.has(id)
}

function markRead(id: string): void {
  if (!id) return
  if (readIds.value.has(id)) return
  orderedIds.push(id)
  syncState()
}

function markUnread(id: string): void {
  if (!id || !readIds.value.has(id)) return
  orderedIds = orderedIds.filter((item) => item !== id)
  syncState()
}

function toggleRead(id: string): void {
  if (!id) return
  if (isRead(id)) {
    markUnread(id)
  } else {
    markRead(id)
  }
}

function markAllRead(ids: string[]): void {
  let changed = false
  const existing = readIds.value
  for (const id of ids) {
    if (id && !existing.has(id)) {
      orderedIds.push(id)
      changed = true
    }
  }
  if (changed) {
    syncState()
  }
}

function clearReadState(): void {
  if (orderedIds.length === 0) return
  orderedIds = []
  syncState()
}

export function useReadState() {
  return {
    readIds,
    isRead,
    markRead,
    markUnread,
    toggleRead,
    markAllRead,
    clearReadState,
  }
}
