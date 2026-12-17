import { useState } from 'react';
import type { Act } from '../App';
import { KindIcon, Trail } from '../Pixels';
import { advance } from '../dialogs';
import { type Kind, dateStr, daysBetween, isResult, type Job, kindOf, shortDate, stageText } from '../model';
import { dayText } from '../stats';

const COLS: { key: Kind; label: string; has: (j: Job) => boolean; empty: string }[] = [
  { key: 'decide', label: '応募準備中', has: j => j.stage === 'todo', empty: '「応募する」に入れた求人がここに並びます' },
  { key: 'applied', label: '応募済み', has: j => j.stage === 'applied', empty: '応募したら、ここで返事を待ちます' },
  { key: 'interview', label: '面接', has: j => j.stage === 'interview', empty: '書類を通過した会社がここに来ます' },
  { key: 'result', label: '結果', has: j => isResult(j.stage), empty: '結果が出た会社がここに残ります' },
];
const good = (j: Job) => (j.stage === 'accepted' ? 0 : j.stage === 'offer' ? 1 : 2);
const sort = (a: Job, b: Job) => good(a) - good(b) || (a.nextDate || a.deadline || '9').localeCompare(b.nextDate || b.deadline || '9') || b.updatedAt - a.updatedAt;

export default function Board({ jobs, act }: { jobs: Job[]; act: Act }) {
  // スマホでは1列ずつ見せる。最初は、求人が入っている列から
  const [col, setCol] = useState<Kind>(() => COLS.find(c => jobs.some(c.has))?.key ?? 'decide');
  return (
    <>
      <div className="page-head"><h1>応募ボード</h1><p className="muted">動きがあったら、ひとつ先へ。どの会社がどこにいるか、ここで見渡せます。</p></div>
      <div className="seg board-seg">{COLS.map(c => <button type="button" key={c.key} aria-pressed={col === c.key} onClick={() => setCol(c.key)}>{c.label}<b>{jobs.filter(c.has).length}</b></button>)}</div>
      <div className="board">
        {COLS.map(c => {
          const list = jobs.filter(c.has).sort(sort);
          return (
            <section key={c.key} className={col === c.key ? 'col on' : 'col'} aria-label={c.label}>
              <h2><KindIcon tone={c.key} name={c.key === 'decide' ? 'pencil' : undefined} size={24} />{c.label}<b>{list.length}</b></h2>
              {!list.length && <p className="col-empty">{c.empty}</p>}
              {list.map(j => <Card key={j.id} j={j} act={act} />)}
            </section>
          );
        })}
      </div>
    </>
  );
}

function Card({ j, act }: { j: Job; act: Act }) {
  const today = dateStr(), done = isResult(j.stage);
  const when = done ? '' : j.nextDate ? `${shortDate(j.nextDate)}・${dayText(daysBetween(today, j.nextDate))}` : j.stage === 'todo' && j.deadline ? `締め切り ${shortDate(j.deadline)}` : '';
  const applied = j.history.find(h => h.stage === 'applied')?.on;
  return (
    <article className="card">
      <button type="button" className="job-main" onClick={() => act.open({ kind: 'job', job: j })}>
        <b>{j.company}</b><span className="job-role">{j.role}</span>
        {when && <span className="card-next">{when}</span>}
        {!done && j.nextAction && <span className="job-note">{j.nextAction}</span>}
        {j.stage === 'applied' && applied && <span className="job-meta">応募から{Math.max(0, daysBetween(applied, today))}日</span>}
      </button>
      <div className="card-foot">
        <Trail kinds={j.history.map(h => kindOf(h.stage))} />
        {(j.stage === 'interview' || done) && <span>{stageText(j)}</span>}
      </div>
      {j.stage === 'todo' && (
        <div className="job-act">
          <button type="button" className="btn" onClick={() => advance(j, 'passed')}>やめる</button>
          <button type="button" className="btn main" onClick={() => advance(j, 'applied')}>応募した</button>
        </div>
      )}
      {(j.stage === 'applied' || j.stage === 'interview' || j.stage === 'offer') && (
        <div className="job-act"><button type="button" className="btn" onClick={() => act.open({ kind: 'move', job: j })}>{j.stage === 'offer' ? 'どうするか決めた' : '連絡がきた'}</button></div>
      )}
    </article>
  );
}
