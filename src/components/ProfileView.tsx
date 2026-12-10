import { useState } from 'react'
import { CheckCircle2, Plus, ShieldCheck, User } from 'lucide-react'
import type { UserProfile } from '../types'

interface ProfileViewProps {
  profile: UserProfile
  onChange: (next: UserProfile) => void
}

export function ProfileView({ profile, onChange }: ProfileViewProps) {
  const [skillInput, setSkillInput] = useState('')

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = skillInput.trim()
    if (!clean || profile.skills.includes(clean)) return
    onChange({ ...profile, skills: [...profile.skills, clean] })
    setSkillInput('')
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
            ここに書いた内容が「求人さがし（マッチ度計算・AI提案）」と「AIサポート（志望動機・カバーレター・面接対策）」に自動で反映されます。データはブラウザ内だけに保存されます。
          </p>
        </div>
      </div>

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
            placeholder="これまでの経験・得意なこと・どんな価値を出してきたかを自由にメモ（箇条書きでもOK）"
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
