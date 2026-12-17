import { useState } from 'react';
import type { Act } from '../App';
import { KindIcon } from '../Pixels';
import { advance, JobLink } from '../dialogs';
import { dateStr, daysBetween, FIT_LABEL, inPipeline, type Job, kindOf, shortDate, stageText } from '../model';
import { dayText } from '../stats';

type Filter = 'inbox' | 'yes' | 'passed' | 'all';
const NAMES: Record<Filter, string> = { inbox: '未振り分け', yes: '応募する', passed: '応募しない', all: 'すべて' };
const MATCH: Record<Filter, (j: Job) => boolean> = { inbox: j => j.stage === 'inbox', yes: j => inPipeline(j.stage), passed: j => j.stage === 'passed', all: () => true };
const FIT_ORDER = { recommend: 0, stretch: 1, look: 2 };
const plain = (s: string) => s.normalize('NFKC').toLowerCase().trim();

export default function List({ jobs, act }: { jobs: Job[]; act: Act }) {
  const [f, setF] = useState<Filter>('inbox');
  const [q, setQ] = useState('');
  const word = plain(q);
  const shown = jobs.filter(MATCH[f])
    .filter(j => !word || plain(`${j.company} ${j.role} ${j.industry} ${j.jobType} ${j.location}`).includes(word))
    .sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9') || FIT_ORDER[a.fit] - FIT_ORDER[b.fit] || b.createdAt - a.createdAt);

  return (
    <>
      <div className="page-head"><h1>求人リスト</h1><p className="muted">気になるかどうか、直感で振り分けていきましょう。あとから変えられます。</p></div>
      <div className="tools">
        <div className="seg">{(Object.keys(NAMES) as Filter[]).map(k => <button type="button" key={k} aria-pressed={f === k} onClick={() => setF(k)}>{NAMES[k]}<b>{jobs.filter(MATCH[k]).length}</b></button>)}</div>
        <input type="search" aria-label="求人をさがす" placeholder="会社名・業界・職種でさがす" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {shown.length ? <ul className="jobs">{shown.map(j => <Item key={j.id} j={j} act={act} />)}</ul> : (
        <div className="empty">
          <KindIcon tone="decide" name="tray" size={88} off={!jobs.length} />
          <p>{word ? '見つかりませんでした。' : !jobs.length ? 'まだ求人がありません。' : f === 'inbox' ? 'すべて振り分けました。気持ちいいですね。' : 'ここにはまだありません。'}</p>
          {!word && f === 'inbox' && (
            <div className="row">
              <button type="button" className="btn main" onClick={() => act.open({ kind: 'ai' })}>AIで集めた求人を入れる</button>
              <button type="button" className="btn" onClick={() => act.open({ kind: 'job', job: null })}>1件ずつ入れる</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Item({ j, act }: { j: Job; act: Act }) {
  const left = j.deadline ? daysBetween(dateStr(), j.deadline) : null;
  const edit = () => act.open({ kind: 'job', job: j });
  return (
    <li className="job">
      <button type="button" className="job-main" onClick={edit}>
        <span className="job-top"><b>{j.company}</b>{j.fit !== 'look' && <em className={j.fit}>{FIT_LABEL[j.fit]}</em>}</span>
        <span className="job-role">{j.role}</span>
        {j.note && <span className="job-note">{j.note}</span>}
        <span className="job-meta">{[j.industry, j.location].filter(Boolean).join('・')}</span>
      </button>
      <div className="job-foot">
        <span className={left !== null && left <= 3 && j.stage === 'inbox' ? 'due warn' : 'due'}>{left === null ? '締め切りなし' : `締め切り ${shortDate(j.deadline)}・${left < 0 ? '過ぎています' : dayText(left)}`}</span>
        <JobLink job={j} />
      </div>
      <div className="job-act">
        {j.stage === 'inbox' ? <>
          <button type="button" className="btn" onClick={() => advance(j, 'passed')}>しない</button>
          <button type="button" className="btn main" onClick={() => advance(j, 'todo')}>応募する</button>
        </> : j.stage === 'passed' ? <button type="button" className="btn" onClick={() => advance(j, 'todo')}>やっぱり応募する</button>
          : <button type="button" className="btn" onClick={edit}><KindIcon tone={kindOf(j.stage)} size={22} />{stageText(j)}</button>}
      </div>
    </li>
  );
}
