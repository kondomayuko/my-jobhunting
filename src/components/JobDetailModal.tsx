import { useState } from 'react'
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  MessageSquare,
  Plus,
  Star,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import { computeWeightedFit } from '../lib/evaluation'
import {
  STATUS_META,
  STATUS_ORDER,
  type EvaluationCriterion,
  type JobApplication,
  type JobStatus,
} from '../types'

interface JobDetailModalProps {
  job: JobApplication
  evaluationCriteria: EvaluationCriterion[]
  onClose: () => void
  onSave: (updated: JobApplication) => void
  onDelete: (jobId: string) => void
  onOpenAi: (jobId: string) => void
  onAwardXp: (text: string, xp: number) => void
}

type DetailTab = 'overview' | 'evaluation' | 'actions' | 'interviews' | 'drafts'

export function JobDetailModal({
  job,
  evaluationCriteria,
  onClose,
  onSave,
  onDelete,
  onOpenAi,
  onAwardXp,
}: JobDetailModalProps) {
  const [draft, setDraft] = useState<JobApplication>(job)
  const [tab, setTab] = useState<DetailTab>('overview')
  const [tagInput, setTagInput] = useState('')

  // New action form
  const [newActionText, setNewActionText] = useState('')
  const [newActionDue, setNewActionDue] = useState('')

  // New interview note form
  const [ivStage, setIvStage] = useState('')
  const [ivDate, setIvDate] = useState(new Date().toISOString().slice(0, 10))
  const [ivGood, setIvGood] = useState('')
  const [ivNext, setIvNext] = useState('')
  const [ivMemo, setIvMemo] = useState('')

  const updateAndPersist = (next: JobApplication) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() }
    setDraft(stamped)
    onSave(stamped)
  }

  const handleStatusChange = (status: JobStatus) => {
    const prev = draft.status
    updateAndPersist({ ...draft, status })
    if (prev !== 'applied' && status === 'applied') {
      onAwardXp(`${draft.company} に応募した！`, 25)
    } else if (prev !== 'offer' && status === 'offer') {
      onAwardXp(`${draft.company} からオファーを獲得！`, 50)
    }
  }

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = tagInput.trim()
    if (!clean || draft.tags.includes(clean)) return
    updateAndPersist({ ...draft, tags: [...draft.tags, clean] })
    setTagInput('')
  }

  const handleAddAction = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newActionText.trim()) return
    const item = {
      id: `act-${Date.now()}`,
      text: newActionText.trim(),
      dueDate: newActionDue || undefined,
      done: false,
    }
    updateAndPersist({ ...draft, actions: [...draft.actions, item] })
    setNewActionText('')
    setNewActionDue('')
  }

  const handleToggleAction = (actionId: string) => {
    const target = draft.actions.find((a) => a.id === actionId)
    const nextActions = draft.actions.map((a) =>
      a.id === actionId
        ? { ...a, done: !a.done, completedAt: !a.done ? new Date().toISOString() : undefined }
        : a
    )
    updateAndPersist({ ...draft, actions: nextActions })
    if (target && !target.done) {
      onAwardXp(`「${target.text}」を完了（${draft.company}）`, 10)
    }
  }

  const handleAddInterview = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ivStage.trim() && !ivGood.trim() && !ivMemo.trim()) return
    const note = {
      id: `iv-${Date.now()}`,
      date: ivDate || new Date().toISOString().slice(0, 10),
      stage: ivStage.trim() || '面談・面接',
      goodPoints: ivGood.trim(),
      nextTips: ivNext.trim(),
      memo: ivMemo.trim(),
    }
    updateAndPersist({ ...draft, interviews: [note, ...draft.interviews] })
    onAwardXp(`${draft.company} の${note.stage}を振り返った`, 25)
    setIvStage('')
    setIvGood('')
    setIvNext('')
    setIvMemo('')
  }

  const fit = computeWeightedFit(evaluationCriteria, draft.evaluations)

  const handleSetEvalScore = (critId: string, score: number) => {
    const prevMap = draft.evaluations ?? {}
    const current = prevMap[critId] ?? {}
    const nextScore = current.score === score ? undefined : score
    updateAndPersist({
      ...draft,
      evaluations: {
        ...prevMap,
        [critId]: { ...current, score: nextScore },
      },
    })
  }

  const handleSetEvalNote = (critId: string, note: string) => {
    const prevMap = draft.evaluations ?? {}
    const current = prevMap[critId] ?? {}
    updateAndPersist({
      ...draft,
      evaluations: {
        ...prevMap,
        [critId]: { ...current, note },
      },
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#FAF8F5] border border-[#EAE2D6] shadow-2xl animate-pop">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EAE2D6] bg-white px-6 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={draft.company}
                onChange={(e) => updateAndPersist({ ...draft, company: e.target.value })}
                className="text-lg font-bold text-[#2D2A26] bg-transparent border-b border-transparent hover:border-[#DFD7CB] focus:border-emerald-500 focus:outline-none"
                placeholder="企業名"
              />
              {draft.url && (
                <a
                  href={draft.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                >
                  求人ページ
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <input
              type="text"
              value={draft.role}
              onChange={(e) => updateAndPersist({ ...draft, role: e.target.value })}
              className="mt-1 w-full text-sm text-[#615A52] bg-transparent border-b border-transparent hover:border-[#DFD7CB] focus:border-emerald-500 focus:outline-none"
              placeholder="ポジション・職種"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenAi(draft.id)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              AIで準備
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-[#7A7267] hover:bg-[#EFE9E0] transition cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status & Excitement bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D6] bg-[#FDFBF8] px-6 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_ORDER.map((st) => {
              const meta = STATUS_META[st]
              const active = draft.status === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    active
                      ? `${meta.badgeClass} ring-2 ring-offset-1 ring-[#2D2A26]/20`
                      : 'border-[#E5DDD2] bg-white text-[#7A7267] hover:bg-[#F4EFE8]'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-[#7A7267] mr-1">ワクワク度</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => updateAndPersist({ ...draft, excitement: n })}
                className="p-0.5 cursor-pointer"
                title={`ワクワク度 ${n}`}
              >
                <Star
                  className={`w-4 h-4 ${
                    n <= draft.excitement
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[#D6CEC3]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#EAE2D6] bg-white px-6 pt-2 overflow-x-auto">
          {(
            [
              { id: 'overview', label: '基本情報・メモ' },
              {
                id: 'evaluation',
                label:
                  fit.percent !== null
                    ? `評価・感じたこと (${fit.percent}%)`
                    : '評価・感じたこと',
              },
              { id: 'actions', label: `タスク (${draft.actions.filter((a) => !a.done).length})` },
              { id: 'interviews', label: `面接の振り返り (${draft.interviews.length})` },
              { id: 'drafts', label: `AI下書き (${draft.drafts.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-[#7A7267] hover:text-[#2D2A26]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#615A52] mb-1">
                    次のアクション
                  </label>
                  <input
                    type="text"
                    value={draft.nextAction}
                    onChange={(e) => updateAndPersist({ ...draft, nextAction: e.target.value })}
                    placeholder="例: カジュアル面談を申し込む"
                    className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#615A52] mb-1">
                    予定日・締切
                  </label>
                  <input
                    type="date"
                    value={draft.nextActionDate}
                    onChange={(e) =>
                      updateAndPersist({ ...draft, nextActionDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#615A52] mb-1">
                    勤務形態・場所
                  </label>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => updateAndPersist({ ...draft, location: e.target.value })}
                    placeholder="例: フルリモート / 渋谷"
                    className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#615A52] mb-1">
                    想定年収・条件メモ
                  </label>
                  <input
                    type="text"
                    value={draft.salaryRange}
                    onChange={(e) => updateAndPersist({ ...draft, salaryRange: e.target.value })}
                    placeholder="例: 650万〜850万円"
                    className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#615A52] mb-1">
                  求人URL
                </label>
                <input
                  type="url"
                  value={draft.url}
                  onChange={(e) => updateAndPersist({ ...draft, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#615A52] mb-1">
                  タグ
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {draft.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EFE9E0] px-2.5 py-1 text-xs text-[#4A443D]"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() =>
                          updateAndPersist({
                            ...draft,
                            tags: draft.tags.filter((t) => t !== tag),
                          })
                        }
                        className="hover:text-rose-600 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddTag} className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="例: フルリモート、英語、自社SaaS"
                    className="flex-1 rounded-xl border border-[#DFD7CB] bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl border border-[#DFD7CB] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#F3EDE5] cursor-pointer"
                  >
                    追加
                  </button>
                </form>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#615A52] mb-1">
                  惹かれたポイント・志望メモ（AIプロンプトに自動反映されます）
                </label>
                <textarea
                  rows={3}
                  value={draft.whyInterested}
                  onChange={(e) =>
                    updateAndPersist({ ...draft, whyInterested: e.target.value })
                  }
                  placeholder="どこにワクワクしたか、自分の軸と合うところをメモ"
                  className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm leading-relaxed focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#615A52] mb-1">
                  求人票・募集要項メモ（AIプロンプトに自動反映されます）
                </label>
                <textarea
                  rows={4}
                  value={draft.jobDescription}
                  onChange={(e) =>
                    updateAndPersist({ ...draft, jobDescription: e.target.value })
                  }
                  placeholder="求人ページの業務内容や歓迎要件をコピペしておくとAI作成がぐっと楽になります"
                  className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm leading-relaxed focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </>
          )}

          {tab === 'evaluation' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/80 to-teal-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-950">
                    自分の評価軸に対する重み付きマッチ度
                  </p>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    重要度が高い項目ほど大きく反映されます（{fit.ratedCount}/{fit.totalCount} 項目入力済み）
                  </p>
                </div>
                <div className="text-right">
                  {fit.percent !== null ? (
                    <div className="flex items-baseline gap-1.5 justify-end">
                      <span className="text-2xl font-bold text-emerald-700">
                        {fit.percent}%
                      </span>
                      <span className="text-xs text-emerald-800">
                        ({fit.avgScore} / 5.0)
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-emerald-800">
                      まだ未評価です
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {evaluationCriteria.map((crit) => {
                  const entry = draft.evaluations?.[crit.id]
                  const score = entry?.score
                  return (
                    <div
                      key={crit.id}
                      className="rounded-2xl border border-[#EAE2D6] bg-white p-3.5 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-[#2D2A26]">
                            {crit.label}
                          </span>
                          <span className="rounded-full bg-[#F5F0E8] px-2 py-0.5 text-[10px] font-semibold text-[#615A52]">
                            重要度 {crit.weight}/5
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => handleSetEvalScore(crit.id, n)}
                              className={`w-7 h-7 rounded-lg text-xs font-bold transition cursor-pointer ${
                                score !== undefined && n <= score
                                  ? 'bg-amber-400 text-white'
                                  : 'bg-[#F3EDE5] text-[#8E867B] hover:bg-[#E5DCCF]'
                              }`}
                              title={
                                score === n
                                  ? 'もう一度押すと未評価に戻す'
                                  : `${n}点をつける`
                              }
                            >
                              {n}
                            </button>
                          ))}
                          <span className="ml-1.5 w-9 text-right text-xs font-semibold text-[#615A52]">
                            {score ? `${score}/5` : '—'}
                          </span>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={entry?.note ?? ''}
                        onChange={(e) => handleSetEvalNote(crit.id, e.target.value)}
                        placeholder="感じたこと・確認したいことを一言メモ（任意）"
                        className="w-full rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] px-3 py-1.5 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {tab === 'actions' && (
            <div className="space-y-4">
              <form onSubmit={handleAddAction} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newActionText}
                  onChange={(e) => setNewActionText(e.target.value)}
                  placeholder="新しいタスク（例: ポートフォリオのURLを整理）"
                  className="flex-1 rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="date"
                  value={newActionDue}
                  onChange={(e) => setNewActionDue(e.target.value)}
                  className="rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2D2A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#433F39] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  追加
                </button>
              </form>

              {draft.actions.length === 0 ? (
                <p className="text-center text-sm text-[#8E867B] py-8">
                  タスクはまだありません。小さく分解して追加すると楽に進められます。
                </p>
              ) : (
                <ul className="space-y-2">
                  {draft.actions.map((act) => (
                    <li
                      key={act.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE2D6] bg-white px-4 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleAction(act.id)}
                        className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                      >
                        {act.done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#B4ABA0] shrink-0" />
                        )}
                        <span
                          className={`text-sm ${
                            act.done ? 'line-through text-[#9C948A]' : 'text-[#2D2A26]'
                          }`}
                        >
                          {act.text}
                        </span>
                      </button>
                      <div className="flex items-center gap-2">
                        {act.dueDate && (
                          <span className="text-xs text-[#7A7267]">{act.dueDate}</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateAndPersist({
                              ...draft,
                              actions: draft.actions.filter((a) => a.id !== act.id),
                            })
                          }
                          className="text-[#A8A095] hover:text-rose-600 cursor-pointer"
                          title="削除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'interviews' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddInterview}
                className="rounded-2xl border border-[#EAE2D6] bg-white p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#2D2A26]">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  面談・面接の振り返りを残す（+25 pt）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={ivStage}
                    onChange={(e) => setIvStage(e.target.value)}
                    placeholder="例: カジュアル面談 / 一次面接"
                    className="rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="date"
                    value={ivDate}
                    onChange={(e) => setIvDate(e.target.value)}
                    className="rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={ivGood}
                  onChange={(e) => setIvGood(e.target.value)}
                  placeholder="良かったこと・うまく話せたこと"
                  className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={ivNext}
                  onChange={(e) => setIvNext(e.target.value)}
                  placeholder="次に活かしたいこと・調べておきたいこと"
                  className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={ivMemo}
                  onChange={(e) => setIvMemo(e.target.value)}
                  placeholder="雰囲気や気になったことの自由メモ"
                  className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                >
                  振り返りを保存
                </button>
              </form>

              {draft.interviews.length === 0 ? (
                <p className="text-center text-sm text-[#8E867B] py-4">
                  まだ振り返りメモはありません。
                </p>
              ) : (
                <div className="space-y-3">
                  {draft.interviews.map((iv) => (
                    <div
                      key={iv.id}
                      className="rounded-2xl border border-[#EAE2D6] bg-white p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[#2D2A26]">{iv.stage}</span>
                        <span className="text-xs text-[#7A7267]">{iv.date}</span>
                      </div>
                      {iv.goodPoints && (
                        <div className="text-xs bg-emerald-50/70 rounded-xl p-2.5 text-emerald-950">
                          <span className="font-semibold">良かったこと: </span>
                          {iv.goodPoints}
                        </div>
                      )}
                      {iv.nextTips && (
                        <div className="text-xs bg-amber-50/70 rounded-xl p-2.5 text-amber-950">
                          <span className="font-semibold">次に活かすこと: </span>
                          {iv.nextTips}
                        </div>
                      )}
                      {iv.memo && <p className="text-xs text-[#615A52]">{iv.memo}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'drafts' && (
            <div className="space-y-3">
              {draft.drafts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFD7CB] bg-white p-8 text-center space-y-3">
                  <FileText className="w-8 h-8 text-[#B4ABA0] mx-auto" />
                  <p className="text-sm text-[#615A52]">
                    まだ保存された下書きがありません。AIサポートで志望動機やカバーレターを作成・保存できます。
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenAi(draft.id)
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    AIサポートを開く
                  </button>
                </div>
              ) : (
                draft.drafts.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-[#EAE2D6] bg-white p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-[#2D2A26]">{d.title}</span>
                        <span className="ml-2 text-[11px] text-[#8E867B]">
                          {d.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateAndPersist({
                            ...draft,
                            drafts: draft.drafts.filter((item) => item.id !== d.id),
                          })
                        }
                        className="text-xs text-[#8E867B] hover:text-rose-600 cursor-pointer"
                      >
                        削除
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#3F3A34] bg-[#FAF8F5] rounded-xl p-3 leading-relaxed">
                      {d.content}
                    </pre>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#EAE2D6] bg-white px-6 py-3">
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`「${draft.company}」を削除しますか？`)) {
                onDelete(draft.id)
                onClose()
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#8E867B] hover:text-rose-600 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            この企業を削除
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#2D2A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#433F39] transition cursor-pointer"
          >
            閉じる（自動保存済み）
          </button>
        </div>
      </div>
    </div>
  )
}
