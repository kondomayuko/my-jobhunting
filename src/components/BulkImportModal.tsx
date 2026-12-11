import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  Sparkles,
  X,
} from 'lucide-react'
import {
  BULK_IMPORT_PROMPT_HELPER,
  SAMPLE_PASTE_TEXT,
  parseBulkJobText,
  reviewCandidatesWithDedupe,
  type ReviewedJobCandidate,
} from '../lib/bulkImport'
import type { JobApplication, JobLead, JobStatus } from '../types'

interface BulkImportModalProps {
  existingJobs: JobApplication[]
  existingLeads: JobLead[]
  defaultTarget: 'jobs' | 'leads'
  onImportToJobs: (items: ReviewedJobCandidate[], status: JobStatus) => void
  onImportToLeads: (items: ReviewedJobCandidate[]) => void
  onClose: () => void
}

export function BulkImportModal({
  existingJobs,
  existingLeads,
  defaultTarget,
  onImportToJobs,
  onImportToLeads,
  onClose,
}: BulkImportModalProps) {
  const [rawText, setRawText] = useState('')
  const [target, setTarget] = useState<'jobs' | 'leads'>(defaultTarget)
  const [jobStatus, setJobStatus] = useState<JobStatus>('wishlist')
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const reviewed = useMemo(() => {
    const parsed = parseBulkJobText(rawText)
    return reviewCandidatesWithDedupe(parsed, existingJobs, existingLeads).map((item) => ({
      ...item,
      selected: overrides[item.tempId] ?? item.selected,
    }))
  }, [rawText, existingJobs, existingLeads, overrides])

  const selectedItems = reviewed.filter((r) => r.selected)
  const duplicateCount = reviewed.filter((r) => Boolean(r.duplicateKind)).length
  const expiredCount = reviewed.filter((r) => !r.duplicateKind && r.isExpired).length

  const handleToggle = (tempId: string, current: boolean) => {
    setOverrides((prev) => ({ ...prev, [tempId]: !current }))
  }

  const handleCopyHelperPrompt = async () => {
    await navigator.clipboard.writeText(BULK_IMPORT_PROMPT_HELPER)
    setCopiedPrompt(true)
    setTimeout(() => setCopiedPrompt(false), 2000)
  }

  const handleConfirmImport = () => {
    if (selectedItems.length === 0) return
    if (target === 'jobs') {
      onImportToJobs(selectedItems, jobStatus)
    } else {
      onImportToLeads(selectedItems)
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#FAF8F5] border border-[#EAE2D6] shadow-2xl animate-pop">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EAE2D6] bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#2D2A26]">
                AIで調べたリストを一括取り込み
              </h2>
              <p className="text-xs text-[#7A7267]">
                使ったAIを問わず、カード画面のコピー・Markdown表・箇条書き・JSON・CSV/TSVをそのまま貼り付けできます。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#7A7267] hover:bg-[#EFE9E0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Input box */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#2D2A26]">
                1. AIで調べた求人リストを貼り付け
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_PASTE_TEXT)
                    setOverrides({})
                  }}
                  className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  サンプルを貼って試す
                </button>
                <button
                  type="button"
                  onClick={handleCopyHelperPrompt}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#DFD7CB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4A443D] hover:bg-[#F5F0E8] cursor-pointer"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      コピー済み
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-3 h-3" />
                      AIにリストの整形を頼むプロンプトをコピー
                    </>
                  )}
                </button>
              </div>
            </div>

            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value)
                setOverrides({})
              }}
              placeholder={`求人リストの例（Markdown表）:\n| 企業名 | 職種 | URL | メモ |\n| 株式会社〇〇 | プロダクト企画 | https://... | フルリモート |\n\nまたは箇条書き:\n- 株式会社〇〇 / プロダクト企画 https://...`}
              className="w-full rounded-2xl border border-[#DFD7CB] bg-white p-3.5 text-xs font-mono leading-relaxed focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Destination Options */}
          <div className="rounded-2xl border border-[#EAE2D6] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#2D2A26]">2. 追加先:</span>
              <div className="inline-flex rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] p-1">
                <button
                  type="button"
                  onClick={() => setTarget('jobs')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    target === 'jobs' ? 'bg-[#2D2A26] text-white' : 'text-[#615A52]'
                  }`}
                >
                  応募管理に直接追加
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('leads')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    target === 'leads' ? 'bg-emerald-600 text-white' : 'text-[#615A52]'
                  }`}
                >
                  選別ボックスに追加
                </button>
              </div>
            </div>

            {target === 'jobs' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#615A52]">初期ステータス:</span>
                <select
                  value={jobStatus}
                  onChange={(e) => setJobStatus(e.target.value as JobStatus)}
                  className="rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-2.5 py-1 text-xs font-semibold focus:outline-none"
                >
                  <option value="wishlist">気になる</option>
                  <option value="preparing">応募準備</option>
                </select>
              </div>
            )}
          </div>

          {/* Live Preview & Duplicate Check */}
          {reviewed.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-bold text-[#2D2A26]">
                    3. 取り込みプレビュー（全 {reviewed.length} 件検出）
                  </span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-800">
                    追加対象 {selectedItems.length} 件
                  </span>
                  {duplicateCount > 0 && (
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-semibold text-amber-800">
                      重複自動除外 {duplicateCount} 件
                    </span>
                  )}
                  {expiredCount > 0 && (
                    <span className="rounded-full bg-stone-100 border border-stone-300 px-2.5 py-0.5 font-semibold text-stone-700">
                      締切過ぎ {expiredCount} 件（初期OFF）
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {reviewed.map((item) => {
                  const isDup = Boolean(item.duplicateKind)
                  return (
                    <label
                      key={item.tempId}
                      className={`flex items-start gap-3 rounded-2xl border p-3 transition cursor-pointer ${
                        item.selected
                          ? 'border-emerald-200 bg-white'
                          : 'border-[#EAE2D6] bg-[#F4F0E9]/70 opacity-75'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => handleToggle(item.tempId, item.selected)}
                        className="mt-1 h-4 w-4 accent-emerald-600 rounded cursor-pointer"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-[#2D2A26]">
                            {item.company}
                          </span>
                          {item.tags
                            .filter((t) => t !== '締切過ぎ')
                            .map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-[#EFE9E0] px-2 py-0.5 text-[10px] font-medium text-[#4A443D]"
                              >
                                #{tag}
                              </span>
                            ))}
                          <span className="text-xs text-[#615A52]">— {item.role}</span>
                          {isDup ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                              <AlertCircle className="w-3 h-3" />
                              {item.duplicateReason}
                            </span>
                          ) : item.isExpired ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                              締切過ぎ ({item.deadline})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              新規
                            </span>
                          )}
                        </div>
                        {(item.location || item.salaryRange || item.url) && (
                          <p className="text-[11px] text-[#7A7267] truncate">
                            {[item.location, item.salaryRange, item.url]
                              .filter(Boolean)
                              .join(' ・ ')}
                          </p>
                        )}
                        {item.description && (
                          <p className="text-[11px] text-[#554F47] line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#EAE2D6] bg-white px-6 py-3.5">
          <span className="text-[11px] text-[#7A7267]">
            URL（utmパラメータ除く）と「企業名＋職種」の両方で重複チェックしています
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7A7267] hover:bg-[#EFE9E0] cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {selectedItems.length} 件をまとめて追加
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
