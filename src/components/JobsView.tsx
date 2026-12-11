import { useState } from 'react'
import {
  Calendar,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Wand2,
} from 'lucide-react'
import { computeWeightedFit } from '../lib/evaluation'
import {
  STATUS_META,
  STATUS_ORDER,
  type EvaluationCriterion,
  type JobApplication,
  type JobStatus,
} from '../types'

interface JobsViewProps {
  jobs: JobApplication[]
  evaluationCriteria: EvaluationCriterion[]
  onSelectJob: (job: JobApplication) => void
  onChangeStatus: (jobId: string, status: JobStatus) => void
  onOpenAddJob: () => void
  onOpenBulkImport: () => void
  onOpenAiForJob: (jobId: string) => void
}

export function JobsView({
  jobs,
  evaluationCriteria,
  onSelectJob,
  onChangeStatus,
  onOpenAddJob,
  onOpenBulkImport,
  onOpenAiForJob,
}: JobsViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list' | 'compare'>('board')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all')

  const filtered = jobs.filter((j) => {
    if (statusFilter !== 'all' && j.status !== statusFilter) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return (
      j.company.toLowerCase().includes(q) ||
      j.role.toLowerCase().includes(q) ||
      j.tags.some((t) => t.toLowerCase().includes(q))
    )
  })

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9C948A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="企業名・職種・タグで検索"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl border border-[#DFD7CB] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-[#2D2A26] text-white'
                  : 'text-[#615A52] hover:bg-[#F5F0E8]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              ボード
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#2D2A26] text-white'
                  : 'text-[#615A52] hover:bg-[#F5F0E8]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              リスト
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'compare'
                  ? 'bg-[#2D2A26] text-white'
                  : 'text-[#615A52] hover:bg-[#F5F0E8]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              軸で比較
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenBulkImport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            AIで調べたリストを一括取り込み
          </button>

          <button
            type="button"
            onClick={onOpenAddJob}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            企業を追加
          </button>
        </div>
      </div>

      {viewMode === 'list' && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#2D2A26] text-white border-[#2D2A26]'
                : 'bg-white text-[#615A52] border-[#DFD7CB]'
            }`}
          >
            すべて ({jobs.length})
          </button>
          {STATUS_ORDER.map((st) => {
            const count = jobs.filter((j) => j.status === st).length
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                  statusFilter === st
                    ? STATUS_META[st].badgeClass
                    : 'bg-white text-[#615A52] border-[#DFD7CB]'
                }`}
              >
                {STATUS_META[st].shortLabel} ({count})
              </button>
            )
          })}
        </div>
      )}

      {/* Board View */}
      {viewMode === 'board' ? (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1">
          {STATUS_ORDER.map((status) => {
            const meta = STATUS_META[status]
            const colJobs = filtered.filter((j) => j.status === status)
            return (
              <div
                key={status}
                className={`w-72 shrink-0 rounded-3xl border border-[#EAE2D6] ${meta.columnBg} p-3.5 flex flex-col gap-3`}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                    <h3 className="text-xs font-bold text-[#2D2A26]">{meta.label}</h3>
                  </div>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#615A52]">
                    {colJobs.length}
                  </span>
                </div>

                {colJobs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DFD7CB] bg-white/40 py-8 text-center text-xs text-[#9C948A]">
                    なし
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colJobs.map((job) => (
                      <div
                        key={job.id}
                        className="rounded-2xl border border-[#EAE2D6] bg-white p-3.5 shadow-2xs hover:border-[#CFC4B5] hover:shadow-sm transition"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectJob(job)}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-bold text-sm text-[#2D2A26] leading-snug">
                              {job.company}
                            </h4>
                            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600 shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {job.excitement}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#615A52] line-clamp-2">
                            {job.role}
                          </p>
                          {(() => {
                            const fit = computeWeightedFit(evaluationCriteria, job.evaluations)
                            if (fit.percent === null) return null
                            return (
                              <div className="mt-1.5">
                                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  評価軸マッチ {fit.percent}% ({fit.ratedCount}/{fit.totalCount})
                                </span>
                              </div>
                            )
                          })()}
                          {job.tags.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {job.tags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full bg-[#F5F0E8] px-2 py-0.5 text-[10px] text-[#615A52]"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                          {job.nextAction && (
                            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#615A52] bg-[#FAF8F5] rounded-xl px-2.5 py-1.5">
                              <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span className="truncate">{job.nextAction}</span>
                            </div>
                          )}
                        </button>

                        <div className="mt-2.5 pt-2 border-t border-[#F2ECE3] flex items-center justify-between gap-2">
                          <select
                            value={job.status}
                            onChange={(e) =>
                              onChangeStatus(job.id, e.target.value as JobStatus)
                            }
                            className="rounded-lg border border-[#E5DDD2] bg-[#FAF8F5] px-2 py-1 text-[11px] text-[#4A443D] focus:outline-none"
                            aria-label="ステータス変更"
                          >
                            {STATUS_ORDER.map((st) => (
                              <option key={st} value={st}>
                                {STATUS_META[st].label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onOpenAiForJob(job.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                          >
                            <Wand2 className="w-3 h-3" />
                            AI
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : viewMode === 'compare' ? (
        /* Compare Matrix View */
        <div className="rounded-3xl border border-[#EAE2D6] bg-white p-5 shadow-sm overflow-x-auto">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-[#7A7267] py-8">
              比較する企業がありません。
            </p>
          ) : (
            <table className="w-full border-collapse text-xs min-w-[600px]">
              <thead>
                <tr className="border-b border-[#EAE2D6]">
                  <th className="py-2.5 pr-4 text-left font-bold text-[#615A52] w-56">
                    評価軸（重要度）
                  </th>
                  {filtered.map((job) => {
                    const fit = computeWeightedFit(evaluationCriteria, job.evaluations)
                    return (
                      <th key={job.id} className="px-3 py-2.5 text-center align-top min-w-[130px]">
                        <button
                          type="button"
                          onClick={() => onSelectJob(job)}
                          className="font-bold text-[#2D2A26] hover:text-emerald-700 hover:underline cursor-pointer"
                        >
                          {job.company}
                        </button>
                        <div className="mt-1">
                          {fit.percent !== null ? (
                            <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              総合 {fit.percent}%
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#9C948A]">クリックして評価</span>
                          )}
                        </div>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {evaluationCriteria.map((crit) => (
                  <tr key={crit.id} className="border-b border-[#F2ECE3] hover:bg-[#FAF8F5]">
                    <td className="py-2.5 pr-4 font-medium text-[#2D2A26]">
                      {crit.label}
                      <span className="ml-1.5 text-[10px] text-[#8E867B]">
                        ({crit.weight}/5)
                      </span>
                    </td>
                    {filtered.map((job) => {
                      const entry = job.evaluations?.[crit.id]
                      const score = entry?.score
                      return (
                        <td
                          key={job.id}
                          className="px-3 py-2.5 text-center"
                          title={entry?.note || ''}
                        >
                          {score ? (
                            <span
                              className={`inline-flex items-center justify-center rounded-lg px-2 py-0.5 font-bold ${
                                score >= 4
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : score === 3
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-rose-100 text-rose-900'
                              }`}
                            >
                              {score} / 5
                            </span>
                          ) : (
                            <span className="text-[#C4BAB0]">—</span>
                          )}
                          {entry?.note && (
                            <p className="mt-1 text-[10px] text-[#7A7267] line-clamp-1 max-w-[150px] mx-auto">
                              {entry.note}
                            </p>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        /* List View */
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#DFD7CB] bg-white p-10 text-center text-sm text-[#7A7267]">
              該当する企業がありません。右上の「企業を追加」から登録できます。
            </div>
          ) : (
            filtered.map((job) => {
              const meta = STATUS_META[job.status]
              return (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#EAE2D6] bg-white p-4 hover:border-[#CFC4B5] transition"
                >
                  <button
                    type="button"
                    onClick={() => onSelectJob(job)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#2D2A26]">{job.company}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {job.excitement}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#615A52]">
                      {job.role} {job.location ? `・ ${job.location}` : ''}
                    </p>
                    {job.nextAction && (
                      <p className="mt-1 text-xs text-emerald-800">
                        次: {job.nextAction} {job.nextActionDate ? `(${job.nextActionDate})` : ''}
                      </p>
                    )}
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAiForJob(job.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      AIで準備
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
