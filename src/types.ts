export type JobStatus =
  | 'wishlist'
  | 'preparing'
  | 'applied'
  | 'interviewing'
  | 'offer'
  | 'closed'

export type AiProvider = 'anthropic' | 'openai' | 'gemini'

export type AiTemplateId =
  | 'motivation'
  | 'cover_letter'
  | 'interview_qa'
  | 'reverse_questions'
  | 'fit_analysis'

export type DraftLanguage = 'ja' | 'en'

export type LeadDecision = 'pending' | 'shortlisted' | 'skipped'

export interface JobLead {
  id: string
  company: string
  role: string
  location: string
  salaryRange: string
  url: string
  source: string
  tags: string[]
  description: string
  matchScore: number
  matchReasons: string[]
  decision: LeadDecision
  convertedJobId?: string
  discoveredAt: string
}

export interface ActionItem {
  id: string
  text: string
  dueDate?: string
  done: boolean
  completedAt?: string
}

export interface InterviewNote {
  id: string
  date: string
  stage: string
  goodPoints: string
  nextTips: string
  memo: string
}

export interface SavedDraft {
  id: string
  title: string
  type: AiTemplateId
  language: DraftLanguage
  content: string
  createdAt: string
}

export interface EvaluationCriterion {
  id: string
  label: string
  weight: number // 1-5
}

export interface JobEvaluationEntry {
  score?: number // 1-5
  note?: string
}

export const DEFAULT_EVALUATION_CRITERIA: EvaluationCriterion[] = [
  { id: 'crit-fun', label: '仕事内容の面白さ', weight: 5 },
  { id: 'crit-people', label: '一緒に働きたいと思える人', weight: 5 },
  { id: 'crit-culture', label: '企業文化・価値観', weight: 5 },
  { id: 'crit-family', label: '家庭との両立', weight: 5 },
  { id: 'crit-salary', label: '給与・待遇', weight: 4 },
  { id: 'crit-remote', label: 'リモート勤務の柔軟性', weight: 5 },
  { id: 'crit-exp', label: '自分の経験との適合性', weight: 3 },
  { id: 'crit-growth', label: '将来の成長・学習機会', weight: 5 },
  { id: 'crit-sideproj', label: '個人プロジェクトを続けられる余裕', weight: 4 },
]

export interface JobApplication {
  id: string
  company: string
  role: string
  status: JobStatus
  excitement: number // 1-5
  url: string
  location: string
  salaryRange: string
  tags: string[]
  jobDescription: string
  whyInterested: string
  nextAction: string
  nextActionDate: string // YYYY-MM-DD or ''
  actions: ActionItem[]
  interviews: InterviewNote[]
  drafts: SavedDraft[]
  evaluations?: Record<string, JobEvaluationEntry>
  createdAt: string
  updatedAt: string
}

export interface UserProfile {
  name: string
  headline: string
  summary: string
  values: string
  skills: string[]
  highlights: string
  evaluationCriteria: EvaluationCriterion[]
  cvFileName?: string
  cvUploadedAt?: string
  cvText?: string
}

export interface AiSettings {
  provider: AiProvider
  apiKey: string
  model: string
}

export interface CheerLog {
  id: string
  date: string
  text: string
  xp: number
}

export interface AppData {
  version: 1
  isSampleData: boolean
  jobs: JobApplication[]
  leads: JobLead[]
  profile: UserProfile
  cheerLogs: CheerLog[]
}

export const STATUS_META: Record<
  JobStatus,
  {
    label: string
    shortLabel: string
    badgeClass: string
    dotClass: string
    columnBg: string
  }
> = {
  wishlist: {
    label: '気になる',
    shortLabel: '気になる',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-400',
    columnBg: 'bg-amber-50/40',
  },
  preparing: {
    label: '応募準備',
    shortLabel: '準備中',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-400',
    columnBg: 'bg-sky-50/40',
  },
  applied: {
    label: '応募済み',
    shortLabel: '応募済',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-400',
    columnBg: 'bg-indigo-50/40',
  },
  interviewing: {
    label: '面接中',
    shortLabel: '面接中',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
    columnBg: 'bg-emerald-50/40',
  },
  offer: {
    label: '内定・オファー',
    shortLabel: '内定',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
    columnBg: 'bg-rose-50/40',
  },
  closed: {
    label: 'お見送り・辞退',
    shortLabel: '終了',
    badgeClass: 'bg-stone-100 text-stone-600 border-stone-200',
    dotClass: 'bg-stone-400',
    columnBg: 'bg-stone-100/50',
  },
}

export const STATUS_ORDER: JobStatus[] = [
  'wishlist',
  'preparing',
  'applied',
  'interviewing',
  'offer',
  'closed',
]
