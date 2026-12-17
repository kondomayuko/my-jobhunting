import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  collectionPrompt,
  createId,
  createJob,
  decisionLabels,
  industries,
  statusLabels,
  statusOrder,
  warmMessages,
} from './data';
import { clearSession, loadJobs, loadSession, saveJobs, saveSession } from './storage';
import { ApplicationStatus, Decision, IndustryStats, Job, JobDraft } from './types';

type View = 'dashboard' | 'jobs' | 'add' | 'analytics' | 'prompt';

const emptyDraft: JobDraft = {
  company: '',
  title: '',
  industry: industries[0],
  location: '',
  url: '',
  salary: '',
  deadline: '',
  description: '',
  notes: '',
  source: '',
};

const statusChoices = Object.keys(statusLabels) as ApplicationStatus[];
const progression: ApplicationStatus[] = ['applied', 'document_passed', 'interviewing', 'final_interview', 'offer'];
const activeStatuses: ApplicationStatus[] = ['preparing', 'applied', 'document_passed', 'interviewing', 'final_interview'];

function isoNow() {
  return new Date().toISOString();
}

function formatDate(value?: string) {
  if (!value) return '未定';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatFullDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

function rank(status: ApplicationStatus) {
  return progression.indexOf(status);
}

function hasReached(job: Job, target: ApplicationStatus) {
  const targetRank = rank(target);
  const statuses = [...job.history.map((item) => item.status), job.status];
  return statuses.some((status) => rank(status) >= targetRank && rank(status) !== -1);
}

function isInProgress(job: Job) {
  return job.decision === 'apply' && activeStatuses.includes(job.status);
}

function daysUntil(date?: string) {
  if (!date) return Number.POSITIVE_INFINITY;
  const deadline = new Date(`${date}T23:59:59`);
  return Math.ceil((deadline.getTime() - Date.now()) / 86400000);
}

function buildStats(jobs: Job[]): IndustryStats[] {
  const map = new Map<string, IndustryStats>();

  jobs
    .filter((job) => job.decision === 'apply')
    .forEach((job) => {
      const current = map.get(job.industry) ?? {
        industry: job.industry,
        total: 0,
        applied: 0,
        documentPassed: 0,
        interviewing: 0,
        offers: 0,
        rejected: 0,
        documentRate: 0,
        interviewRate: 0,
        offerRate: 0,
      };

      current.total += 1;
      if (hasReached(job, 'applied')) current.applied += 1;
      if (hasReached(job, 'document_passed')) current.documentPassed += 1;
      if (hasReached(job, 'interviewing')) current.interviewing += 1;
      if (hasReached(job, 'offer')) current.offers += 1;
      if (job.status === 'rejected' || job.history.some((event) => event.status === 'rejected')) current.rejected += 1;
      map.set(job.industry, current);
    });

  return [...map.values()].map((item) => ({
    ...item,
    documentRate: item.applied ? item.documentPassed / item.applied : 0,
    interviewRate: item.applied ? item.interviewing / item.applied : 0,
    offerRate: item.applied ? item.offers / item.applied : 0,
  }));
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function adviceFor(stat: IndustryStats) {
  if (stat.applied < 2) {
    return 'まだデータが少ない段階です。合否を判断するより、どんな環境に心が動くか観察する材料として大切に残していきましょう。';
  }
  if (stat.documentRate < 0.35) {
    return '書類通過率が低めです。求人ごとの「惹かれた理由」と会社の求める人物像を1枚に整理すると、応募書類の焦点が絞りやすくなります。';
  }
  if (stat.interviewRate > 0 && stat.offerRate === 0) {
    return '面接までは進めています。緊張の質や相性をメモし、答える内容だけでなく「一緒に働きたいか」を観察する視点を足すと良さそうです。';
  }
  if (stat.offerRate > 0) {
    return '内定という実績があります。条件だけでなく、そこで過ごす自分を想像したときの心の温度も比較軸に入れましょう。';
  }
  return '着実に進んでいます。結果だけでなく、会話のしやすさや説明の丁寧さなど、自分に合う環境の手がかりも記録していきましょう。';
}

function journeyScore(jobs: Job[]) {
  const targets = jobs.filter((job) => job.decision === 'apply');
  if (!targets.length) return 0;
  const weights: Record<ApplicationStatus, number> = {
    not_applied: 0,
    preparing: 1,
    applied: 2,
    document_passed: 3,
    interviewing: 4,
    final_interview: 5,
    offer: 6,
    rejected: 1,
    withdrawn: 0,
  };
  const total = targets.reduce((sum, job) => sum + weights[job.status], 0);
  return Math.min(100, Math.round((total / (targets.length * 6)) * 100));
}

export default function App() {
  const [userEmail, setUserEmail] = useState<string | null>(() => loadSession());
  const [jobs, setJobs] = useState<Job[]>(() => {
    const session = loadSession();
    return session ? loadJobs(session) : [];
  });
  const [view, setView] = useState<View>('dashboard');

  useEffect(() => {
    if (userEmail) saveJobs(userEmail, jobs);
  }, [jobs, userEmail]);

  const handleLogin = (email: string) => {
    saveSession(email);
    setUserEmail(email);
    setJobs(loadJobs(email));
    setView('dashboard');
  };

  const handleLogout = () => {
    clearSession();
    setUserEmail(null);
  };

  const updateJob = (id: string, updater: (job: Job) => Job) => {
    setJobs((current) => current.map((job) => (job.id === id ? updater(job) : job)));
  };

  const changeDecision = (id: string, decision: Decision) => {
    updateJob(id, (job) => {
      const timestamp = isoNow();
      if (decision === 'apply' && job.status === 'not_applied') {
        return {
          ...job,
          decision,
          status: 'preparing',
          updatedAt: timestamp,
          history: [
            {
              id: createId(),
              date: timestamp,
              status: 'preparing',
              note: '応募する方向で検討開始',
            },
            ...job.history,
          ],
        };
      }
      return { ...job, decision, updatedAt: timestamp };
    });
  };

  const updateStatus = (id: string, status: ApplicationStatus, note: string) => {
    updateJob(id, (job) => {
      const timestamp = isoNow();
      const trimmed = note.trim();
      const unchanged = job.status === status && !trimmed;
      if (unchanged) return job;
      return {
        ...job,
        status,
        decision: status === 'not_applied' ? job.decision : 'apply',
        updatedAt: timestamp,
        history: [
          {
            id: createId(),
            date: timestamp,
            status,
            note: trimmed || undefined,
          },
          ...job.history,
        ],
      };
    });
  };

  const addJobs = (drafts: JobDraft[]) => {
    const created = drafts.map(createJob);
    setJobs((current) => [...created, ...current]);
    return created.length;
  };

  if (!userEmail) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="topbar">
        <button className="brand" onClick={() => setView('dashboard')} aria-label="ダッシュボードへ移動">
          <span className="brand-mark">芽</span>
          <span>
            <strong>My就活</strong>
            <small>自分らしく進むダッシュボード</small>
          </span>
        </button>
        <div className="account-chip" title={userEmail}>
          <span>{userEmail}</span>
          <button className="text-button" onClick={handleLogout}>ログアウト</button>
        </div>
      </header>

      <nav className="nav-pills" aria-label="主要ナビゲーション">
        <NavButton active={view === 'dashboard'} onClick={() => setView('dashboard')}>ホーム</NavButton>
        <NavButton active={view === 'jobs'} onClick={() => setView('jobs')}>求人リスト</NavButton>
        <NavButton active={view === 'add'} onClick={() => setView('add')}>追加・取り込み</NavButton>
        <NavButton active={view === 'analytics'} onClick={() => setView('analytics')}>分析</NavButton>
        <NavButton active={view === 'prompt'} onClick={() => setView('prompt')}>AIプロンプト</NavButton>
      </nav>

      <main>
        {view === 'dashboard' && <Dashboard jobs={jobs} onNavigate={setView} />}
        {view === 'jobs' && <JobsView jobs={jobs} onDecision={changeDecision} onStatus={updateStatus} />}
        {view === 'add' && <AddJobsView onAdd={addJobs} onDone={() => setView('jobs')} />}
        {view === 'analytics' && <AnalyticsView jobs={jobs} />}
        {view === 'prompt' && <PromptView />}
      </main>
    </div>
  );
}

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button className={`nav-pill ${active ? 'active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

function LoginScreen({ onLogin }: { onLogin: (email: string) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.includes('@')) {
      setError('メールアドレスを入力してください。');
      return;
    }
    if (password.length < 4) {
      setError('パスワードは4文字以上で入力してください。');
      return;
    }
    onLogin(email.trim().toLowerCase());
  };

  const useDemo = () => {
    setEmail('demo@example.com');
    setPassword('demo1234');
    setError('');
  };

  return (
    <div className="login-page">
      <div className="login-orbit orbit-a" />
      <div className="login-orbit orbit-b" />
      <section className="login-card">
        <div className="brand login-brand">
          <span className="brand-mark">芽</span>
          <span>
            <strong>My就活</strong>
            <small>自分のペースで、自分らしい場所へ</small>
          </span>
        </div>
        <h1>就活を、競争ではなく探索に。</h1>
        <p className="login-copy">
          求人を整理し、応募の歩みをたどり、自分に合う環境の手がかりを集めるための温かいダッシュボードです。
        </p>
        <form onSubmit={submit} className="login-form">
          <label>
            メールアドレス
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </label>
          <label>
            パスワード
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="4文字以上" />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button" type="submit">ログインして始める</button>
          <button className="secondary-button" type="button" onClick={useDemo}>デモ用の値を入力</button>
        </form>
        <p className="sync-note">
          現在は画面・体験を確認するプロトタイプのため、データはこのブラウザに保存されます。PC/スマホ同期にはSupabase等の認証基盤を接続します。
        </p>
      </section>
    </div>
  );
}

function Dashboard({ jobs, onNavigate }: { jobs: Job[]; onNavigate: (view: View) => void }) {
  const todayIndex = new Date().getDate() % warmMessages.length;
  const [messageIndex, setMessageIndex] = useState(todayIndex);
  const score = journeyScore(jobs);
  const inProgress = jobs.filter(isInProgress);
  const undecided = jobs.filter((job) => job.decision === 'undecided');
  const offers = jobs.filter((job) => job.status === 'offer');
  const upcoming = jobs
    .filter((job) => job.decision !== 'skip' && daysUntil(job.deadline) >= 0)
    .sort((a, b) => daysUntil(a.deadline) - daysUntil(b.deadline))
    .slice(0, 3);
  const recentEvents = jobs
    .flatMap((job) => job.history.map((event) => ({ ...event, company: job.company, title: job.title })))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 4);

  return (
    <div className="page-grid dashboard-grid">
      <section className="hero-card soft-card">
        <div className="hero-copy">
          <p className="eyebrow">今日のひとこと</p>
          <h1>{warmMessages[messageIndex]}</h1>
          <p>
            応募する・しないも、進む・休むも、全部あなたの選択です。今日は自分にとって気持ちのよい一歩を選びましょう。
          </p>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => onNavigate('jobs')}>求人を整理する</button>
            <button className="secondary-button" onClick={() => setMessageIndex((messageIndex + 1) % warmMessages.length)}>別のひとこと</button>
          </div>
        </div>
        <div className="journey-panel">
          <span className="sprout" />
          <strong>{score}%</strong>
          <p>冒険の進み具合</p>
          <div className="progress-track"><span style={{ width: `${score}%` }} /></div>
          <small>結果ではなく、歩んだプロセスも進捗に含めています。</small>
        </div>
      </section>

      <section className="metric-row">
        <MetricCard label="求人リスト" value={jobs.length} note="集めた選択肢" />
        <MetricCard label="検討中" value={undecided.length} note="これから向き合う" />
        <MetricCard label="進行中" value={inProgress.length} note="応募・面接の途中" />
        <MetricCard label="内定" value={offers.length} note="手にした選択肢" />
      </section>

      <section className="soft-card timeline-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">近い予定</p>
            <h2>締切をやさしく先読み</h2>
          </div>
          <button className="text-button" onClick={() => onNavigate('add')}>求人を追加</button>
        </div>
        {upcoming.length ? (
          <div className="deadline-list">
            {upcoming.map((job) => (
              <article key={job.id} className="deadline-item">
                <span className="date-badge">{formatDate(job.deadline)}</span>
                <div>
                  <strong>{job.company}</strong>
                  <p>{job.title} · {decisionLabels[job.decision]}</p>
                </div>
                <span className={daysUntil(job.deadline) <= 5 ? 'urgent-chip' : 'calm-chip'}>
                  あと{daysUntil(job.deadline)}日
                </span>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty-copy">近い締切はありません。自分のペースで求人を集めていきましょう。</p>
        )}
      </section>

      <section className="soft-card timeline-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">最近の一歩</p>
            <h2>小さな前進を振り返る</h2>
          </div>
          <button className="text-button" onClick={() => onNavigate('analytics')}>分析を見る</button>
        </div>
        <div className="activity-list">
          {recentEvents.map((event) => (
            <article key={`${event.id}-${event.company}`} className="activity-item">
              <span className="activity-dot" />
              <div>
                <strong>{event.company}</strong>
                <p>{statusLabels[event.status]}{event.note ? ` — ${event.note}` : ''}</p>
                <small>{formatFullDate(event.date)} · {event.title}</small>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="soft-card encouragement-card">
        <p className="eyebrow">今週の進め方</p>
        <h2>1件整理するだけでも、十分な一歩です</h2>
        <div className="step-list">
          <span>気になる求人を1件メモする</span>
          <span>応募する/見送るを1件決める</span>
          <span>面接で感じた空気をひとこと残す</span>
        </div>
      </section>
    </div>
  );
}

function MetricCard({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function JobsView({
  jobs,
  onDecision,
  onStatus,
}: {
  jobs: Job[];
  onDecision: (id: string, decision: Decision) => void;
  onStatus: (id: string, status: ApplicationStatus, note: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [decision, setDecision] = useState<'all' | Decision>('all');
  const [status, setStatus] = useState<'all' | ApplicationStatus>('all');
  const [industry, setIndustry] = useState('all');
  const industryOptions = useMemo(() => [...new Set(jobs.map((job) => job.industry))], [jobs]);

  const filtered = jobs.filter((job) => {
    const text = `${job.company} ${job.title} ${job.location} ${job.description ?? ''} ${job.notes ?? ''}`.toLowerCase();
    return (
      text.includes(query.toLowerCase()) &&
      (decision === 'all' || job.decision === decision) &&
      (status === 'all' || job.status === status) &&
      (industry === 'all' || job.industry === industry)
    );
  });

  return (
    <div className="page-stack">
      <section className="soft-card list-heading-card">
        <div>
          <p className="eyebrow">求人リスト</p>
          <h1>選択肢を、気持ちに寄り添いながら整理</h1>
          <p>応募しない選択も、自分の人生を大切にする意思決定です。</p>
        </div>
        <div className="count-badge">{filtered.length} / {jobs.length}件</div>
      </section>

      <section className="filters soft-card">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="会社名・職種・メモで検索" />
        <select value={decision} onChange={(event) => setDecision(event.target.value as 'all' | Decision)}>
          <option value="all">すべての振り分け</option>
          <option value="undecided">検討中</option>
          <option value="apply">応募する</option>
          <option value="skip">見送り</option>
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value as 'all' | ApplicationStatus)}>
          <option value="all">すべての状況</option>
          {statusChoices.map((item) => <option key={item} value={item}>{statusLabels[item]}</option>)}
        </select>
        <select value={industry} onChange={(event) => setIndustry(event.target.value)}>
          <option value="all">すべての業界</option>
          {industryOptions.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </section>

      {filtered.length ? (
        <div className="job-list">
          {filtered.map((job) => (
            <JobCard key={`${job.id}-${job.status}-${job.decision}`} job={job} onDecision={onDecision} onStatus={onStatus} />
          ))}
        </div>
      ) : (
        <section className="soft-card empty-state">
          <span />
          <h2>条件に合う求人がありません</h2>
          <p>検索条件を変えるか、新しい求人を追加してみましょう。</p>
        </section>
      )}
    </div>
  );
}

function JobCard({
  job,
  onDecision,
  onStatus,
}: {
  job: Job;
  onDecision: (id: string, decision: Decision) => void;
  onStatus: (id: string, status: ApplicationStatus, note: string) => void;
}) {
  const [nextStatus, setNextStatus] = useState<ApplicationStatus>(job.status);
  const [note, setNote] = useState('');
  const deadlineDays = daysUntil(job.deadline);
  const furthestStatusIndex = Math.max(
    statusOrder.indexOf(job.status),
    ...job.history.map((event) => statusOrder.indexOf(event.status)),
    0,
  );
  const sortedHistory = [...job.history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const submitStatus = () => {
    onStatus(job.id, nextStatus, note);
    setNote('');
  };

  return (
    <article className={`job-card soft-card ${job.decision === 'skip' ? 'is-skipped' : ''}`}>
      <div className="job-main">
        <div className="job-title-row">
          <div>
            <p className="eyebrow">{job.industry}</p>
            <h2>{job.company}</h2>
            <h3>{job.title}</h3>
          </div>
          <div className="job-badges">
            <span className={`decision-badge decision-${job.decision}`}>{decisionLabels[job.decision]}</span>
            <span className="status-badge">{statusLabels[job.status]}</span>
          </div>
        </div>

        {job.description && <p className="job-description">{job.description}</p>}
        <div className="job-meta">
          <span>勤務地: {job.location || '未入力'}</span>
          {job.salary && <span>給与: {job.salary}</span>}
          <span className={deadlineDays <= 5 && deadlineDays >= 0 ? 'deadline-close' : ''}>
            締切 {formatDate(job.deadline)}{Number.isFinite(deadlineDays) && deadlineDays >= 0 ? `（あと${deadlineDays}日）` : ''}
          </span>
          {job.source && <span>出典: {job.source}</span>}
        </div>
        {job.url && <a href={job.url} target="_blank" rel="noreferrer" className="job-link">求人ページを開く</a>}
        {job.notes && <div className="memo-box">ひとことメモ: {job.notes}</div>}
      </div>

      <div className="job-actions-panel">
        <div className="mini-progress" aria-label="選考の進み具合">
          {statusOrder.slice(1).map((status, index) => (
            <span key={status} className={index < furthestStatusIndex ? 'done' : ''} />
          ))}
        </div>
        <div className="decision-actions">
          {(['undecided', 'apply', 'skip'] as Decision[]).map((item) => (
            <button
              key={item}
              className={job.decision === item ? 'selected' : ''}
              onClick={() => onDecision(job.id, item)}
            >
              {decisionLabels[item]}
            </button>
          ))}
        </div>
        <div className="status-editor">
          <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value as ApplicationStatus)}>
            {statusChoices.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
          </select>
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="状況メモ（任意）" />
          <button className="primary-button compact" onClick={submitStatus}>記録</button>
        </div>
        <details className="history-details">
          <summary>これまでの歩みを見る</summary>
          <div className="history-list">
            {sortedHistory.map((event) => (
              <div key={event.id} className="history-item">
                <span>{formatFullDate(event.date)}</span>
                <strong>{statusLabels[event.status]}</strong>
                {event.note && <p>{event.note}</p>}
              </div>
            ))}
          </div>
        </details>
      </div>
    </article>
  );
}

function AddJobsView({ onAdd, onDone }: { onAdd: (drafts: JobDraft[]) => number; onDone: () => void }) {
  const [draft, setDraft] = useState<JobDraft>({ ...emptyDraft });
  const [jsonInput, setJsonInput] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const updateDraft = (key: keyof JobDraft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const submitManual = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!draft.company.trim() || !draft.title.trim()) {
      setError('会社名と職種は必須です。');
      return;
    }
    onAdd([{ ...draft, company: draft.company.trim(), title: draft.title.trim() }]);
    setDraft({ ...emptyDraft });
    setNotice('求人を1件追加しました。');
  };

  const importJson = () => {
    setError('');
    setNotice('');
    try {
      const parsed = JSON.parse(jsonInput) as unknown;
      const items = Array.isArray(parsed) ? parsed : (parsed as { jobs?: unknown[] }).jobs;
      if (!Array.isArray(items)) throw new Error('JSON配列、または jobs 配列を持つJSONを入力してください。');

      const drafts = items.map((item, index) => {
        const value = item as Partial<JobDraft>;
        if (!value.company || !value.title) throw new Error(`${index + 1}件目に company または title がありません。`);
        return {
          company: String(value.company),
          title: String(value.title),
          industry: value.industry || 'その他',
          location: value.location || '',
          url: value.url || '',
          salary: value.salary || '',
          deadline: value.deadline || '',
          description: value.description || '',
          notes: value.notes || '',
          source: value.source || 'AIインポート',
        };
      });

      const count = onAdd(drafts);
      setJsonInput('');
      setNotice(`${count}件の求人を取り込みました。`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'JSONを読み取れませんでした。形式を確認してください。');
    }
  };

  return (
    <div className="page-stack two-column-page">
      <section className="soft-card form-card">
        <p className="eyebrow">手動で追加</p>
        <h1>気になった求人を1件ずつ育てる</h1>
        <form onSubmit={submitManual} className="job-form">
          <label>会社名 *<input value={draft.company} onChange={(event) => updateDraft('company', event.target.value)} /></label>
          <label>職種・ポジション *<input value={draft.title} onChange={(event) => updateDraft('title', event.target.value)} /></label>
          <label>業界
            <select value={draft.industry} onChange={(event) => updateDraft('industry', event.target.value)}>
              {industries.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>勤務地<input value={draft.location} onChange={(event) => updateDraft('location', event.target.value)} /></label>
          <label>求人URL<input value={draft.url} onChange={(event) => updateDraft('url', event.target.value)} /></label>
          <label>給与・年収<input value={draft.salary} onChange={(event) => updateDraft('salary', event.target.value)} /></label>
          <label>応募締切<input type="date" value={draft.deadline} onChange={(event) => updateDraft('deadline', event.target.value)} /></label>
          <label>情報源<input value={draft.source} onChange={(event) => updateDraft('source', event.target.value)} placeholder="AIリサーチ、求人媒体など" /></label>
          <label className="wide">仕事内容<textarea value={draft.description} onChange={(event) => updateDraft('description', event.target.value)} /></label>
          <label className="wide">自分用メモ<textarea value={draft.notes} onChange={(event) => updateDraft('notes', event.target.value)} placeholder="惹かれた点、確認したい点など" /></label>
          {error && <p className="form-error wide">{error}</p>}
          {notice && <p className="form-success wide">{notice}</p>}
          <div className="form-actions wide">
            <button className="primary-button" type="submit">求人リストに追加</button>
            <button className="secondary-button" type="button" onClick={onDone}>リストを見る</button>
          </div>
        </form>
      </section>

      <section className="soft-card form-card import-card">
        <p className="eyebrow">AIリサーチ結果を取り込む</p>
        <h1>いつものAIで集めた求人を、まとめて入力</h1>
        <p>
          AIプロンプト画面の文章を使うと、必要な項目をJSONで受け取れます。返ってきたJSONをここに貼り付けてください。
        </p>
        <textarea className="json-input" value={jsonInput} onChange={(event) => setJsonInput(event.target.value)} placeholder='[{"company":"会社名","title":"職種", ...}]' />
        <div className="form-actions">
          <button className="primary-button" onClick={importJson} disabled={!jsonInput.trim()}>JSONを取り込む</button>
          <button className="secondary-button" onClick={() => setJsonInput(sampleImportJson)}>例を入れる</button>
        </div>
      </section>
    </div>
  );
}

const sampleImportJson = `[
  {
    "company": "あおぞらワークス",
    "title": "プロダクトマネージャー",
    "industry": "IT・SaaS",
    "location": "東京 / リモート可",
    "url": "https://example.com/aozora",
    "salary": "500〜700万円",
    "deadline": "2027-01-15",
    "description": "利用者の課題を整理し、少人数チームで改善を進めるポジション。",
    "notes": "意思決定の速さとユーザーへの距離感が合いそう。",
    "source": "ChatGPTリサーチ"
  }
]`;

function AnalyticsView({ jobs }: { jobs: Job[] }) {
  const stats = useMemo(() => buildStats(jobs), [jobs]);
  const totals = stats.reduce(
    (sum, item) => ({
      total: sum.total + item.total,
      applied: sum.applied + item.applied,
      documentPassed: sum.documentPassed + item.documentPassed,
      interviewing: sum.interviewing + item.interviewing,
      offers: sum.offers + item.offers,
      rejected: sum.rejected + item.rejected,
    }),
    { total: 0, applied: 0, documentPassed: 0, interviewing: 0, offers: 0, rejected: 0 },
  );

  return (
    <div className="page-stack">
      <section className="soft-card list-heading-card">
        <div>
          <p className="eyebrow">分析</p>
          <h1>数字は評価ではなく、自分に合う環境を探す地図</h1>
          <p>通過率だけでなく、会話の心地よさや働く自分の想像も一緒に記録していくと精度が上がります。</p>
        </div>
      </section>

      <section className="funnel-card soft-card">
        <h2>全体の流れ</h2>
        <div className="funnel">
          <FunnelStep label="応募するに選んだ" value={totals.total} max={totals.total} />
          <FunnelStep label="応募済み" value={totals.applied} max={totals.total} />
          <FunnelStep label="書類通過" value={totals.documentPassed} max={totals.total} />
          <FunnelStep label="面接以降" value={totals.interviewing} max={totals.total} />
          <FunnelStep label="内定" value={totals.offers} max={totals.total} />
        </div>
      </section>

      {stats.length ? (
        <div className="analytics-grid">
          {stats.map((stat) => (
            <article key={stat.industry} className="soft-card industry-card">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">{stat.industry}</p>
                  <h2>{percent(stat.documentRate)} 書類通過</h2>
                </div>
                <span className="count-badge">{stat.applied}件応募</span>
              </div>
              <div className="rate-grid">
                <Rate label="書類" value={stat.documentRate} numerator={stat.documentPassed} denominator={stat.applied} />
                <Rate label="面接" value={stat.interviewRate} numerator={stat.interviewing} denominator={stat.applied} />
                <Rate label="内定" value={stat.offerRate} numerator={stat.offers} denominator={stat.applied} />
              </div>
              <p className="advice-box">{adviceFor(stat)}</p>
            </article>
          ))}
        </div>
      ) : (
        <section className="soft-card empty-state">
          <span />
          <h2>分析できる応募データがまだありません</h2>
          <p>求人を「応募する」に振り分けて状況を更新すると、ここに傾向とアドバイスが表示されます。</p>
        </section>
      )}
    </div>
  );
}

function FunnelStep({ label, value, max }: { label: string; value: number; max: number }) {
  const width = max ? Math.max(8, (value / max) * 100) : 8;
  return (
    <div className="funnel-step">
      <span>{label}</span>
      <div className="funnel-bar"><i style={{ width: `${width}%` }} /></div>
      <strong>{value}</strong>
    </div>
  );
}

function Rate({ label, value, numerator, denominator }: { label: string; value: number; numerator: number; denominator: number }) {
  return (
    <div className="rate-card">
      <span>{label}</span>
      <strong>{denominator ? percent(value) : '—'}</strong>
      <small>{numerator}/{denominator}</small>
    </div>
  );
}

function PromptView() {
  const [copied, setCopied] = useState(false);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(collectionPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('コピーして使ってください', collectionPrompt);
    }
  };

  return (
    <div className="page-stack two-column-page">
      <section className="soft-card prompt-card">
        <p className="eyebrow">AIプロンプト</p>
        <h1>いつものAIを、求人収集の相棒にする</h1>
        <p>
          このアプリでは求人を自動収集しません。あなたが日頃使っているAIに希望条件を伝え、その出力を取り込む形にすることで、自分の価値観に沿った選択肢を育てます。
        </p>
        <ol className="howto-list">
          <li>プロンプトをコピーする</li>
          <li>希望条件を埋めて、いつものAIに送る</li>
          <li>返ってきたJSONを「追加・取り込み」に貼る</li>
        </ol>
        <button className="primary-button" onClick={copyPrompt}>{copied ? 'コピーしました' : 'プロンプトをコピー'}</button>
      </section>
      <section className="soft-card prompt-preview-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">プレビュー</p>
            <h2>出力形式を指定したプロンプト</h2>
          </div>
        </div>
        <pre>{collectionPrompt}</pre>
      </section>
    </div>
  );
}
