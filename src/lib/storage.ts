import { createEmptyData, createSampleData } from '../data/sampleData'
import {
  DEFAULT_EVALUATION_CRITERIA,
  type AiProvider,
  type AiSettings,
  type AppData,
} from '../types'

const DATA_STORAGE_KEY = 'shukatsu-compass:data:v1'
const AI_SETTINGS_KEY = 'shukatsu-compass:ai-settings:v1'

export const DEFAULT_MODELS: Record<AiProvider, { id: string; label: string }[]> = {
  anthropic: [
    { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4（おすすめ）' },
    { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku（高速・低コスト）' },
  ],
  openai: [
    { id: 'gpt-4o-mini', label: 'GPT-4o mini（高速・低コスト）' },
    { id: 'gpt-4o', label: 'GPT-4o（高精度）' },
  ],
  gemini: [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash（高速・無料枠あり）' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro（高精度）' },
  ],
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY)
    if (!raw) {
      const sample = createSampleData()
      saveAppData(sample)
      return sample
    }
    const parsed = JSON.parse(raw) as Partial<AppData>
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.jobs)) {
      return createSampleData()
    }
    const empty = createEmptyData()
    return {
      version: 1,
      isSampleData: Boolean(parsed.isSampleData),
      jobs: parsed.jobs,
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      profile: {
        ...empty.profile,
        ...(parsed.profile ?? {}),
        skills: Array.isArray(parsed.profile?.skills) ? parsed.profile.skills : [],
        evaluationCriteria:
          Array.isArray(parsed.profile?.evaluationCriteria) &&
          parsed.profile.evaluationCriteria.length > 0
            ? parsed.profile.evaluationCriteria
            : DEFAULT_EVALUATION_CRITERIA.map((c) => ({ ...c })),
      },
      cheerLogs: Array.isArray(parsed.cheerLogs) ? parsed.cheerLogs : [],
    }
  } catch {
    return createSampleData()
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore quota errors silently
  }
}

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY)
    if (!raw) {
      return {
        provider: 'anthropic',
        apiKey: '',
        model: DEFAULT_MODELS.anthropic[0].id,
      }
    }
    const parsed = JSON.parse(raw) as Partial<AiSettings>
    const provider: AiProvider =
      parsed.provider === 'openai' || parsed.provider === 'gemini'
        ? parsed.provider
        : 'anthropic'
    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model:
        typeof parsed.model === 'string' && parsed.model
          ? parsed.model
          : DEFAULT_MODELS[provider][0].id,
    }
  } catch {
    return {
      provider: 'anthropic',
      apiKey: '',
      model: DEFAULT_MODELS.anthropic[0].id,
    }
  }
}

export function saveAiSettings(settings: AiSettings): void {
  try {
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Ignore quota errors
  }
}

export function clearAiKey(): AiSettings {
  const current = loadAiSettings()
  const next = { ...current, apiKey: '' }
  saveAiSettings(next)
  return next
}

export function exportAppDataJson(data: AppData): string {
  // Never includes AI API keys (stored separately)
  return JSON.stringify(data, null, 2)
}

export function parseImportedData(jsonText: string): AppData | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<AppData>
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.jobs)) {
      return null
    }
    const empty = createEmptyData()
    return {
      version: 1,
      isSampleData: false,
      jobs: parsed.jobs,
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      profile: {
        ...empty.profile,
        ...(parsed.profile ?? {}),
        skills: Array.isArray(parsed.profile?.skills) ? parsed.profile.skills : [],
        evaluationCriteria:
          Array.isArray(parsed.profile?.evaluationCriteria) &&
          parsed.profile.evaluationCriteria.length > 0
            ? parsed.profile.evaluationCriteria
            : DEFAULT_EVALUATION_CRITERIA.map((c) => ({ ...c })),
      },
      cheerLogs: Array.isArray(parsed.cheerLogs) ? parsed.cheerLogs : [],
    }
  } catch {
    return null
  }
}
