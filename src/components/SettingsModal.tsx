import { useRef, useState } from 'react'
import {
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { DEFAULT_MODELS, exportAppDataJson, parseImportedData } from '../lib/storage'
import type { AiProvider, AiSettings, AppData } from '../types'

interface SettingsModalProps {
  aiSettings: AiSettings
  appData: AppData
  onSaveAiSettings: (next: AiSettings) => void
  onImportData: (next: AppData) => void
  onLoadSampleData: () => void
  onResetEmpty: () => void
  onClose: () => void
}

export function SettingsModal({
  aiSettings,
  appData,
  onSaveAiSettings,
  onImportData,
  onLoadSampleData,
  onResetEmpty,
  onClose,
}: SettingsModalProps) {
  const [provider, setProvider] = useState<AiProvider>(aiSettings.provider)
  const [model, setModel] = useState(aiSettings.model)
  const [apiKey, setApiKey] = useState(aiSettings.apiKey)
  const [showKey, setShowKey] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [importError, setImportError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleProviderChange = (nextProvider: AiProvider) => {
    setProvider(nextProvider)
    setModel(DEFAULT_MODELS[nextProvider][0].id)
  }

  const handleSaveAi = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveAiSettings({ provider, model, apiKey: apiKey.trim() })
    setSavedMsg('AI設定をブラウザに保存しました。')
    setTimeout(() => setSavedMsg(''), 2500)
  }

  const handleExport = () => {
    const json = exportAppDataJson(appData)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kotsukotsu-shukatsu-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('')
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const parsed = parseImportedData(String(reader.result ?? ''))
      if (!parsed) {
        setImportError('バックアップJSONの形式が正しくありません。')
        return
      }
      onImportData(parsed)
      setSavedMsg('バックアップデータを復元しました！')
    }
    reader.readAsText(file)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-[#FAF8F5] border border-[#EAE2D6] shadow-2xl animate-pop">
        <div className="flex items-center justify-between border-b border-[#EAE2D6] bg-white px-6 py-4">
          <h2 className="text-base font-bold text-[#2D2A26]">設定・AIキー・バックアップ</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#7A7267] hover:bg-[#EFE9E0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Privacy Notice */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950 leading-relaxed space-y-1">
              <p className="font-bold">プライバシー設計（完全ローカル保存・BYOK）</p>
              <p>
                経歴・応募データ・APIキーはすべてお使いのブラウザ内（localStorage）だけに保存されます。運営サーバーへの送信や保存は一切行いません。
              </p>
            </div>
          </div>

          {/* BYOK AI Settings */}
          <form
            onSubmit={handleSaveAi}
            className="rounded-2xl border border-[#EAE2D6] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-[#2D2A26]">
                自分のAI（APIキー）設定（任意）
              </h3>
            </div>
            <p className="text-xs text-[#615A52]">
              未設定でも「プロンプトをコピー」機能はすべて使えます。アプリ内で直接生成したい場合のみご自身のAPIキーを入力してください。
            </p>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'anthropic', label: 'Claude' },
                  { id: 'openai', label: 'OpenAI' },
                  { id: 'gemini', label: 'Gemini' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProviderChange(p.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition cursor-pointer ${
                    provider === p.id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-[#DFD7CB] bg-[#FAF8F5] text-[#615A52]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#615A52] mb-1">
                モデル
              </label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
              >
                {DEFAULT_MODELS[provider].map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#615A52] mb-1">
                APIキー
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    provider === 'anthropic'
                      ? 'sk-ant-...'
                      : provider === 'openai'
                        ? 'sk-...'
                        : 'AIza...'
                  }
                  className="w-full rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] pl-3 pr-10 py-2 text-xs font-mono focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E867B] hover:text-[#2D2A26] cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
              >
                AI設定を保存
              </button>
              {apiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKey('')
                    onSaveAiSettings({ provider, model, apiKey: '' })
                    setSavedMsg('APIキーを削除しました。')
                  }}
                  className="text-xs text-rose-600 hover:underline cursor-pointer"
                >
                  キーを削除
                </button>
              )}
            </div>
          </form>

          {/* Backup & Restore */}
          <div className="rounded-2xl border border-[#EAE2D6] bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#2D2A26]">
              データのバックアップ・別端末への引き継ぎ
            </h3>
            <p className="text-xs text-[#615A52]">
              JSONファイルとして書き出し・復元できます（安全のためAPIキーは書き出しに含まれません）。
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#2D2A26] hover:bg-[#EFE9E0] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                JSONで書き出す
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#2D2A26] hover:bg-[#EFE9E0] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                JSONから復元する
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {importError && <p className="text-xs text-rose-600">{importError}</p>}
          </div>

          {/* Sample & Reset */}
          <div className="rounded-2xl border border-[#EAE2D6] bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#2D2A26]">データのリセット</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('サンプルデータに戻しますか？（現在のデータは上書きされます）')) {
                    onLoadSampleData()
                    setSavedMsg('サンプルデータを読み込みました。')
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-white px-3.5 py-2 text-xs font-semibold text-[#4A443D] hover:bg-[#F5F0E8] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                サンプルデータを読み込む
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('すべての応募データ・プロフィールを空にして最初から始めますか？')) {
                    onResetEmpty()
                    setSavedMsg('データを初期化しました。')
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                すべて空にして始める
              </button>
            </div>
          </div>

          {savedMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
              {savedMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
