import type { AppData } from '../types'

export interface MilestoneBadge {
  id: string
  title: string
  description: string
  unlocked: boolean
  progressText: string
  accent: string
}

export interface JourneyStats {
  totalXp: number
  level: number
  levelTitle: string
  nextLevelXp: number
  currentLevelXp: number
  progressPercent: number
  badges: MilestoneBadge[]
  cheerMessage: string
}

const LEVEL_TITLES = [
  'はじまりの一歩',
  'じぶん軸の探検家',
  'リズムに乗ってきた',
  '対話の達人',
  'しなやかな挑戦者',
  '未来をえらぶ人',
]

export function computeJourneyStats(data: AppData): JourneyStats {
  const jobCount = data.jobs.length
  const appliedOrBeyond = data.jobs.filter((j) =>
    ['applied', 'interviewing', 'offer', 'closed'].includes(j.status)
  ).length
  const interviewNotesCount = data.jobs.reduce(
    (sum, j) => sum + j.interviews.length,
    0
  )
  const completedActionsCount = data.jobs.reduce(
    (sum, j) => sum + j.actions.filter((a) => a.done).length,
    0
  )
  const savedDraftsCount = data.jobs.reduce((sum, j) => sum + j.drafts.length, 0)
  const profileFilled =
    (data.profile.summary.trim().length > 20 || (data.profile.cvText?.trim().length ?? 0) > 50) &&
    data.profile.values.trim().length > 10

  const logXp = data.cheerLogs.reduce((sum, log) => sum + log.xp, 0)
  const baseXp =
    jobCount * 10 +
    appliedOrBeyond * 20 +
    interviewNotesCount * 25 +
    completedActionsCount * 10 +
    savedDraftsCount * 15 +
    (profileFilled ? 30 : 0) +
    logXp

  const xpPerLevel = 100
  const level = Math.floor(baseXp / xpPerLevel) + 1
  const currentLevelXp = baseXp % xpPerLevel
  const levelTitle =
    LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)]

  const badges: MilestoneBadge[] = [
    {
      id: 'first-spark',
      title: '気になる発見',
      description: '気になる企業を1社以上登録した',
      unlocked: jobCount >= 1,
      progressText: `${Math.min(jobCount, 1)}/1`,
      accent: 'bg-amber-100 text-amber-800 border-amber-200',
    },
    {
      id: 'my-axis',
      title: 'じぶんの軸づくり',
      description: 'マイプロフィールに経歴と大事にしたい軸を書いた',
      unlocked: profileFilled,
      progressText: profileFilled ? '達成' : '未達成',
      accent: 'bg-teal-100 text-teal-800 border-teal-200',
    },
    {
      id: 'first-apply',
      title: '一歩踏み出した',
      description: '企業に1社以上応募した',
      unlocked: appliedOrBeyond >= 1,
      progressText: `${Math.min(appliedOrBeyond, 1)}/1`,
      accent: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    },
    {
      id: 'reflection',
      title: '振り返り上手',
      description: '面接・面談の振り返りメモを記録した',
      unlocked: interviewNotesCount >= 1,
      progressText: `${Math.min(interviewNotesCount, 1)}/1`,
      accent: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    },
    {
      id: 'ai-partner',
      title: 'AIを味方に',
      description: 'AIアシスタントで下書きを保存した',
      unlocked: savedDraftsCount >= 1,
      progressText: `${Math.min(savedDraftsCount, 1)}/1`,
      accent: 'bg-violet-100 text-violet-800 border-violet-200',
    },
    {
      id: 'steady-runner',
      title: 'コツコツ前進',
      description: 'タスクを5件以上完了した',
      unlocked: completedActionsCount >= 5,
      progressText: `${Math.min(completedActionsCount, 5)}/5`,
      accent: 'bg-rose-100 text-rose-800 border-rose-200',
    },
  ]

  let cheerMessage = 'まずは気になる企業を1社メモするところから。自分のペースで大丈夫です。'
  if (data.jobs.some((j) => j.status === 'offer')) {
    cheerMessage = 'オファー到達おめでとうございます！納得いく選択ができるよう整理していきましょう。'
  } else if (data.jobs.some((j) => j.status === 'interviewing')) {
    cheerMessage = '面接に進んでいる企業があります！結果だけでなく、対話から得た発見も財産になります。'
  } else if (appliedOrBeyond > 0) {
    cheerMessage = 'しっかり応募まで進めています。小さなタスクを1つ終えるだけでも十分前進です。'
  } else if (jobCount > 0) {
    cheerMessage = '気になる候補が集まってきました。ワクワク度が高いところからAIで下書きしてみましょう。'
  }

  return {
    totalXp: baseXp,
    level,
    levelTitle,
    nextLevelXp: xpPerLevel,
    currentLevelXp,
    progressPercent: Math.min(100, Math.round((currentLevelXp / xpPerLevel) * 100)),
    badges,
    cheerMessage,
  }
}
