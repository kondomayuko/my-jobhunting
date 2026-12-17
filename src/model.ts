// 求人1件の形と、状況の進め方。通過率は history から計算するので、stage だけを直接書き換えず moveTo を使う。

export type Stage = 'inbox' | 'passed' | 'todo' | 'applied' | 'interview' | 'offer' | 'accepted' | 'rejected' | 'declined';
export type Fit = 'recommend' | 'stretch' | 'look';
export type Step = { stage: Stage; round?: number; on: string };

export type Job = {
  id: string;
  company: string;
  role: string;
  industry: string;
  jobType: string;
  url: string;
  location: string;
  source: string;
  posted: string;
  deadline: string;
  fit: Fit;
  note: string;
  memo: string;
  nextAction: string;
  nextDate: string;
  stage: Stage;
  round: number;
  history: Step[];
  createdAt: number;
  updatedAt: number;
  sample?: boolean;
  deleted?: boolean;
};

export const STAGES: Stage[] = ['inbox', 'passed', 'todo', 'applied', 'interview', 'offer', 'accepted', 'rejected', 'declined'];
export const STAGE_LABEL: Record<Stage, string> = {
  inbox: '未振り分け', passed: '応募しない', todo: '応募準備中', applied: '応募済み', interview: '面接',
  offer: '内定', accepted: 'ここに決めた', rejected: 'お見送り', declined: '辞退',
};
export const FIT_LABEL: Record<Fit, string> = { recommend: 'おすすめ', stretch: '背伸び', look: '要確認' };

export type Kind = 'decide' | 'applied' | 'interview' | 'result';
export const KINDS: Kind[] = ['decide', 'applied', 'interview', 'result'];
export const KIND_LABEL: Record<Kind, string> = { decide: '決める', applied: '応募', interview: '面接', result: '結果' };

/** 分類の2つ。industry はどの市場の会社か、jobType は自分がする仕事 */
export const LIST_KEYS = ['industry', 'jobType'] as const;
export type ListKey = (typeof LIST_KEYS)[number];
export const LIST_LABEL: Record<ListKey, string> = { industry: '業界', jobType: '職種' };
export const LIST_MAX = 60;
export const LIST_HINT: Record<ListKey, string> = { industry: 'どの市場の会社か', jobType: '自分がそこでする仕事' };
/** 選ぶときの候補。利用者がマイ設定で編集でき、AI用のプロンプトにも入る */
export type Lists = Record<ListKey, string[]>;
export const DEFAULT_LISTS: Lists = {
  industry: [
    'IT・ソフトウェア', 'AI・先端技術', 'コンサルティング', '金融・保険', 'メーカー', '商社', '広告・メディア', 'エンタメ・ゲーム',
    '小売・EC', '医療・ヘルスケア', '教育', '人材', '不動産・建設', '物流・運輸', '飲食・宿泊・観光', 'エネルギー・環境',
    '官公庁・国際機関', 'NPO・NGO', 'その他',
  ],
  jobType: [
    '営業', '事業開発', '企画・マーケティング', 'カスタマーサクセス', 'エンジニア', 'データ・研究', 'デザイン・クリエイティブ', 'プロダクト・PM',
    'コンサルタント', '人事', '経理・財務', '法務・総務', '事務', '販売・サービス', '医療・福祉', '教育', 'その他',
  ],
};
/** 全角と半角、前後の空白のちがいは、同じ名前とみなす */
export const sameName = (a: string, b: string) => a.normalize('NFKC').trim().toLowerCase() === b.normalize('NFKC').trim().toLowerCase();
export function tidyList(x: unknown): string[] {
  const out: string[] = [];
  for (const v of Array.isArray(x) ? x : []) {
    const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    if (s && !out.some(o => sameName(o, s))) out.push(s);
  }
  return out.slice(0, LIST_MAX);
}
/** 読めないものや空の候補は、はじめの候補に戻す */
export function normalizeLists(x: unknown): Lists {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Lists>;
  const one = (k: ListKey) => { const l = tidyList(o[k]); return l.length ? l : DEFAULT_LISTS[k]; };
  return { industry: one('industry'), jobType: one('jobType') };
}
/** AIの書き方のゆれを候補にそろえる（「IT」→「IT・ソフトウェア」）。ひとつに決まらなければ、そのまま返す */
export function matchList(value: string, list: string[]): string {
  const loose = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const exact = list.find(x => sameName(x, value));
  if (exact || !loose(value)) return exact ?? value;
  const near = list.filter(x => loose(x) === loose(value));
  if (near.length === 1) return near[0];
  const part = list.filter(x => x.split(/[・\/／]/).some(w => loose(w) === loose(value)));
  return part.length === 1 ? part[0] : value;
}

export const isResult = (s: Stage) => s === 'offer' || s === 'accepted' || s === 'rejected' || s === 'declined';
export const inPipeline = (s: Stage) => s !== 'inbox' && s !== 'passed';
export const kindOf = (s: Stage): Kind => (s === 'applied' ? 'applied' : s === 'interview' ? 'interview' : isResult(s) ? 'result' : 'decide');

export function stageText(j: Pick<Job, 'stage' | 'round'>): string {
  return j.stage === 'interview' ? roundText(j.round) : STAGE_LABEL[j.stage];
}
export const roundText = (r: number) => ['', '一次', '二次', '三次', '四次', '五次'][r] ? `${['', '一次', '二次', '三次', '四次', '五次'][r]}面接` : `${r}回目の面接`;

// 日付は端末の暦の YYYY-MM-DD
export function dateStr(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
}
export function shortDate(s: string): string {
  if (!isDate(s)) return '';
  const [y, m, d] = s.split('-').map(Number);
  const w = '日月火水木金土'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y === new Date().getFullYear() ? '' : y + '/'}${m}/${d}（${w}）`;
}

function rank(stage: Stage, round = 1): number {
  switch (stage) {
    case 'inbox': return -1;
    case 'passed': case 'todo': return 0;
    case 'applied': return 1;
    case 'interview': return 1 + round;
    case 'offer': return 90;
    default: return 100;
  }
}

/** 状況を変える。前に戻したときは、その先の記録を消す。飛ばした段階は同じ日で補う。 */
export function moveTo(job: Job, stage: Stage, round = 1, on = dateStr()): Job {
  const r = stage === 'interview' ? Math.max(1, Math.min(20, Math.floor(round) || 1)) : 0;
  const base = { ...job, stage, round: r, nextAction: '', nextDate: '' };
  if (stage === 'inbox') return { ...base, history: [] };
  const target = rank(stage, r);
  const history = job.history.filter(h => rank(h.stage, h.round) < target && h.stage !== 'passed');
  const add = (s: Stage, rr?: number) => history.push(rr ? { stage: s, round: rr, on } : { stage: s, on });
  if (target > 0 && !history.some(h => h.stage === 'todo')) history.unshift({ stage: 'todo', on: history[0]?.on || on });
  if (target > 1 && !history.some(h => h.stage === 'applied')) add('applied');
  if (stage === 'interview') for (let i = 1; i < r; i++) if (!history.some(h => h.stage === 'interview' && h.round === i)) add('interview', i);
  if (stage === 'accepted' && !history.some(h => h.stage === 'offer')) add('offer');
  add(stage, r || undefined);
  history.sort((a, b) => rank(a.stage, a.round) - rank(b.stage, b.round));
  return { ...base, history };
}

export function newJob(p: Partial<Job> = {}): Job {
  const now = Date.now();
  return {
    id: crypto.randomUUID(), company: '', role: '', industry: '', jobType: '', url: '', location: '', source: '', posted: '', deadline: '',
    fit: 'look', note: '', memo: '', nextAction: '', nextDate: '', stage: 'inbox', round: 0, history: [], createdAt: now, updatedAt: now, ...p,
  };
}

export function safeUrl(u: string): string {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
  } catch { return ''; }
}

/** 保存先やバックアップから読んだものを、必ず正しい形にそろえる。読めなければ null。 */
export function normalizeJob(x: unknown): Job | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(o.id)) return null;
  const t = (k: string, max = 300) => (typeof o[k] === 'string' ? (o[k] as string).slice(0, max) : '');
  const d = (k: string) => (isDate(o[k]) ? (o[k] as string) : '');
  const n = (k: string) => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : 0);
  const stage = STAGES.includes(o.stage as Stage) ? (o.stage as Stage) : 'inbox';
  const history = (Array.isArray(o.history) ? o.history : []).slice(0, 40).flatMap((h): Step[] => {
    if (!h || !STAGES.includes(h.stage) || h.stage === 'inbox') return [];
    const s: Step = { stage: h.stage, on: isDate(h.on) ? h.on : '' };
    if (h.stage === 'interview') s.round = Math.max(1, Math.min(20, Math.floor(Number(h.round)) || 1));
    return [s];
  });
  const job: Job = {
    id: o.id, company: t('company'), role: t('role'), industry: t('industry', 60), jobType: t('jobType', 60), url: safeUrl(t('url', 2000)),
    location: t('location'), source: t('source', 60), posted: d('posted'), deadline: d('deadline'),
    fit: o.fit === 'recommend' || o.fit === 'stretch' ? o.fit : 'look', note: t('note', 1000), memo: t('memo', 4000),
    nextAction: t('nextAction', 200), nextDate: d('nextDate'), stage, round: stage === 'interview' ? Math.max(1, Math.min(20, Math.floor(n('round')) || 1)) : 0, history,
    createdAt: n('createdAt'), updatedAt: n('updatedAt'),
  };
  if (o.sample === true) job.sample = true;
  if (o.deleted === true) job.deleted = true;
  return job;
}
