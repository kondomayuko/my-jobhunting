import { growth } from './pets';
import { type Kind, type Job, type ListKey, dateStr, daysBetween, inPipeline, isResult, kindOf, roundText, shortDate, stageText } from './model';

// ---- これまでの一歩 ----
/** できごとごとの歩幅。振り分けは小さく、応募・面接・結果ほど大きく進む（結果はどれも同じ。お見送りも大事な一歩） */
export const STRIDE: Record<Kind, number> = { decide: 1, applied: 2, interview: 3, result: 3 };
export type StepMark = { kind: Kind; key: string; size: number; on: string };
export function stepsOf(jobs: Job[]): StepMark[] {
  const all = jobs.flatMap(j => j.history.map((h, i) => ({ kind: kindOf(h.stage), key: `${j.id}:${h.stage}${h.round ?? ''}`, on: h.on, c: j.createdAt, i })));
  return all.sort((a, b) => a.on.localeCompare(b.on) || a.c - b.c || a.i - b.i).map(({ kind, key, on }) => ({ kind, key, on, size: STRIDE[kind] }));
}
/** 最後のゴールは、内定が出たとき（内定のまま、またはそこに決めた） */
export const reachedGoal = (jobs: Job[]) => jobs.some(j => j.stage === 'offer' || j.stage === 'accepted');
/** 相棒の育ちぐあい。歩数で育ち、ゴールに着いたら大人になる */
export const petStage = (jobs: Job[]) => (reachedGoal(jobs) ? 2 : growth(distance(stepsOf(jobs))));
/** 歩いた歩数の合計 */
export const distance = (marks: StepMark[]) => marks.reduce((n, m) => n + m.size, 0);

// ---- 通過率 ----
// 書類: 結果が出たものだけを分母にする（返事待ち・途中辞退は入れない）
// 面接: 1回ごとに数える。次の面接か内定に進めば通過、お見送りなら不通過
export type Rate = { pass: number; total: number };
export type Row = { name: string; sent: number; waiting: number; offers: number; paper: Rate; interview: Rate };
export const pct = (r: Rate) => (r.total ? Math.round((r.pass / r.total) * 100) : null);

export function rateRow(name: string, jobs: Job[]): Row {
  const row: Row = { name, sent: 0, waiting: 0, offers: 0, paper: { pass: 0, total: 0 }, interview: { pass: 0, total: 0 } };
  for (const j of jobs) {
    if (!j.history.some(h => h.stage === 'applied')) continue;
    row.sent++;
    const offer = j.history.some(h => h.stage === 'offer');
    const rounds = j.history.filter(h => h.stage === 'interview').length;
    if (offer) row.offers++;
    if (!isResult(j.stage)) row.waiting++;
    if (rounds || offer) { row.paper.pass++; row.paper.total++; }
    else if (j.stage === 'rejected') row.paper.total++;
    if (rounds) {
      const passed = offer ? rounds : rounds - 1;
      row.interview.pass += passed;
      row.interview.total += passed + (j.stage === 'rejected' && !offer ? 1 : 0);
    }
  }
  return row;
}
export function groupRows(jobs: Job[], key: ListKey): Row[] {
  const g = new Map<string, Job[]>();
  for (const j of jobs) {
    const k = j[key].normalize('NFKC').trim() || '未設定';
    g.set(k, [...(g.get(k) ?? []), j]);
  }
  return [...g].map(([k, v]) => rateRow(k, v)).filter(r => r.sent).sort((a, b) => b.sent - a.sent || a.name.localeCompare(b.name, 'ja'));
}

/** 応募してから最後に動いた日 */
const lastOn = (j: Job) => j.history.reduce((m, h) => (h.on > m ? h.on : m), '');
export const waitingDays = (j: Job, today = dateStr()) => (lastOn(j) ? daysBetween(lastOn(j), today) : 0);

// ---- アドバイス（この端末の中だけで計算。どこにも送らない）----
export type Advice = { title: string; body: string };
export function adviceOf(jobs: Job[], today = dateStr()): Advice[] {
  const all = rateRow('全体', jobs);
  const out: Advice[] = [];
  const say = (title: string, body: string) => out.push({ title, body });
  const paper = pct(all.paper), itv = pct(all.interview);

  if (!all.sent) {
    say('最初の1社を選ぶところから', '応募の記録がたまると、業界ごとの傾向が見えてきます。まずは気になる求人をひとつ「応募する」に入れてみましょう。');
    return out;
  }
  if (all.paper.total < 5) say('傾向が見えるまで、もう少し', `書類の結果が出たのは${all.paper.total}社です。5社を超えると、通りやすい業界の手がかりが出てきます。今の数字で一喜一憂しなくて大丈夫です。`);
  if (paper !== null && all.paper.total >= 5) {
    if (paper < 25) say('書類の出し方を見直すタイミング', `書類は${all.paper.total}社中${all.paper.pass}社で通過しています。応募数を増やす前に、次の1社だけ、求人票の言葉に合わせて職務経歴の冒頭3行を書き直してみましょう。`);
    else if (paper >= 50) say('書類は強みになっています', `書類は${all.paper.total}社中${all.paper.pass}社で通過しています。書き方の軸はこのままで、空いた時間を面接の準備に回せます。`);
  }
  const inds = groupRows(jobs, 'industry').filter(r => r.name !== '未設定' && r.paper.total >= 3);
  if (paper !== null && inds.length) {
    const best = [...inds].sort((a, b) => pct(b.paper)! - pct(a.paper)!)[0];
    const worst = [...inds].sort((a, b) => pct(a.paper)! - pct(b.paper)!)[0];
    if (pct(best.paper)! >= paper + 15) say(`「${best.name}」と相性がよさそう`, `書類は${best.paper.total}社中${best.paper.pass}社で通過し、全体より高めです。似た求人をもう少し足してみる価値があります。`);
    if (worst !== best && pct(worst.paper)! <= paper - 20) say(`「${worst.name}」は伝え方を変えてみる`, `書類は${worst.paper.total}社中${worst.paper.pass}社の通過です。志望度が高いなら、その業界の人に伝わる言葉に経験を言いかえてみましょう。高くないなら、数を絞るのも自分らしい選択です。`);
  }
  if (itv !== null && all.interview.total >= 3) {
    if (itv < 40) {
      const lost = new Map<number, number>();
      for (const j of jobs) if (j.stage === 'rejected') { const r = j.history.filter(h => h.stage === 'interview').length; if (r) lost.set(r, (lost.get(r) ?? 0) + 1); }
      const top = [...lost].sort((a, b) => b[1] - a[1])[0];
      say('面接は、話す練習がいちばん効く段階', `面接は${all.interview.total}回中${all.interview.pass}回の通過です。${top ? `とくに${roundText(top[0])}で止まることが多いようです。` : ''}聞かれた質問をメモに残し、答えを1分で話す練習をしてみましょう。`);
    } else if (itv >= 60) say('面接でしっかり伝わっています', `面接は${all.interview.total}回中${all.interview.pass}回の通過です。会えれば伝わる人なので、書類を通る数を増やすと結果につながりやすくなります。`);
  }
  const slow = jobs.filter(j => j.stage === 'applied' && waitingDays(j, today) >= 14);
  if (slow.length) say('返事を待っている応募があります', `${slow[0].company}${slow.length > 1 ? `など${slow.length}社` : ''}は、応募から2週間以上たっています。状況を問い合わせるか、区切りをつけて次へ進むか、決めると気持ちが軽くなります。`);
  const prep = jobs.filter(j => j.stage === 'todo').length;
  if (prep >= 4) say('準備中がたまってきました', `準備中が${prep}社あります。締め切りが近い1社だけ選んで、今日はそれだけ進めましょう。`);
  return out.slice(0, 5);
}

// ---- 今日の一歩 ----
export type Todo = { key: string; title: string; detail: string; action: string; kind: Kind; jobId?: string; go?: 'list' | 'add' };
export const dayText = (n: number) => (n === 0 ? '今日' : n === 1 ? '明日' : n > 0 ? `あと${n}日` : `${-n}日前`);

export function todaySteps(jobs: Job[], today = dateStr()): Todo[] {
  const out: Todo[] = [];
  const left = (d: string) => daysBetween(today, d);
  const live = jobs.filter(j => inPipeline(j.stage) && !isResult(j.stage));
  for (const j of live.filter(j => j.nextDate && left(j.nextDate) >= 0 && left(j.nextDate) <= 7).sort((a, b) => a.nextDate.localeCompare(b.nextDate)))
    out.push({ key: 'next' + j.id, jobId: j.id, kind: kindOf(j.stage), title: `${j.company}：${j.nextAction || (j.stage === 'interview' ? stageText(j) + 'の準備' : '次の予定')}`, detail: `${shortDate(j.nextDate)}・${dayText(left(j.nextDate))}`, action: '開く' });
  const todo = jobs.filter(j => j.stage === 'todo').sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9'));
  for (const j of todo.filter(j => j.deadline && left(j.deadline) >= 0 && left(j.deadline) <= 7))
    out.push({ key: 'dl' + j.id, jobId: j.id, kind: 'applied', title: `${j.company}に応募する`, detail: `締め切り ${shortDate(j.deadline)}・${dayText(left(j.deadline))}`, action: '開く' });
  for (const j of live.filter(j => j.stage === 'interview' && j.nextDate && left(j.nextDate) < 0))
    out.push({ key: 'how' + j.id, jobId: j.id, kind: 'interview', title: `${j.company}の${stageText(j)}、おつかれさまでした`, detail: '結果や感想を残しておきましょう', action: '記録する' });
  const inbox = jobs.filter(j => j.stage === 'inbox').length;
  if (inbox) out.push({ key: 'inbox', go: 'list', kind: 'decide', title: inbox > 5 ? '求人を5件だけ振り分ける' : `求人を${inbox}件振り分ける`, detail: `未振り分けが${inbox}件あります。直感で大丈夫です`, action: '振り分ける' });
  for (const j of todo) if (!out.some(o => o.jobId === j.id)) out.push({ key: 'do' + j.id, jobId: j.id, kind: 'applied', title: `${j.company}の応募準備を進める`, detail: j.deadline ? `締め切り ${shortDate(j.deadline)}${left(j.deadline) < 0 ? '・過ぎています' : ''}` : '締め切りなし。自分のペースで', action: '開く' });
  for (const j of jobs.filter(j => j.stage === 'applied' && waitingDays(j, today) >= 14))
    out.push({ key: 'wait' + j.id, jobId: j.id, kind: 'applied', title: `${j.company}の返事を確かめる`, detail: `応募から${waitingDays(j, today)}日たちました`, action: '開く' });
  if (!out.length) out.push({ key: 'add', go: 'add', kind: 'decide', title: '気になる求人をひとつ入れる', detail: 'いつものAIで集めた求人も、まとめて入れられます', action: '入れる' });
  return out.slice(0, 3);
}

// ---- 節目 ----
export type Milestone = { label: string; done: boolean; now: number; goal: number; kind: Kind };
export function milestones(jobs: Job[]): Milestone[] {
  const has = (f: (j: Job) => boolean) => jobs.filter(f).length;
  const decided = has(j => j.history.length > 0);
  const sent = has(j => j.history.some(h => h.stage === 'applied'));
  const itv = jobs.reduce((n, j) => n + j.history.filter(h => h.stage === 'interview').length, 0);
  const offer = has(j => j.history.some(h => h.stage === 'offer'));
  const m = (label: string, kind: Kind, now: number, goal: number): Milestone => ({ label, kind, now: Math.min(now, goal), goal, done: now >= goal });
  return [
    m('はじめて自分で決めた', 'decide', decided, 1), m('はじめての応募', 'applied', sent, 1), m('5社に応募', 'applied', sent, 5), m('はじめての面接', 'interview', itv, 1),
    m('10社に応募', 'applied', sent, 10), m('面接5回', 'interview', itv, 5), m('はじめての内定', 'result', offer, 1), m('ここに決めた', 'result', has(j => j.stage === 'accepted'), 1),
  ];
}

// ---- 自分のAIに相談するためのまとめ（会社名は入れない）----
export function consultPrompt(jobs: Job[]): string {
  const line = (r: Row) => `- ${r.name}：応募${r.sent}社、書類 ${r.paper.pass}/${r.paper.total}通過、面接 ${r.interview.pass}/${r.interview.total}通過、内定${r.offers}社、選考中${r.waiting}社`;
  return `あなたは、私の気持ちと数字の両方を見てくれるキャリアの相談相手です。下の就職活動の記録を見て、アドバイスをください。

【数え方】
- 書類は、結果が出たものだけを分母にしています（返事待ちは含みません）。
- 面接は、1回ごとに数えています。

【全体】
${line(rateRow('全体', jobs))}

【業界ごと】
${groupRows(jobs, 'industry').map(line).join('\n') || '- まだ記録がありません'}

【職種ごと】
${groupRows(jobs, 'jobType').map(line).join('\n') || '- まだ記録がありません'}

【お願い】
1. この数字から言えることと、件数が少なくてまだ言えないことを分けてください。
2. うまくいっている点を先に教えてください。
3. 今週できる小さな一歩を、3つまで提案してください。
4. 足りない情報があれば、決めつけずに私に質問してください。`;
}
