import { useState } from 'react'
import { Star, X } from 'lucide-react'
import {
  STATUS_META,
  STATUS_ORDER,
  type JobApplication,
  type JobStatus,
} from '../types'

interface AddJobModalProps {
  onClose: () => void
  onAdd: (job: JobApplication) => void
}

export function AddJobModal({ onClose, onAdd }: AddJobModalProps) {
  const [company, setCompany] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState<JobStatus>('wishlist')
  const [excitement, setExcitement] = useState(4)
  const [url, setUrl] = useState('')
  const [location, setLocation] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [whyInterested, setWhyInterested] = useState('')
  const [jobDescription, setJobDescription] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!company.trim()) return
    const now = new Date().toISOString()
    const job: JobApplication = {
      id: `job-${Date.now()}`,
      company: company.trim(),
      role: role.trim() || 'ポジション未定',
      status,
      excitement,
      url: url.trim(),
      location: location.trim(),
      salaryRange: '',
      tags: [],
      jobDescription: jobDescription.trim(),
      whyInterested: whyInterested.trim(),
      nextAction: nextAction.trim(),
      nextActionDate: '',
      actions: [],
      interviews: [],
      drafts: [],
      createdAt: now,
      updatedAt: now,
    }
    onAdd(job)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl bg-[#FAF8F5] border border-[#EAE2D6] shadow-2xl overflow-hidden animate-pop">
        <div className="flex items-center justify-between border-b border-[#EAE2D6] bg-white px-6 py-4">
          <h2 className="text-base font-bold text-[#2D2A26]">新しい企業を追加</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#7A7267] hover:bg-[#EFE9E0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              企業名 *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="例: 株式会社〇〇"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              職種・ポジション
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="例: プロダクトマネージャー / UXリサーチャー"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2D2A26] mb-1">
                ステータス
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as JobStatus)}
                className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D2A26] mb-1">
                ワクワク度
              </label>
              <div className="flex items-center gap-1 py-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setExcitement(n)}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        n <= excitement
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[#D6CEC3]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#2D2A26] mb-1">
                勤務形態・場所
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="例: フルリモート"
                className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D2A26] mb-1">
                求人URL
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              次のアクション
            </label>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="例: カジュアル面談を申し込む"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              惹かれたポイント
            </label>
            <textarea
              rows={2}
              value={whyInterested}
              onChange={(e) => setWhyInterested(e.target.value)}
              placeholder="いいなと思ったところをメモ"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              求人内容メモ（任意）
            </label>
            <textarea
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="求人票のテキストを貼っておくとAI作成にそのまま使えます"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7A7267] hover:bg-[#EFE9E0] cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              追加する（+10 pt）
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
