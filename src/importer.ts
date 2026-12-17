import { type Fit, type Job, type Lists, DEFAULT_LISTS, dateStr, isDate, matchList, newJob, safeUrl } from './model';

/** いつものAIに渡す文章。分類の候補は、利用者がマイ設定で編集したものを入れる */
export function collectPrompt(lists: Lists): string {
  const names = (l: string[]) => l.map(x => `  - ${x}`).join('\n');
  const eg = (l: string[], want: string) => JSON.stringify(l.includes(want) ? want : l[0]);
  return `求人を探した結果は、最後に必ず次の形式でまとめてください。私の就活アプリ「My就活」に貼り付けて取り込むためです。

【形式】
JSON の配列を、1つのコードブロックに入れて出してください。1件につき、次の11項目を書きます。
- company：会社名
- role：職種名（求人票の表記のまま。訳さない）
- industry：業界。どの市場・分野の会社か。下の候補から1つ
- jobType：職種。入社した人がする仕事。下の候補から1つ
- location：勤務地と働き方（例：東京・週3出社）
- url：その求人票のページのリンク。会社の採用ページを優先し、検索結果や求人一覧のページは使わない
- fit："recommend"（応募を勧める）、"stretch"（背伸び）、"look"（判断材料が足りない）のどれか
- posted：掲載日（YYYY-MM-DD）
- deadline：応募の締め切り（YYYY-MM-DD）
- note：日本語で1〜3文。私に合う点と、足りない点
- source：見つけたサイトの名前

【業界と職種の決め方】
industry と jobType は、応募の傾向を分析するために使います。2つとも必ず入れ、空欄にしないでください。
- 候補の文字を、一字も変えずにそのまま使う。略したり、言いかえたり、2つ以上並べたりしない
- 業界は会社について、職種は入社した人がする仕事について答える。会社の業界を、職種に引きずられて決めない
  （例：メーカーの社内エンジニアなら、業界はメーカー、職種はエンジニアにあたるもの）
- 求人票だけで分からなければ、会社の公式サイトで事業内容を確かめて決める
- 迷ったら、その会社の売上の中心や、その仕事の中心に近いものを選ぶ
- 近いものがひとつもないときだけ "その他" と書く

industry（業界）の候補：
${names(lists.industry)}

jobType（職種）の候補：
${names(lists.jobType)}

【守ること】
- 求人票のページを実際に開いて、募集中だと確かめたものだけを入れる
- 業界と職種のほかに分からない項目があれば "" にする。リンク、掲載日、締め切りを推測で書かない
- コードブロックの中に、出典の印、コメント、説明を入れない
- 該当がなければ [] だけを出す
- 出す前に全件を見直し、industry と jobType が両方とも入っていて、候補の文字と同じか確かめる

【例】
\`\`\`json
[
  {
    "company": "サンプル株式会社",
    "role": "パートナーセールス",
    "industry": ${eg(lists.industry, 'IT・ソフトウェア')},
    "jobType": ${eg(lists.jobType, '営業')},
    "location": "東京・週3出社",
    "url": "https://example.com/jobs/123",
    "fit": "stretch",
    "posted": "2026-01-15",
    "deadline": "",
    "note": "提携先を開拓する仕事。立ち上げの経験は合うが、大企業との取引実績が足りない。",
    "source": "会社の採用ページ"
  }
]
\`\`\``;
}

// 文字のゆれを直す（出典の印、[文字](リンク) の形など）
function text(v: unknown, max: number): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  return String(v).replace(/:contentReference\[[^\]]*\](\{[^}]*\})?/g, '').replace(/【[^】]*†[^】]*】/g, '').replace(/[-]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, max);
}
function url(v: unknown): string {
  const s = text(v, 2000);
  const m = s.match(/\]\((https?:\/\/[^\s)]+)\)/) || s.match(/https?:\/\/[^\s<>"\]]+/);
  const u = m && safeUrl(m[1] || m[0]);
  if (!u) return '';
  const x = new URL(u);
  for (const k of [...x.searchParams.keys()]) if (/^utm_/i.test(k)) x.searchParams.delete(k);
  return x.href;
}
function date(v: unknown): string {
  const m = text(v, 40).match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (!m) return '';
  const s = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return isDate(s) ? s : '';
}
function fit(v: unknown): Fit {
  const s = text(v, 60).toLowerCase();
  if (/stretch|背伸び|挑戦/.test(s)) return 'stretch';
  if (/勧めない|not/.test(s)) return 'look';
  if (/recommend|おすすめ|お勧め|勧める/.test(s)) return 'recommend';
  return 'look';
}

// AI が項目名を日本語や別名にしても読めるようにする
const KEYS: Record<string, string[]> = {
  company: ['company', '会社名', '企業名', '会社'], role: ['role', 'title', 'position', '職種名', 'ポジション', '求人名'],
  industry: ['industry', 'field', '業界', '業種'], jobType: ['jobType', 'job_type', '職種', '職種の分類'], location: ['location', '勤務地'],
  url: ['url', 'link', 'リンク'], fit: ['fit', 'verdict', 'おすすめ度'], posted: ['posted', '掲載日'], deadline: ['deadline', '締め切り', '締切'],
  note: ['note', 'メモ', '備考'], source: ['source', '出典', '情報源'],
};
type Raw = Record<string, unknown>;
const get = (o: Raw, k: string) => { for (const n of KEYS[k]) if (o[n] !== undefined && o[n] !== null && o[n] !== '') return o[n]; return ''; };

/** 貼り付けた文から {…} を拾う。前後に文章があっても、最後の1件が途中で切れていても、読めるものは読む。 */
export function readPasted(src: string): { found: Raw[]; broken: number } {
  const found: Raw[] = [];
  let broken = 0;
  const isJob = (o: Raw) => !!(get(o, 'company') || get(o, 'role'));
  const parse = (s: string): unknown => {
    const q = s.replace(/[“”]/g, '"');
    for (const t of [s, q, q.replace(/,\s*([}\]])/g, '$1').replace(/[\r\n\t]+/g, ' ')]) { try { return JSON.parse(t); } catch { /* 次の読み方へ */ } }
    return null;
  };
  const collect = (o: unknown) => {
    if (!o || typeof o !== 'object') return;
    if (!Array.isArray(o) && isJob(o as Raw)) found.push(o as Raw);
    else Object.values(o).forEach(collect);
  };
  let i = 0;
  while ((i = src.indexOf('{', i)) !== -1) {
    let depth = 0, inStr = false, end = -1;
    for (let k = i; k < src.length; k++) {
      const c = src[k];
      if (inStr) { if (c === '\\') k++; else if (c === '"') inStr = false; }
      else if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) { end = k; break; }
    }
    const o = end < 0 ? null : parse(src.slice(i, end + 1));
    if (o) { collect(o); i = end + 1; continue; }
    const next = src.indexOf('{', i + 1);
    if (/["“”](company|role|会社名|職種名)["“”]\s*:/.test(src.slice(i, next < 0 ? src.length : next))) broken++;
    i++;
  }
  return { found, broken };
}

const nameKey = (s: string) => s.normalize('NFKC').toLowerCase().replace(/株式会社|合同会社|\(株\)|\b(inc|ltd|llc|corp|corporation|co|kk|gmbh)\b\.?/g, '').replace(/[^\p{L}\p{N}]/gu, '');
function urlKey(u: string): string {
  const h = safeUrl(u);
  if (!h) return '';
  const x = new URL(h);
  for (const k of [...x.searchParams.keys()]) if (/^(utm_|ref$|source$|src$)/i.test(k)) x.searchParams.delete(k);
  // パスや検索条件は大文字小文字で別の求人になるサイトがあるので、そのまま比べる
  return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/(application|apply)?\/?$/, '') + x.search;
}

export type Pick = { job: Job; kind: 'new' | 'near' | 'dup'; why: string; on: boolean };

function compare(c: Job, list: Job[]): { kind: Pick['kind']; why: string } {
  let near = '';
  for (const j of list) {
    const sameCo = nameKey(j.company) === nameKey(c.company) && !!nameKey(c.company);
    const a = nameKey(j.role), b = nameKey(c.role);
    const sameRole = a === b && !!a;
    const like = sameRole || (Math.min(a.length, b.length) >= 6 && (a.includes(b) || b.includes(a)));
    const sameUrl = !!urlKey(c.url) && urlKey(j.url) === urlKey(c.url);
    if ((sameCo && sameRole && (sameUrl || !c.url || !j.url || c.location === j.location)) || (sameCo && sameUrl && like)) return { kind: 'dup', why: 'もう入っています' };
    if (!near && sameUrl) near = `同じリンクの求人があります：${j.company}`;
    if (!near && sameCo && like) near = `似た求人があります：${j.role}`;
  }
  return near ? { kind: 'near', why: near } : { kind: 'new', why: '' };
}

export function buildPicks(src: string, existing: Job[], today = dateStr(), lists: Lists = DEFAULT_LISTS): { picks: Pick[]; bad: number; empty: boolean } {
  const { found, broken } = readPasted(src);
  const picks: Pick[] = [];
  let bad = broken;
  for (const o of found) {
    const company = text(get(o, 'company'), 200), role = text(get(o, 'role'), 300);
    if (!company || !role) { bad++; continue; }
    const job = newJob({
      company, role, industry: matchList(text(get(o, 'industry'), 60), lists.industry), jobType: matchList(text(get(o, 'jobType'), 60), lists.jobType), location: text(get(o, 'location'), 200), url: url(get(o, 'url')),
      fit: fit(get(o, 'fit')), posted: date(get(o, 'posted')), deadline: date(get(o, 'deadline')), note: text(get(o, 'note'), 1000), source: text(get(o, 'source'), 60) || 'AI',
    });
    const r = compare(job, [...existing, ...picks.map(p => p.job)]);
    if (r.kind === 'new' && job.deadline && job.deadline < today) { r.kind = 'near'; r.why = '締め切りが過ぎています'; }
    picks.push({ job, ...r, on: r.kind === 'new' });
  }
  return { picks, bad, empty: !found.length && /\[\s*\]/.test(src) };
}
