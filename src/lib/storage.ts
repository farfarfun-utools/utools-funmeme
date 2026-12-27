import { MEME_TEMPLATES, type MemePreset } from './templates'

export type ViewId = 'discover' | 'maker' | 'textmeme' | 'emoji' | 'vault'
export type ThemeMode = 'system' | 'light' | 'dark'
export type Locale = 'zh-CN' | 'en'

export interface SavedMemeItem {
  id: string
  title: string
  dataUrl: string
  source: 'discover' | 'maker' | 'textmeme' | 'emoji'
  createdAt: number
}

export interface OnlineApiSettings {
  giphyApiKey: string
  tenorApiKey: string
  customApiUrl: string
}

export interface FunMemeState {
  version: number
  activeView: ViewId
  favorites: SavedMemeItem[]
  presets: MemePreset[]
  apiSettings: OnlineApiSettings
  settings: {
    theme: ThemeMode
    locale: Locale
  }
}

const STORAGE_KEY = 'funmeme_studio_v1'
const MAX_SAVED_MEMES = 36

const VALID_VIEWS = new Set<ViewId>(['discover', 'maker', 'textmeme', 'emoji', 'vault'])
const VALID_THEMES = new Set<ThemeMode>(['system', 'light', 'dark'])
const VALID_LOCALES = new Set<Locale>(['zh-CN', 'en'])

export function createDefaultState(): FunMemeState {
  return {
    version: 1,
    activeView: 'discover',
    favorites: [],
    presets: [],
    apiSettings: {
      giphyApiKey: '',
      tenorApiKey: '',
      customApiUrl: '',
    },
    settings: {
      theme: 'system',
      locale: 'zh-CN',
    },
  }
}

function validPreset(item: MemePreset): boolean {
  return !!item && MEME_TEMPLATES.some((tpl) => tpl.id === item.templateId)
    && typeof item.topText === 'string' && typeof item.bottomText === 'string' && typeof item.badge === 'string'
    && Number.isInteger(item.fontSize) && item.fontSize >= 22 && item.fontSize <= 72
    && Number.isInteger(item.strokeWidth) && item.strokeWidth >= 0 && item.strokeWidth <= 10
    && [item.fillColor, item.strokeColor].every((c) => /^#[a-f0-9]{6}$/i.test(c))
    && ['left', 'center', 'right'].includes(item.align) && ['square', 'rounded', 'circle'].includes(item.shape)
}

export function loadStudioState(onReadError?: () => void): FunMemeState {
  const fallback = createDefaultState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<FunMemeState>
    const activeView = VALID_VIEWS.has(parsed.activeView as ViewId)
      ? (parsed.activeView as ViewId)
      : fallback.activeView
    const theme = VALID_THEMES.has(parsed.settings?.theme as ThemeMode)
      ? (parsed.settings!.theme as ThemeMode)
      : fallback.settings.theme
    const locale = VALID_LOCALES.has(parsed.settings?.locale as Locale)
      ? (parsed.settings!.locale as Locale)
      : fallback.settings.locale
    const favorites = Array.isArray(parsed.favorites)
      ? parsed.favorites
          .filter(
            (item): item is SavedMemeItem =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.title === 'string' &&
              typeof item.dataUrl === 'string' &&
              (item.dataUrl.startsWith('data:image/') || item.dataUrl.startsWith('https://')),
          )
      : []
    const presets = Array.isArray(parsed.presets) ? parsed.presets.filter(validPreset) : []
    if (parsed.favorites !== undefined && (!Array.isArray(parsed.favorites) || favorites.length !== parsed.favorites.length)
      || parsed.presets !== undefined && (!Array.isArray(parsed.presets) || presets.length !== parsed.presets.length)) onReadError?.()
    const apiSettings: OnlineApiSettings = {
      giphyApiKey: typeof parsed.apiSettings?.giphyApiKey === 'string' ? parsed.apiSettings.giphyApiKey.slice(0, 128) : '',
      tenorApiKey: typeof parsed.apiSettings?.tenorApiKey === 'string' ? parsed.apiSettings.tenorApiKey.slice(0, 128) : '',
      customApiUrl: typeof parsed.apiSettings?.customApiUrl === 'string' ? parsed.apiSettings.customApiUrl.slice(0, 512) : '',
    }
    return {
      version: 1,
      activeView,
      favorites,
      presets,
      apiSettings,
      settings: { theme, locale },
    }
  } catch {
    onReadError?.()
    return fallback
  }
}

export function sanitizeExportFilename(raw: string, fallback = 'funmeme'): string {
  const noCtrl = Array.from(String(raw || ''))
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)
    .join('')
  const stripped = noCtrl
    .replace(/\.png$/i, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 64)
  const base = stripped || fallback
  return `${base}.png`
}

export function saveStudioState(state: FunMemeState): boolean {
  if (state.favorites.length > MAX_SAVED_MEMES) return false
  const basePayload: FunMemeState = {
    version: 1,
    activeView: state.activeView,
    favorites: state.favorites,
    presets: state.presets,
    apiSettings: {
      giphyApiKey: state.apiSettings.giphyApiKey.trim().slice(0, 128),
      tenorApiKey: state.apiSettings.tenorApiKey.trim().slice(0, 128),
      customApiUrl: state.apiSettings.customApiUrl.trim().slice(0, 512),
    },
    settings: {
      theme: state.settings.theme,
      locale: state.settings.locale,
    },
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(basePayload))
    return true
  } catch {
    return false
  }
}

export function addFavoriteItem(
  list: SavedMemeItem[],
  item: Omit<SavedMemeItem, 'id' | 'createdAt'>,
): SavedMemeItem[] | null {
  const existingIdx = list.findIndex((x) => x.dataUrl === item.dataUrl && x.title === item.title)
  if (existingIdx >= 0) {
    return list
  }
  if (list.length >= MAX_SAVED_MEMES) return null
  const next: SavedMemeItem = {
    ...item,
    id: `meme_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  }
  return [next, ...list]
}

export function removeFavoriteItem(list: SavedMemeItem[], id: string): SavedMemeItem[] {
  return list.filter((item) => item.id !== id)
}
