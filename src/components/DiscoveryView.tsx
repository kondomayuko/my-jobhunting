import { useState } from 'react'
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Compass,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Wand2,
  X,
} from 'lucide-react'
import { generateWithUserAi } from '../lib/ai'
import {
  buildAiDiscoveryPrompt,
  buildCuratedJobBoardLinks,
  buildSearchQuery,
  fetchPublicRemoteJobs,
  parseAiLeadsFromText,
} from '../lib/jobDiscovery'
import type { AiSettings, JobLead, JobStatus, LeadDecision, UserProfile } from '../types'

interface DiscoveryViewProps {
  leads: JobLead[]
  profile: UserProfile
  aiSettings: AiSettings
  onAddLeads: (newLeads: JobLead[]) => void
  onUpdateLeadDecision: (leadId: string, decision: LeadDecision, convertedJobId?: string) => void
  onPromoteLeadToJob: (lead: JobLead, initialStatus: JobStatus) => string
  onOpenAiForJob: (jobId: string) => void
  onOpenJobById: (jobId: string) => void
  onOpenSettings: () => void
  onOpenProfile: () => void
  onOpenBulkImport: () => void
}

export function DiscoveryView({
  leads,
  profile,
  aiSettings,
  onAddLeads,
  onUpdateLeadDecision,
  onPromoteLeadToJob,
  onOpenAiForJob,
  onOpenJobById,
  onOpenSettings,
  onOpenProfile,
  onOpenBulkImport,
}: DiscoveryViewProps) {
  const [filter, setFilter] = useState<'pending' | 'shortlisted' | 'skipped'>('pending')
  const [searchKeyword, setSearchKeyword] = useState('')
  const [directionNote, setDirectionNote] = useState('')
  const [loadingFeed, setLoadingFeed] = useState(false)
  const [loadingAi, setLoadingAi] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  // Manual paste / AI JSON import
  const [showImportBox, setShowImportBox] = useState(false)
  const [importText, setImportText] = useState('')

  // Quick manual clip
  const [showClipForm, setShowClipForm] = useState(false)
  const [clipCompany, setClipCompany] = useState('')
  const [clipRole, setClipRole] = useState('')
  const [clipUrl, setClipUrl] = useState('')
  const [clipDesc, setClipDesc] = useState('')

  const pendingCount = leads.filter((l) => l.decision === 'pending').length
  const shortlistedCount = leads.filter((l) => l.decision === 'shortlisted').length
  const skippedCount = leads.filter((l) => l.decision === 'skipped').length

  const visibleLeads = leads
    .filter((l) => l.decision === filter)
    .sort((a, b) => b.matchScore - a.matchScore)

  const suggestedQuery = buildSearchQuery(profile, searchKeyword)
  const boardLinks = buildCuratedJobBoardLinks(profile, searchKeyword)

  const handleFetchPublicFeed = async () => {
    setErrorMessage('')
    setStatusMessage('')
    setLoadingFeed(true)
    try {
      const fetched = await fetchPublicRemoteJobs(profile, searchKeyword)
      if (fetched.length === 0) {
        setStatusMessage(
          `「${suggestedQuery}」に一致する公開求人が見つかりませんでした。英語キーワード（例: product, design, AI）に変えてお試しください。`
        )
      } else {
        onAddLeads(fetched)
        setFilter('pending')
        setStatusMessage(`${fetched.length}件の公開求人を収集し、CVとのマッチ度を計算しました！`)
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '公開求人の取得に失敗しました。'
      )
    } finally {
      setLoadingFeed(false)
    }
  }

  const handleAiDiscover = async () => {
    setErrorMessage('')
    setStatusMessage('')
    if (!aiSettings.apiKey.trim()) {
      onOpenSettings()
      return
    }
    setLoadingAi(true)
    try {
      const prompt = buildAiDiscoveryPrompt(profile, directionNote)
      const raw = await generateWithUserAi(aiSettings, prompt)
      const parsed = parseAiLeadsFromText(raw)
      if (parsed.length === 0) {
        setErrorMessage('AIの応答から求人候補を解析できませんでした。もう一度お試しください。')
      } else {
        onAddLeads(parsed)
        setFilter('pending')
        setStatusMessage(`自分のAIから ${parsed.length}件のおすすめ候補を収集しました！`)
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'AI収集に失敗しました。')
    } finally {
      setLoadingAi(false)
    }
  }

  const handleCopyDiscoveryPrompt = async () => {
    const prompt = buildAiDiscoveryPrompt(profile, directionNote)
    await navigator.clipboard.writeText(prompt)
    setCopiedPrompt(true)
    setShowImportBox(true)
    setTimeout(() => setCopiedPrompt(false), 2500)
  }

  const handleImportAiJson = () => {
    setErrorMessage('')
    const parsed = parseAiLeadsFromText(importText)
    if (parsed.length === 0) {
      setErrorMessage('JSON形式の候補を読み取れませんでした。AIが返した `[...]` 部分を貼り付けてください。')
      return
    }
    onAddLeads(parsed)
    setImportText('')
    setShowImportBox(false)
    setFilter('pending')
    setStatusMessage(`${parsed.length}件の候補を選別ボックスに取り込みました！`)
  }

  const handleQuickClip = (e: React.FormEvent) => {
    e.preventDefault()
    if (!clipCompany.trim() || !clipRole.trim()) return
    const lead: JobLead = {
      id: `clip-${Date.now()}`,
      company: clipCompany.trim(),
      role: clipRole.trim(),
      location: '',
      salaryRange: '',
      url: clipUrl.trim(),
      source: '求人クリップ',
      tags: ['クリップ'],
      description: clipDesc.trim(),
      matchScore: 80,
      matchReasons: ['気になった求人としてクリップ'],
      decision: 'pending',
      discoveredAt: new Date().toISOString(),
    }
    onAddLeads([lead])
    setClipCompany('')
    setClipRole('')
    setClipUrl('')
    setClipDesc('')
    setShowClipForm(false)
    setFilter('pending')
    setStatusMessage(`「${lead.company}」を選別ボックスに追加しました。`)
  }

  const handleShortlist = (lead: JobLead, status: JobStatus) => {
    const jobId = onPromoteLeadToJob(lead, status)
    onUpdateLeadDecision(lead.id, 'shortlisted', jobId)
  }

  return (
    <div className="space-y-6">
      {/* Seamless Pipeline Header */}
      <section className="rounded-3xl bg-gradient-to-br from-[#FFFDF9] via-[#F4FAF6] to-[#FDF7EE] border border-[#EAE2D6] p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 px-3 py-1 text-xs font-semibold text-emerald-800 mb-2">
              <Compass className="w-3.5 h-3.5" />
              CV・軸ベースで収集 → 選別 → そのまま応募管理へ
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#2D2A26]">
              求人さがし・選別ボックス
            </h2>
            <p className="mt-1 text-xs text-[#615A52]">
              マイプロフィールの経歴・スキル・軸をもとに候補を集め、応募したいものだけワンクリックで応募準備へ送れます。
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="shrink-0 self-start lg:self-center rounded-xl border border-[#DFD7CB] bg-white px-3.5 py-2 text-xs font-semibold text-[#4A443D] hover:bg-[#F5F0E8] transition cursor-pointer"
          >
            収集元CV・軸を編集する
          </button>
        </div>

        {/* 4-step visual pipeline */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] px-3 py-2.5 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              1
            </span>
            <span className="font-semibold text-[#2D2A26]">CVから収集</span>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] px-3 py-2.5 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              2
            </span>
            <span className="font-semibold text-[#2D2A26]">ここで選別 ({pendingCount})</span>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] px-3 py-2.5 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-sky-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              3
            </span>
            <span className="font-semibold text-[#2D2A26]">AIで応募準備</span>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#EAE2D6] px-3 py-2.5 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              4
            </span>
            <span className="font-semibold text-[#2D2A26]">応募管理へ自動連携</span>
          </div>
        </div>
      </section>

      {/* Collection Controls */}
      <section className="rounded-3xl bg-white border border-[#EAE2D6] p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Method A: Live Public Remote Jobs */}
          <div className="rounded-2xl border border-[#EFE9E0] bg-[#FCFBF9] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-[#2D2A26]">
                公開求人フィードから自動収集（APIキー不要）
              </h3>
            </div>
            <p className="text-xs text-[#615A52]">
              CVから抽出したキーワード（現在: <strong>{suggestedQuery}</strong>）で公開リモート求人を検索し、マッチ度を算出します。
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="キーワード上書き（例: product, AI, UX）"
                className="flex-1 rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleFetchPublicFeed}
                disabled={loadingFeed}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer shrink-0"
              >
                {loadingFeed ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                収集する
              </button>
            </div>
          </div>

          {/* Method B: Own AI Discovery */}
          <div className="rounded-2xl border border-[#EFE9E0] bg-[#FCFBF9] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-[#2D2A26]">
                自分のAIで狙い目企業・ポジションを提案してもらう
              </h3>
            </div>
            <input
              type="text"
              value={directionNote}
              onChange={(e) => setDirectionNote(e.target.value)}
              placeholder="今回の方向性メモ（例: 日本のAIスタートアップで週4可、英語を活かしたい）"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAiDiscover}
                disabled={loadingAi}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D2A26] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#433F39] disabled:opacity-60 transition cursor-pointer"
              >
                {loadingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                {aiSettings.apiKey ? '自分のAIで提案を生成' : 'APIキー設定して生成'}
              </button>
              <button
                type="button"
                onClick={handleCopyDiscoveryPrompt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs font-semibold text-[#4A443D] hover:bg-[#F5F0E8] transition cursor-pointer"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    コピー済み
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    収集プロンプトをコピー
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Paste AI result JSON */}
        {showImportBox && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-indigo-950">
                普段のChatGPT / Claudeの返答（JSON）をここに貼ると選別ボックスに取り込めます
              </p>
              <button
                type="button"
                onClick={() => setShowImportBox(false)}
                className="text-indigo-500 hover:text-indigo-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='[{"company": "...", "role": "...", ...}] を貼り付け'
              className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleImportAiJson}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              選別ボックスに取り込む
            </button>
          </div>
        )}

        {/* Curated Japanese & Global Job Site Shortcuts + Manual Clip */}
        <div className="pt-3 border-t border-[#EFE9E0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[#7A7267]">
              CVキーワードで求人サイトを開く:
            </span>
            {boardLinks.map((site) => (
              <a
                key={site.name}
                href={site.url}
                target="_blank"
                rel="noreferrer"
                title={site.description}
                className="inline-flex items-center gap-1 rounded-full border border-[#E5DDD2] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#4A443D] hover:bg-[#EFE9E0] transition"
              >
                {site.name}
                <ExternalLink className="w-3 h-3 text-[#8E867B]" />
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenBulkImport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              GPT/Claudeリストを一括取り込み
            </button>
            <button
              type="button"
              onClick={() => setShowClipForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-white px-3 py-1.5 text-xs font-semibold text-[#2D2A26] hover:bg-[#F5F0E8] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              1件クリップ
            </button>
          </div>
        </div>

        {showClipForm && (
          <form
            onSubmit={handleQuickClip}
            className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={clipCompany}
                onChange={(e) => setClipCompany(e.target.value)}
                placeholder="企業名 *"
                className="rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={clipRole}
                onChange={(e) => setClipRole(e.target.value)}
                placeholder="職種 *"
                className="rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="url"
                value={clipUrl}
                onChange={(e) => setClipUrl(e.target.value)}
                placeholder="求人URL"
                className="rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              value={clipDesc}
              onChange={(e) => setClipDesc(e.target.value)}
              placeholder="気になったポイントや求人概要メモ"
              className="w-full rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClipForm(false)}
                className="rounded-xl px-3 py-1.5 text-xs text-[#7A7267] cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                選別ボックスに追加
              </button>
            </div>
          </form>
        )}

        {statusMessage && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
            {errorMessage}
          </div>
        )}
      </section>

      {/* Triage Inbox */}
      <section className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="inline-flex rounded-2xl border border-[#DFD7CB] bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter('pending')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                filter === 'pending'
                  ? 'bg-[#2D2A26] text-white'
                  : 'text-[#615A52] hover:bg-[#F5F0E8]'
              }`}
            >
              未選別 ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('shortlisted')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                filter === 'shortlisted'
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#615A52] hover:bg-[#F5F0E8]'
              }`}
            >
              選別済み・応募予定 ({shortlistedCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('skipped')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                filter === 'skipped'
                  ? 'bg-stone-600 text-white'
                  : 'text-[#615A52] hover:bg-[#F5F0E8]'
              }`}
            >
              スキップ ({skippedCount})
            </button>
          </div>
        </div>

        {visibleLeads.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DFD7CB] bg-white p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#4A443D]">
              {filter === 'pending'
                ? '未選別の求人候補はありません'
                : filter === 'shortlisted'
                  ? 'まだ選別済みの求人はありません'
                  : 'スキップした求人はありません'}
            </p>
            <p className="text-xs text-[#8E867B]">
              上の「収集する」または「自分のAIで提案を生成」から候補を集めて選別できます。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleLeads.map((lead) => (
              <div
                key={lead.id}
                className="rounded-3xl border border-[#EAE2D6] bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-[#CFC4B5] transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-full bg-[#F5F0E8] px-2.5 py-0.5 text-[11px] font-medium text-[#615A52]">
                          {lead.source}
                        </span>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          マッチ度 {lead.matchScore}%
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-[#2D2A26]">
                        {lead.company}
                      </h3>
                      <p className="text-xs font-medium text-[#615A52]">{lead.role}</p>
                    </div>
                    {lead.url && (
                      <a
                        href={lead.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-[#E5DDD2] p-2 text-[#615A52] hover:bg-[#FAF8F5] shrink-0"
                        title="求人ページを開く"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>

                  {(lead.location || lead.salaryRange) && (
                    <p className="text-xs text-[#7A7267]">
                      {[lead.location, lead.salaryRange].filter(Boolean).join(' ・ ')}
                    </p>
                  )}

                  {lead.matchReasons.length > 0 && (
                    <div className="rounded-2xl bg-emerald-50/60 border border-emerald-100 p-3 space-y-1">
                      <p className="text-[11px] font-bold text-emerald-900">
                        CV・軸とのマッチポイント
                      </p>
                      <ul className="space-y-0.5">
                        {lead.matchReasons.map((reason, i) => (
                          <li key={i} className="text-xs text-emerald-950 flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {lead.description && (
                    <p className="text-xs text-[#554F47] leading-relaxed line-clamp-3">
                      {lead.description}
                    </p>
                  )}

                  {lead.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {lead.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[#FAF8F5] border border-[#EFE9E0] px-2 py-0.5 text-[11px] text-[#615A52]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-[#EFE9E0]">
                  {lead.decision === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleShortlist(lead, 'preparing')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        応募予定に追加
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShortlist(lead, 'wishlist')}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        気になる
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateLeadDecision(lead.id, 'skipped')}
                        className="rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs font-medium text-[#7A7267] hover:bg-[#F5F0E8] transition cursor-pointer"
                      >
                        スキップ
                      </button>
                    </div>
                  )}

                  {lead.decision === 'shortlisted' && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        応募管理に追加済み
                      </span>
                      <div className="flex items-center gap-2">
                        {lead.convertedJobId && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenAiForJob(lead.convertedJobId!)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                              AIで応募準備
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenJobById(lead.convertedJobId!)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#DFD7CB] bg-white px-3 py-1.5 text-xs font-semibold text-[#2D2A26] hover:bg-[#F5F0E8] transition cursor-pointer"
                            >
                              詳細・応募へ
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {lead.decision === 'skipped' && (
                    <button
                      type="button"
                      onClick={() => onUpdateLeadDecision(lead.id, 'pending')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-white px-3 py-1.5 text-xs font-medium text-[#4A443D] hover:bg-[#F5F0E8] transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      未選別に戻す
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
