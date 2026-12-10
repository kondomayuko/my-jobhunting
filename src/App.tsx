import { useEffect, useState } from 'react'
import {
  Briefcase,
  Compass,
  Home,
  Settings,
  Sparkles,
  Sprout,
  User,
  Wand2,
} from 'lucide-react'
import { AddJobModal } from './components/AddJobModal'
import { AiStudioView } from './components/AiStudioView'
import { BulkImportModal } from './components/BulkImportModal'
import { DiscoveryView } from './components/DiscoveryView'
import { HomeView } from './components/HomeView'
import { JobDetailModal } from './components/JobDetailModal'
import { JobsView } from './components/JobsView'
import { ProfileView } from './components/ProfileView'
import { SettingsModal } from './components/SettingsModal'
import { createEmptyData, createSampleData } from './data/sampleData'
import {
  loadAiSettings,
  loadAppData,
  saveAiSettings,
  saveAppData,
} from './lib/storage'
import type { ReviewedJobCandidate } from './lib/bulkImport'
import type {
  AiSettings,
  AppData,
  JobApplication,
  JobLead,
  JobStatus,
  LeadDecision,
  SavedDraft,
  UserProfile,
} from './types'

type NavTab = 'home' | 'discover' | 'jobs' | 'ai' | 'profile'

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData())
  const [aiSettings, setAiSettings] = useState<AiSettings>(() => loadAiSettings())
  const [activeTab, setActiveTab] = useState<NavTab>('home')
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null)
  const [aiTargetJobId, setAiTargetJobId] = useState<string | undefined>(undefined)
  const [showAddJob, setShowAddJob] = useState(false)
  const [bulkImportTarget, setBulkImportTarget] = useState<'jobs' | 'leads' | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    saveAppData(data)
  }, [data])

  const triggerToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current))
    }, 3200)
  }

  const awardCheer = (text: string, xp: number) => {
    const today = new Date().toISOString().slice(0, 10)
    setData((prev) => ({
      ...prev,
      cheerLogs: [
        { id: `cheer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, date: today, text, xp },
        ...prev.cheerLogs,
      ],
    }))
    triggerToast(`${text} (+${xp} pt)`)
  }

  const handleDeleteCheer = (cheerId: string) => {
    setData((prev) => ({
      ...prev,
      cheerLogs: prev.cheerLogs.filter((log) => log.id !== cheerId),
    }))
  }

  const handleAddJob = (job: JobApplication) => {
    setData((prev) => ({
      ...prev,
      jobs: [job, ...prev.jobs],
    }))
    awardCheer(`${job.company} をリストに追加した`, 10)
  }

  const handleUpdateJob = (updated: JobApplication) => {
    setData((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === updated.id ? updated : j)),
    }))
  }

  const handleDeleteJob = (jobId: string) => {
    setData((prev) => ({
      ...prev,
      jobs: prev.jobs.filter((j) => j.id !== jobId),
    }))
    if (selectedJobId === jobId) setSelectedJobId(null)
  }

  const handleChangeJobStatus = (jobId: string, status: JobStatus) => {
    const target = data.jobs.find((j) => j.id === jobId)
    if (!target || target.status === status) return
    const updated: JobApplication = {
      ...target,
      status,
      updatedAt: new Date().toISOString(),
    }
    handleUpdateJob(updated)
    if (status === 'applied') {
      awardCheer(`${target.company} に応募した！`, 25)
    } else if (status === 'offer') {
      awardCheer(`${target.company} からオファーを獲得！`, 50)
    }
  }

  const handleCompleteAction = (jobId: string, actionId: string) => {
    const job = data.jobs.find((j) => j.id === jobId)
    const action = job?.actions.find((a) => a.id === actionId)
    if (!job || !action) return
    const updated: JobApplication = {
      ...job,
      actions: job.actions.map((a) =>
        a.id === actionId ? { ...a, done: true, completedAt: new Date().toISOString() } : a
      ),
      updatedAt: new Date().toISOString(),
    }
    handleUpdateJob(updated)
    awardCheer(`「${action.text}」を完了（${job.company}）`, 10)
  }

  const handleSaveDraftToJob = (jobId: string, draft: SavedDraft) => {
    const job = data.jobs.find((j) => j.id === jobId)
    if (!job) return
    const updated: JobApplication = {
      ...job,
      drafts: [draft, ...job.drafts],
      updatedAt: new Date().toISOString(),
    }
    handleUpdateJob(updated)
    awardCheer(`${job.company} の「${draft.title}」を保存した`, 15)
  }

  const handleAddLeads = (newLeads: JobLead[]) => {
    setData((prev) => {
      const existingIds = new Set(prev.leads.map((l) => l.id))
      const existingPairs = new Set(
        prev.leads.map((l) => `${l.company.toLowerCase()}::${l.role.toLowerCase()}`)
      )
      const deduped = newLeads.filter(
        (l) =>
          !existingIds.has(l.id) &&
          !existingPairs.has(`${l.company.toLowerCase()}::${l.role.toLowerCase()}`)
      )
      return {
        ...prev,
        leads: [...deduped, ...prev.leads],
      }
    })
  }

  const handleUpdateLeadDecision = (
    leadId: string,
    decision: LeadDecision,
    convertedJobId?: string
  ) => {
    setData((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId
          ? { ...l, decision, convertedJobId: convertedJobId ?? l.convertedJobId }
          : l
      ),
    }))
  }

  const handlePromoteLeadToJob = (lead: JobLead, initialStatus: JobStatus): string => {
    const now = new Date().toISOString()
    const newJobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
    const newJob: JobApplication = {
      id: newJobId,
      company: lead.company,
      role: lead.role,
      status: initialStatus,
      excitement: lead.matchScore >= 90 ? 5 : 4,
      url: lead.url,
      location: lead.location,
      salaryRange: lead.salaryRange,
      tags: lead.tags,
      jobDescription: lead.description,
      whyInterested: lead.matchReasons.join(' / '),
      nextAction:
        initialStatus === 'preparing'
          ? 'AIで志望動機・カバーレターを下書きして応募する'
          : '求人詳細を確認して応募するか決める',
      nextActionDate: '',
      actions:
        initialStatus === 'preparing'
          ? [
              {
                id: `act-${Date.now()}`,
                text: '志望動機・応募メッセージを準備する',
                done: false,
              },
            ]
          : [],
      interviews: [],
      drafts: [],
      createdAt: now,
      updatedAt: now,
    }
    setData((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
    }))
    awardCheer(`${lead.company} を応募予定に選別した`, 15)
    return newJobId
  }

  const handleUpdateProfile = (nextProfile: UserProfile) => {
    setData((prev) => ({ ...prev, profile: nextProfile }))
  }

  const handleSaveAiSettings = (next: AiSettings) => {
    setAiSettings(next)
    saveAiSettings(next)
  }

  const handleStartFresh = () => {
    if (window.confirm('サンプルデータを消して、空の状態から自分のデータを始めますか？')) {
      setData(createEmptyData())
      triggerToast('自分のデータでスタートしました！まずはプロフィールか気になる企業を登録してみましょう。')
    }
  }

  const handleBulkImportToJobs = (
    items: ReviewedJobCandidate[],
    status: JobStatus
  ) => {
    const now = new Date().toISOString()
    const newJobs: JobApplication[] = items.map((item, idx) => ({
      id: `job-bulk-${Date.now()}-${idx}`,
      company: item.company,
      role: item.role,
      status,
      excitement: 4,
      url: item.url,
      location: item.location,
      salaryRange: item.salaryRange,
      tags: item.tags,
      jobDescription: item.description,
      whyInterested: '',
      nextAction:
        status === 'preparing'
          ? 'AIで志望動機・カバーレターを下書きして応募する'
          : '求人詳細を確認する',
      nextActionDate: '',
      actions: [],
      interviews: [],
      drafts: [],
      createdAt: now,
      updatedAt: now,
    }))
    setData((prev) => ({
      ...prev,
      jobs: [...newJobs, ...prev.jobs],
    }))
    awardCheer(`${newJobs.length}件の求人を重複除外して応募管理に追加した`, Math.min(50, newJobs.length * 10))
  }

  const handleBulkImportToLeads = (items: ReviewedJobCandidate[]) => {
    const now = new Date().toISOString()
    const newLeads: JobLead[] = items.map((item, idx) => ({
      id: `lead-bulk-${Date.now()}-${idx}`,
      company: item.company,
      role: item.role,
      location: item.location,
      salaryRange: item.salaryRange,
      url: item.url,
      source: 'GPT/Claude一括取込',
      tags: item.tags,
      description: item.description,
      matchScore: 85,
      matchReasons: ['GPT/Claudeの求人リストから一括取り込み'],
      decision: 'pending',
      discoveredAt: now,
    }))
    handleAddLeads(newLeads)
    awardCheer(`${newLeads.length}件の求人を選別ボックスに一括追加した`, Math.min(40, newLeads.length * 5))
  }

  const openAiForJob = (jobId: string) => {
    setAiTargetJobId(jobId)
    setActiveTab('ai')
  }

  const selectedJob = selectedJobId
    ? data.jobs.find((j) => j.id === selectedJobId) ?? null
    : null

  const pendingLeadsCount = data.leads.filter((l) => l.decision === 'pending').length

  const navItems: Array<{
    id: NavTab
    label: string
    icon: typeof Home
    badge?: number
  }> = [
    { id: 'home', label: 'ホーム', icon: Home },
    { id: 'discover', label: '求人さがし', icon: Compass, badge: pendingLeadsCount },
    { id: 'jobs', label: '応募管理', icon: Briefcase, badge: data.jobs.filter((j) => j.status !== 'closed').length },
    { id: 'ai', label: 'AIサポート', icon: Wand2 },
    { id: 'profile', label: 'マイプロフィール', icon: User },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#2D2A26]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAE2D6] bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-xs">
              <Sprout className="w-5 h-5" />
            </div>
            <div className="text-left">
              <h1 className="text-sm sm:text-base font-bold leading-tight tracking-tight text-[#2D2A26]">
                コツコツ就活
              </h1>
              <p className="text-[10px] text-[#7A7267] hidden sm:block">
                毎日のちいさな一歩を積み重ねる就活ダッシュボード
              </p>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 rounded-2xl bg-[#EFE9E0]/70 p-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#2D2A26] shadow-2xs'
                      : 'text-[#615A52] hover:text-[#2D2A26]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-white/80 text-[#615A52]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Settings */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-[#DFD7CB] bg-white px-3 py-2 text-xs font-semibold text-[#4A443D] hover:bg-[#F5F0E8] transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">設定・AI</span>
            {aiSettings.apiKey.trim() && (
              <span
                className="w-2 h-2 rounded-full bg-emerald-500"
                title="AI APIキー設定済み"
              />
            )}
          </button>
        </div>

        {/* Mobile Navigation */}
        <nav className="md:hidden flex items-center justify-around border-t border-[#EAE2D6] bg-white px-2 py-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                  active ? 'text-emerald-700 bg-emerald-50/70' : 'text-[#7A7267]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6">
        {activeTab === 'home' && (
          <HomeView
            data={data}
            onSelectJob={(job) => setSelectedJobId(job.id)}
            onCompleteAction={handleCompleteAction}
            onOpenAiForJob={openAiForJob}
            onAddQuickCheer={(text) => awardCheer(text, 15)}
            onDeleteCheer={handleDeleteCheer}
            onStartFresh={handleStartFresh}
            onOpenAddJob={() => setShowAddJob(true)}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoveryView
            leads={data.leads}
            profile={data.profile}
            aiSettings={aiSettings}
            onAddLeads={handleAddLeads}
            onUpdateLeadDecision={handleUpdateLeadDecision}
            onPromoteLeadToJob={handlePromoteLeadToJob}
            onOpenAiForJob={openAiForJob}
            onOpenJobById={(jobId) => {
              setSelectedJobId(jobId)
              setActiveTab('jobs')
            }}
            onOpenSettings={() => setShowSettings(true)}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenBulkImport={() => setBulkImportTarget('leads')}
          />
        )}

        {activeTab === 'jobs' && (
          <JobsView
            jobs={data.jobs}
            evaluationCriteria={data.profile.evaluationCriteria}
            onSelectJob={(job) => setSelectedJobId(job.id)}
            onChangeStatus={handleChangeJobStatus}
            onOpenAddJob={() => setShowAddJob(true)}
            onOpenBulkImport={() => setBulkImportTarget('jobs')}
            onOpenAiForJob={openAiForJob}
          />
        )}

        {activeTab === 'ai' && (
          <AiStudioView
            jobs={data.jobs}
            profile={data.profile}
            aiSettings={aiSettings}
            initialJobId={aiTargetJobId}
            onSaveDraftToJob={handleSaveDraftToJob}
            onChangeJobStatus={handleChangeJobStatus}
            onOpenSettings={() => setShowSettings(true)}
            onOpenProfile={() => setActiveTab('profile')}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={data.profile}
            aiSettings={aiSettings}
            onChange={handleUpdateProfile}
            onOpenSettings={() => setShowSettings(true)}
            onAwardXp={awardCheer}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#EAE2D6] py-4 text-center text-[11px] text-[#8E867B]">
        データはすべてお使いのブラウザ内だけに保存されます ・ 各自のAIキーまたはプロンプトコピーで利用可能
      </footer>

      {/* Modals */}
      {selectedJob && (
        <JobDetailModal
          job={selectedJob}
          evaluationCriteria={data.profile.evaluationCriteria}
          onClose={() => setSelectedJobId(null)}
          onSave={handleUpdateJob}
          onDelete={handleDeleteJob}
          onOpenAi={openAiForJob}
          onAwardXp={awardCheer}
        />
      )}

      {showAddJob && (
        <AddJobModal onClose={() => setShowAddJob(false)} onAdd={handleAddJob} />
      )}

      {bulkImportTarget && (
        <BulkImportModal
          existingJobs={data.jobs}
          existingLeads={data.leads}
          defaultTarget={bulkImportTarget}
          onImportToJobs={handleBulkImportToJobs}
          onImportToLeads={handleBulkImportToLeads}
          onClose={() => setBulkImportTarget(null)}
        />
      )}

      {showSettings && (
        <SettingsModal
          aiSettings={aiSettings}
          appData={data}
          onSaveAiSettings={handleSaveAiSettings}
          onImportData={(imported) => setData(imported)}
          onLoadSampleData={() => setData(createSampleData())}
          onResetEmpty={() => setData(createEmptyData())}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl bg-[#2D2A26] px-4 py-3 text-xs font-semibold text-white shadow-lg flex items-center gap-2 animate-pop">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}

export default App
