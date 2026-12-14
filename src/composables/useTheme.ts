import { computed, ref, watch } from 'vue'
import type { ResolvedTheme, ThemePreference } from '@/types/email'

const STORAGE_KEY = 'pk_theme'
const VALID_PREFERENCES: ReadonlySet<ThemePreference> = new Set(['light', 'dark', 'system'])

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system'
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw && VALID_PREFERENCES.has(raw as ThemePreference)) {
      return raw as ThemePreference
    }
  } catch {
    // Ignore storage read errors
  }
  return 'system'
}

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function applyThemeToDom(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-theme', resolved)
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
}

const preference = ref<ThemePreference>(readStoredPreference())
const systemDark = ref<boolean>(getSystemDark())

const resolvedTheme = computed<ResolvedTheme>(() => {
  if (preference.value === 'system') {
    return systemDark.value ? 'dark' : 'light'
  }
  return preference.value
})

let initialized = false

function ensureInitialized(): void {
  if (initialized) return
  initialized = true

  applyThemeToDom(resolvedTheme.value)

  watch(resolvedTheme, (next) => {
    applyThemeToDom(next)
  })

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent): void => {
      systemDark.value = event.matches
    }

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange)
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange)
    }
  }
}

function setTheme(next: ThemePreference): void {
  if (!VALID_PREFERENCES.has(next)) return
  preference.value = next
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage write errors
    }
  }
}

function cycleTheme(): void {
  const order: ThemePreference[] = ['light', 'dark', 'system']
  const idx = order.indexOf(preference.value)
  const next = order[(idx + 1) % order.length]
  setTheme(next)
}

export function useTheme() {
  ensureInitialized()

  return {
    preference,
    resolvedTheme,
    setTheme,
    cycleTheme,
  }
}
