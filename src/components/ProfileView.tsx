import { useRef, useState } from 'react'
import {
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import { generateWithUserAi } from '../lib/ai'
import {
  buildProfileAutofillPrompt,
  extractCvTextFromFile,
  parseProfileAutofillJson,
} from '../lib/cvParser'
import type { AiSettings, UserProfile } from '../types'

interface ProfileViewProps {
  profile: UserProfile
  aiSettings: AiSettings
  onChange: (next: UserProfile) => void
  onOpenSettings: () => void
  onAwardXp: (text: string, xp: number) => void
}

export function ProfileView({
  profile,
  aiSettings,
  onChange,
  onOpenSettings,
  onAwardXp,
}: ProfileViewProps) {
  const [skillInput, setSkillInput] = useState('')
  const [dragging, setDragging] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [autofilling, setAutofilling] = useState(false)
  const [cvError, setCvError] = useState('')
  const [cvSuccess, setCvSuccess] = useState('')
  const [showCvText, setShowCvText] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = skillInput.trim()
    if (!clean || profile.skills.includes(clean)) return
    onChange({ ...profile, skills: [...profile.skills, clean] })
    setSkillInput('')
  }

  const handleCvFile = async (file: File) => {
    setCvError('')
    setCvSuccess('')
    setExtracting(true)
    try {
      const text = await extractCvTextFromFile(file)
      onChange({
        ...profile,
        cvFileName: file.name,
        cvUploadedAt: new Date().toISOString().slice(0, 10),
        cvText: text,
      })
      setCvSuccess(`「${file.name}」から ${text.length.toLocaleString()} 文字を読み込みました！`)
      onAwardXp(`CV（${file.name}）を添付した`, 20)
    } catch (err) {
      setCvError(err instanceof Error ? err.message : 'CVの読み込みに失敗しました。')
    } finally {
      setExtracting(false)
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void handleCvFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) void handleCvFile(file)
  }

  const handleAiAutofillFromCv = async () => {
    if (!profile.cvText?.trim()) return
    if (!aiSettings.apiKey.trim()) {
      onOpenSettings()
      return
    }
    setCvError('')
    setCvSuccess('')
    setAutofilling(true)
    try {
      const prompt = buildProfileAutofillPrompt(profile.cvText)
      const raw = await generateWithUserAi(aiSettings, prompt)
      const parsed = parseProfileAutofillJson(raw)
      if (!parsed) {
        setCvError('AIの出力からプロフィール項目を解析できませんでした。')
        return
      }
      onChange({
        ...profile,
        headline: parsed.headline ?? profile.headline,
        summary: parsed.summary ?? profile.summary,
        skills:
          parsed.skills && parsed.skills.length > 0
            ? Array.from(new Set([...profile.skills, ...parsed.skills]))
            : profile.skills,
        highlights: parsed.highlights ?? profile.highlights,
      })
      setCvSuccess('添付CVからプロフィール項目を自動入力しました！内容を確認して微調整できます。')
    } catch (err) {
      setCvError(err instanceof Error ? err.message : 'AI自動整理に失敗しました。')
    } finally {
      setAutofilling(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="rounded-3xl bg-gradient-to-br from-[#FFFDF9] to-[#F3F8F4] border border-[#EAE2D6] p-5 flex items-start gap-3">
        <div className="rounded-2xl bg-emerald-100 p-2.5 text-emerald-700 shrink-0">
          <User className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#2D2A26]">
            マイプロフィール・CV・就活の軸
          </h2>
          <p className="mt-1 text-xs text-[#615A52] leading-relaxed">
            ここに書いた内容や添付したCVが「求人さがし」と「AIサポート（志望動機・カバーレター・面接対策）」に自動で反映されます。ファイルもデータもすべてブラウザ内だけに保存されます。
          </p>
        </div>
      </div>

      {/* Direct CV Attachment Card */}
      <section className="rounded-3xl bg-white border border-[#EAE2D6] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-[#2D2A26]">
              CV（履歴書・職務経歴書）を直接添付
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="w-3 h-3" />
            ブラウザ内だけでテキスト抽出（外部送信なし）
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition cursor-pointer ${
            dragging
              ? 'border-emerald-500 bg-emerald-50/70'
              : 'border-[#DFD7CB] bg-[#FAF8F5] hover:border-emerald-400 hover:bg-[#F5F9F6]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,.markdown"
            onChange={handleFileInputChange}
            className="hidden"
          />
          {extracting ? (
            <div className="flex flex-col items-center gap-2 text-emerald-700">
              <Loader2 className="w-6 h-6 animate-spin" />
              <p className="text-xs font-semibold">CVからテキストを抽出しています...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <Upload className="w-6 h-6 text-emerald-600" />
              <p className="text-xs font-bold text-[#2D2A26]">
                ここにCVファイルをドロップ、またはクリックして選択
              </p>
              <p className="text-[11px] text-[#7A7267]">
                対応形式: PDF (.pdf) / Word (.docx) / テキスト (.txt, .md)
              </p>
            </div>
          )}
        </div>

        {profile.cvText && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2D2A26] truncate">
                    {profile.cvFileName || '添付CV'}
                  </p>
                  <p className="text-[11px] text-[#615A52]">
                    {profile.cvText.length.toLocaleString()} 文字
                    {profile.cvUploadedAt ? ` ・ ${profile.cvUploadedAt} 添付` : ''}
                    （AIプロンプトに自動反映中）
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={handleAiAutofillFromCv}
                  disabled={autofilling}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
                >
                  {autofilling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {aiSettings.apiKey.trim()
                    ? 'AIで下の項目を自動入力'
                    : 'APIキー設定して自動整理'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCvText((v) => !v)}
                  className="rounded-xl border border-[#DFD7CB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4A443D] hover:bg-[#F5F0E8] cursor-pointer"
                >
                  {showCvText ? '本文を閉じる' : '抽出テキストを確認'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange({
                      ...profile,
                      cvFileName: undefined,
                      cvUploadedAt: undefined,
                      cvText: undefined,
                    })
                    setShowCvText(false)
                  }}
                  className="rounded-xl p-1.5 text-[#8E867B] hover:text-rose-600 cursor-pointer"
                  title="添付CVを削除"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showCvText && (
              <textarea
                rows={8}
                value={profile.cvText}
                onChange={(e) => onChange({ ...profile, cvText: e.target.value })}
                className="w-full rounded-xl border border-[#DFD7CB] bg-white p-3 text-xs leading-relaxed font-mono focus:border-emerald-500 focus:outline-none"
              />
            )}
          </div>
        )}

        {cvSuccess && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {cvSuccess}
          </div>
        )}
        {cvError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
            {cvError}
          </div>
        )}
      </section>

      {/* Manual Profile Fields */}
      <section className="rounded-3xl bg-white border border-[#EAE2D6] p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              ニックネーム・名前
            </label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => onChange({ ...profile, name: e.target.value })}
              placeholder="例: まゆこ"
              className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#2D2A26] mb-1">
              目指す領域・肩書き
            </label>
            <input
              type="text"
              value={profile.headline}
              onChange={(e) => onChange({ ...profile, headline: e.target.value })}
              placeholder="例: プロダクト企画 / AI活用 / UXリサーチ"
              className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#2D2A26] mb-1">
            職務経歴・強み（CVサマリー）
          </label>
          <textarea
            rows={4}
            value={profile.summary}
            onChange={(e) => onChange({ ...profile, summary: e.target.value })}
            placeholder="これまでの経験・得意なこと・どんな価値を出してきたかを自由にメモ（CVを添付すれば空でもAIに伝わります）"
            className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2.5 text-sm leading-relaxed focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#2D2A26] mb-1">
            大事にしたい就活の軸・興味・働き方
          </label>
          <textarea
            rows={3}
            value={profile.values}
            onChange={(e) => onChange({ ...profile, values: e.target.value })}
            placeholder="例: フルリモート、ユーザーの日常を楽しくするプロダクト、心理的安全性の高いチーム など"
            className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2.5 text-sm leading-relaxed focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#2D2A26] mb-1.5">
            スキル・キーワード（求人収集の検索にも使われます）
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {profile.skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-900"
              >
                {skill}
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...profile,
                      skills: profile.skills.filter((s) => s !== skill),
                    })
                  }
                  className="hover:text-rose-600 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={handleAddSkill} className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              placeholder="例: Product Management, TypeScript, 英語, UXリサーチ"
              className="flex-1 rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#2D2A26] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#433F39] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              追加
            </button>
          </form>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#2D2A26] mb-1">
            主な実績・エピソードの種
          </label>
          <textarea
            rows={4}
            value={profile.highlights}
            onChange={(e) => onChange({ ...profile, highlights: e.target.value })}
            placeholder="数字で語れる成果や、工夫してうまくいった体験を箇条書きでメモしておくとAIの文章が一気に良くなります"
            className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2.5 text-sm leading-relaxed focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[#EFE9E0] text-xs text-emerald-700">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            入力内容はリアルタイムで自動保存されています
          </span>
          <span className="inline-flex items-center gap-1 text-[#7A7267]">
            <ShieldCheck className="w-3.5 h-3.5" />
            ローカル保存のみ
          </span>
        </div>
      </section>
    </div>
  )
}
