import { useState } from 'react'
import {
  Award,
  Calendar,
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Wand2,
} from 'lucide-react'
import { computeJourneyStats } from '../lib/milestones'
import { STATUS_META, type AppData, type JobApplication } from '../types'

interface HomeViewProps {
  data: AppData
  onSelectJob: (job: JobApplication) => void
  onCompleteAction: (jobId: string, actionId: string) => void
  onOpenAiForJob: (jobId: string) => void
  onAddQuickCheer: (text: string) => void
  onDeleteCheer: (cheerId: string) => void
  onStartFresh: () => void
  onOpenAddJob: () => void
}

const cheerInputTextClass = 'whitespace-pre-wrap wrap-anywhere border px-3 py-2 text-xs'

function formatDueBadge(dateStr?: string): { text: string; className: string } | null {
  if (!dateStr) return null
  const today = new Date().toISOString().slice(0, 10)
  if (dateStr < today) {
    return { text: `期限超過 (${dateStr.slice(5)})`, className: 'bg-rose-50 text-rose-700 border-rose-200' }
  }
  if (dateStr === today) {
    return { text: '今日', className: 'bg-amber-50 text-amber-800 border-amber-200' }
  }
  return { text: dateStr.slice(5).replace('-', '/'), className: 'bg-stone-100 text-stone-600 border-stone-200' }
}

export function HomeView({
  data,
  onSelectJob,
  onCompleteAction,
  onOpenAiForJob,
  onAddQuickCheer,
  onDeleteCheer,
  onStartFresh,
  onOpenAddJob,
}: HomeViewProps) {
  const [cheerInput, setCheerInput] = useState('')
  const journey = computeJourneyStats(data)

  const activeJobs = data.jobs.filter((j) => j.status !== 'closed')
  const counts = {
    total: activeJobs.length,
    preparing: data.jobs.filter((j) => j.status === 'preparing' || j.status === 'wishlist').length,
    interviewing: data.jobs.filter((j) => j.status === 'interviewing').length,
    offer: data.jobs.filter((j) => j.status === 'offer').length,
  }

  // Gather open action items across active jobs
  const upcomingTasks = activeJobs
    .flatMap((job) =>
      job.actions
        .filter((a) => !a.done)
        .map((action) => ({
          job,
          action,
        }))
    )
    .sort((a, b) => (a.action.dueDate || '9999-99-99').localeCompare(b.action.dueDate || '9999-99-99'))

  // Also show jobs with nextAction text even if checklist is empty
  const nextActionJobs = activeJobs
    .filter((j) => j.nextAction.trim().length > 0)
    .sort((a, b) => (a.nextActionDate || '9999-99-99').localeCompare(b.nextActionDate || '9999-99-99'))
    .slice(0, 5)

  const handleCheerSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cheerInput.trim()) return
    onAddQuickCheer(cheerInput.trim())
    setCheerInput('')
  }

  return (
    <div className="space-y-6">
      {data.isSampleData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              今は<strong>サンプルデータ</strong>を表示しています。触って試したら、いつでも自分のデータに切り替えられます。
            </span>
          </div>
          <button
            type="button"
            onClick={onStartFresh}
            className="shrink-0 rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 border border-amber-300 hover:bg-amber-100 transition cursor-pointer"
          >
            サンプルを消して自分のデータで始める
          </button>
        </div>
      )}

      {/* Hero: Journey & Encouragement */}
      <section className="rounded-3xl bg-gradient-to-br from-[#FFFDF9] via-[#FDF6EC] to-[#F3F8F4] border border-[#EAE2D6] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#2D2A26] tracking-tight leading-snug">
              {data.profile.name ? `${data.profile.name}さんのMy就活` : '今日も自分のペースで一歩ずつ'}
            </h2>
            <p className="text-sm sm:text-[15px] text-[#615A52] leading-relaxed">{journey.cheerMessage}</p>
          </div>

          <div className="w-full lg:w-80 shrink-0 rounded-2xl bg-white/85 border border-[#EAE2D6] px-4 py-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <TrendingUp className="w-3.5 h-3.5" />
                Lv.{journey.level} {journey.levelTitle}
              </div>
              <span className="text-xs font-bold text-emerald-700">{journey.totalXp} pt</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EFE9E0] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${Math.max(8, journey.progressPercent)}%` }}
              />
            </div>
            <p className="text-[11px] text-[#857D73] leading-snug">
              これまでの行動ポイント・次のレベルまであと {journey.nextLevelXp - journey.currentLevelXp} pt
            </p>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] p-4">
            <p className="text-xs text-[#7A7267]">検討・選考中</p>
            <p className="mt-1 text-2xl font-bold text-[#2D2A26]">{counts.total}</p>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] p-4">
            <p className="text-xs text-[#7A7267]">気になる・準備中</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{counts.preparing}</p>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] p-4">
            <p className="text-xs text-[#7A7267]">面接中</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{counts.interviewing}</p>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] p-4">
            <p className="text-xs text-[#7A7267]">内定・オファー</p>
            <p className="mt-1 text-2xl font-bold text-rose-600">{counts.offer}</p>
          </div>
        </div>
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Focus tasks & Next actions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Checklist */}
          <section className="rounded-3xl bg-white border border-[#EAE2D6] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#2D2A26]">今やること・次のアクション</h3>
                <p className="text-xs text-[#7A7267]">チェックを入れると行動ポイントが貯まります</p>
              </div>
              <button
                type="button"
                onClick={onOpenAddJob}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D2A26] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#433F39] transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                企業を追加
              </button>
            </div>

            {upcomingTasks.length > 0 ? (
              <ul className="space-y-2.5">
                {upcomingTasks.slice(0, 6).map(({ job, action }) => {
                  const due = formatDueBadge(action.dueDate)
                  return (
                    <li
                      key={action.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[#EFE9E0] bg-[#FCFBF9] px-4 py-3 hover:border-[#D9CFC2] transition"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onCompleteAction(job.id, action.id)}
                          className="mt-0.5 text-[#9C948A] hover:text-emerald-600 transition cursor-pointer shrink-0"
                          title="完了にする"
                        >
                          <Circle className="w-5 h-5" />
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#2D2A26]">{action.text}</p>
                          <button
                            type="button"
                            onClick={() => onSelectJob(job)}
                            className="mt-0.5 text-xs text-[#7A7267] hover:text-emerald-700 hover:underline text-left cursor-pointer"
                          >
                            {job.company} ・ {job.role}
                          </button>
                        </div>
                      </div>
                      {due && (
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${due.className}`}
                        >
                          {due.text}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DFD7CB] bg-[#FAF8F5] p-6 text-center text-sm text-[#7A7267]">
                未完了のチェックリストはありません。企業カードから細かいタスクを追加できます。
              </div>
            )}

            {/* Upcoming Next Actions per Company */}
            {nextActionJobs.length > 0 && (
              <div className="mt-5 pt-5 border-t border-[#EFE9E0]">
                <h4 className="text-xs font-semibold text-[#7A7267] mb-3 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  企業ごとのネクストステップ
                </h4>
                <div className="space-y-2">
                  {nextActionJobs.map((job) => {
                    const meta = STATUS_META[job.status]
                    const due = formatDueBadge(job.nextActionDate)
                    return (
                      <div
                        key={job.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-[#EFE9E0] px-4 py-3 hover:bg-[#FAF8F5] transition"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectJob(job)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-[#2D2A26]">
                              {job.company}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                            >
                              {meta.shortLabel}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs">
                              <Star className="w-3 h-3 fill-amber-400" />
                              {job.excitement}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#615A52] truncate">{job.nextAction}</p>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          {due && (
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${due.className}`}
                            >
                              {due.text}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenAiForJob(job.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
                            title="この企業でAIサポートを使う"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            AIで準備
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Milestones & Badges */}
          <section className="rounded-3xl bg-white border border-[#EAE2D6] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-base font-bold text-[#2D2A26]">ちいさな達成バッジ</h3>
                  <p className="text-xs text-[#7A7267]">
                    {journey.badges.filter((b) => b.unlocked).length} / {journey.badges.length} 達成
                  </p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {journey.badges.map((badge) => (
                <div
                  key={badge.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    badge.unlocked
                      ? `${badge.accent} shadow-xs`
                      : 'bg-[#FAF8F5] border-[#EAE2D6] text-[#8E867B] opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{badge.title}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/70">
                      {badge.unlocked ? '達成' : badge.progressText}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed opacity-90">{badge.description}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right col: Small Wins Cheer Log */}
        <div className="space-y-6">
          <section className="rounded-3xl bg-white border border-[#EAE2D6] p-5 shadow-sm">
            <h3 className="text-base font-bold text-[#2D2A26] mb-1">今日のできたことログ</h3>
            <p className="text-xs text-[#7A7267] mb-4">
              「求人票を1件読んだ」「少し休んだ」でもOK。自分を労う一言を残せます。
            </p>
            <form onSubmit={handleCheerSubmit} className="flex items-start gap-2 mb-4">
              <div className="relative min-w-0 flex-1">
                <div aria-hidden="true" className={`invisible ${cheerInputTextClass}`}>
                  {cheerInput}{'\u200b'}
                </div>
                <textarea
                  rows={1}
                  aria-label="今日のできたことログ"
                  value={cheerInput}
                  onChange={(e) => setCheerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
                    e.preventDefault()
                    e.currentTarget.form?.requestSubmit()
                  }}
                  placeholder="例: 気になる企業の記事を1本読んだ"
                  className={`absolute inset-0 size-full resize-none rounded-xl border-[#DFD7CB] bg-[#FAF8F5] focus:border-emerald-500 focus:bg-white focus:outline-none ${cheerInputTextClass}`}
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer shrink-0"
              >
                記録
              </button>
            </form>

            {data.cheerLogs.length > 0 ? (
              <ul className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {data.cheerLogs.map((log) => (
                  <li
                    key={log.id}
                    className="group flex items-start gap-2.5 rounded-2xl bg-[#FAF8F5] border border-[#EFE9E0] px-3.5 py-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-wrap wrap-anywhere text-xs text-[#2D2A26] leading-relaxed">{log.text}</p>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#8E867B]">
                        <span>{log.date}</span>
                        <span className="font-semibold text-emerald-700">+{log.xp} pt</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCheer(log.id)}
                      className="shrink-0 rounded-lg p-1 text-[#A8A095] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 transition cursor-pointer"
                      aria-label="このログを削除"
                      title="このログを削除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#8E867B] text-center py-6">
                まだ記録がありません。小さな一歩をメモしてみましょう。
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
