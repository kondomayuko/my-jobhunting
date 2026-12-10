import { useEffect, useState } from 'react'
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  KeyRound,
  Loader2,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { AI_TEMPLATES, buildPrompt, generateWithUserAi } from '../lib/ai'
import type {
  AiSettings,
  AiTemplateId,
  DraftLanguage,
  JobApplication,
  JobStatus,
  SavedDraft,
  UserProfile,
} from '../types'

interface AiStudioViewProps {
  jobs: JobApplication[]
  profile: UserProfile
  aiSettings: AiSettings
  initialJobId?: string
  onSaveDraftToJob: (jobId: string, draft: SavedDraft) => void
  onChangeJobStatus: (jobId: string, status: JobStatus) => void
  onOpenSettings: () => void
  onOpenProfile: () => void
}

export function AiStudioView({
  jobs,
  profile,
  aiSettings,
  initialJobId,
  onSaveDraftToJob,
  onChangeJobStatus,
  onOpenSettings,
  onOpenProfile,
}: AiStudioViewProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(
    initialJobId || jobs[0]?.id || ''
  )
  const [template, setTemplate] = useState<AiTemplateId>('motivation')
  const [language, setLanguage] = useState<DraftLanguage>('ja')
  const [extraInstruction, setExtraInstruction] = useState('')
  const [output, setOutput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [copiedOutput, setCopiedOutput] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const [showPromptPreview, setShowPromptPreview] = useState(false)

  useEffect(() => {
    if (initialJobId && jobs.some((j) => j.id === initialJobId)) {
      setSelectedJobId(initialJobId)
    } else if (!jobs.some((j) => j.id === selectedJobId) && jobs[0]) {
      setSelectedJobId(jobs[0].id)
    }
  }, [initialJobId, jobs, selectedJobId])

  const selectedJob = jobs.find((j) => j.id === selectedJobId)
  const templateMeta = AI_TEMPLATES.find((t) => t.id === template) ?? AI_TEMPLATES[0]
  const hasApiKey = aiSettings.apiKey.trim().length > 0

  const prompt = selectedJob
    ? buildPrompt({
        template,
        language,
        profile,
        job: selectedJob,
        extraInstruction,
      })
    : ''

  const handleCopyPrompt = async () => {
    if (!prompt) return
    await navigator.clipboard.writeText(prompt)
    setCopiedPrompt(true)
    setTimeout(() => setCopiedPrompt(false), 2000)
  }

  const handleCopyOutput = async () => {
    if (!output.trim()) return
    await navigator.clipboard.writeText(output)
    setCopiedOutput(true)
    setTimeout(() => setCopiedOutput(false), 2000)
  }

  const handleGenerate = async () => {
    if (!selectedJob) return
    setError('')
    setLoading(true)
    try {
      const result = await generateWithUserAi(aiSettings, prompt)
      setOutput(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成中にエラーが発生しました。')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveToJob = () => {
    if (!selectedJob || !output.trim()) return
    const draft: SavedDraft = {
      id: `draft-${Date.now()}`,
      title: `${templateMeta.defaultTitle} (${language === 'en' ? 'EN' : 'JP'})`,
      type: template,
      language,
      content: output.trim(),
      createdAt: new Date().toISOString(),
    }
    onSaveDraftToJob(selectedJob.id, draft)
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  if (jobs.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-[#DFD7CB] bg-white p-10 text-center space-y-3">
        <Wand2 className="w-8 h-8 text-emerald-600 mx-auto" />
        <h3 className="text-base font-bold text-[#2D2A26]">
          まずは気になる企業を1社登録しましょう
        </h3>
        <p className="text-xs text-[#7A7267]">
          「求人さがし」から選別するか、「応募管理」で企業を追加すると、プロフィールと求人内容からAI下書きが作れます。
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Left: Configuration */}
      <div className="lg:col-span-2 space-y-4">
        <section className="rounded-3xl bg-white border border-[#EAE2D6] p-5 shadow-sm space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1.5">
              1. 対象の企業を選ぶ
            </label>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2.5 text-sm font-medium focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.company} — {j.role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1.5">
              2. 何を作る？
            </label>
            <div className="space-y-2">
              {AI_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`w-full text-left rounded-2xl border px-3.5 py-2.5 transition cursor-pointer ${
                    template === t.id
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-[#EAE2D6] bg-[#FCFBF9] hover:bg-[#F5F0E8]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#2D2A26]">{t.label}</p>
                  <p className="text-[11px] text-[#7A7267] mt-0.5">{t.shortDesc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1.5">
              3. 出力言語
            </label>
            <div className="inline-flex rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] p-1">
              <button
                type="button"
                onClick={() => setLanguage('ja')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  language === 'ja' ? 'bg-[#2D2A26] text-white' : 'text-[#615A52]'
                }`}
              >
                日本語
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  language === 'en' ? 'bg-[#2D2A26] text-white' : 'text-[#615A52]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1.5">
              追加リクエスト（任意）
            </label>
            <input
              type="text"
              value={extraInstruction}
              onChange={(e) => setExtraInstruction(e.target.value)}
              placeholder="例: カジュアル面談向けに親しみやすく / 300字以内"
              className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="pt-2 border-t border-[#EFE9E0] flex items-center justify-between text-[11px] text-[#7A7267]">
            <span>プロフィール＋求人メモを自動反映中</span>
            <button
              type="button"
              onClick={onOpenProfile}
              className="text-emerald-700 font-semibold hover:underline cursor-pointer"
            >
              プロフィール編集
            </button>
          </div>
        </section>
      </div>

      {/* Right: Run & Output */}
      <div className="lg:col-span-3 space-y-4">
        <section className="rounded-3xl bg-white border border-[#EAE2D6] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#2D2A26]">
                各自のAIで作成する
              </h3>
              <p className="text-xs text-[#7A7267]">
                APIキーなしで「プロンプトコピー」も、自分のAPIキーで「直接生成」も使えます。
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#4A443D] hover:bg-[#EFE9E0] cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {hasApiKey
                ? `${aiSettings.provider.toUpperCase()} 設定済み`
                : 'APIキーを設定'}
            </button>
          </div>

          {/* Two action buttons */}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D2A26] bg-white px-4 py-2.5 text-xs font-semibold text-[#2D2A26] hover:bg-[#F5F0E8] transition cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  プロンプトをコピーしました！
                </>
              ) : (
                <>
                  <ClipboardCopy className="w-4 h-4" />
                  プロンプトをコピー（ChatGPT/Claude用）
                </>
              )}
            </button>

            <button
              type="button"
              onClick={hasApiKey ? handleGenerate : onOpenSettings}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  生成中...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {hasApiKey ? '自分のAIで直接生成する' : 'APIキーを設定して直接生成'}
                </>
              )}
            </button>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowPromptPreview((v) => !v)}
              className="text-xs font-medium text-[#7A7267] hover:text-[#2D2A26] underline cursor-pointer"
            >
              {showPromptPreview ? 'プロンプトの中身を隠す' : '送信・コピーされるプロンプトを確認する'}
            </button>
            {showPromptPreview && (
              <pre className="mt-2 max-h-52 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#EFE9E0] bg-[#FAF8F5] p-3.5 text-xs text-[#4A443D] font-sans leading-relaxed">
                {prompt}
              </pre>
            )}
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Output Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#2D2A26]">
                下書きエディタ（ChatGPT / Claudeの結果をここに貼り付けて保存もできます）
              </label>
              {output.trim() && (
                <button
                  type="button"
                  onClick={handleCopyOutput}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  {copiedOutput ? 'コピー済み' : '本文をコピー'}
                </button>
              )}
            </div>
            <textarea
              rows={11}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              placeholder="ここにAIが生成した文章が入ります。そのまま手直しして企業カードに保存できます。"
              className="w-full rounded-2xl border border-[#DFD7CB] bg-[#FCFBF9] p-4 text-sm leading-relaxed focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Seamless Apply Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE9E0]">
            <button
              type="button"
              onClick={handleSaveToJob}
              disabled={!output.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D2A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#433F39] disabled:opacity-40 transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savedNotice ? '保存しました！（+15 pt）' : 'この企業の下書きに保存'}
            </button>

            {selectedJob && (
              <div className="flex items-center gap-2 flex-wrap">
                {selectedJob.url && (
                  <a
                    href={selectedJob.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs font-semibold text-[#2D2A26] hover:bg-[#F5F0E8]"
                  >
                    応募ページを開く
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {selectedJob.status !== 'applied' &&
                  selectedJob.status !== 'interviewing' &&
                  selectedJob.status !== 'offer' && (
                    <button
                      type="button"
                      onClick={() => onChangeJobStatus(selectedJob.id, 'applied')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      応募済みにする
                    </button>
                  )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
