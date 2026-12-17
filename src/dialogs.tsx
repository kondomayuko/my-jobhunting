import { type FormEvent, useState } from 'react';
import { buildPicks, collectPrompt, type Pick } from './importer';
import { FIT_LABEL, LIST_HINT, LIST_KEYS, LIST_LABEL, type Job, type Stage, STAGES, STAGE_LABEL, dateStr, inPipeline, isDate, isResult, kindOf, matchList, moveTo, newJob, roundText, safeUrl, shortDate, stageText } from './model';
import { growth, PETS } from './pets';
import { stepsOf } from './stats';
import { getState, removeJob, saveJobs, useStore } from './store';
import { Icon, KindIcon } from './Pixels';
import { copy, Field, Modal, notify } from './ui';

/** 状況を変えて保存し、一歩進んだことを伝える */
export function advance(j: Job, stage: Stage, round = 1, on = dateStr(), extra: Partial<Job> = {}) {
  const MSG: Partial<Record<Stage, [string, string]>> = {
    todo: [`${j.company}を「応募する」へ`, '自分で決めた。それがひとつめの一歩です'],
    passed: ['応募しない、と決めました', '選ばないことも、自分らしい選択です'],
    applied: [`${j.company}に応募しました`, '一歩、前へ進みました'],
    interview: [`${j.company}：${roundText(round)}へ`, '会って話したいと思ってもらえました'],
    offer: [`${j.company}から内定！`, 'おめでとうございます。ここまで歩いてきた成果です'],
    accepted: ['ここに決めた！', '自分で選んだ道です。おめでとうございます'],
    rejected: ['記録しました', '結果がどうでも、進んだ分はちゃんと残っています'],
    declined: ['辞退を記録しました', '自分の基準で選べています'],
  };
  const grown = () => growth(stepsOf(Object.values(getState().data.jobs).filter(x => !x.deleted)).length);
  const before = grown();
  saveJobs([{ ...moveTo(j, stage, round, on), ...extra }]);
  const after = grown(), pet = getState().data.theme.pet;
  const m = MSG[stage];
  if (m && after > before) return notify(`相棒が「${PETS[pet].stages[after].label}」に育ちました！`, { sub: m[0], pet: { id: pet, stage: after }, undo: () => saveJobs([j]) });
  if (m) notify(m[0], { sub: m[1], kind: kindOf(stage), undo: () => saveJobs([j]) });
}

export function MoveDialog({ job, onClose }: { job: Job; onClose: () => void }) {
  const [on, setOn] = useState(dateStr());
  const [next, setNext] = useState('');
  const go = (s: Stage, r = 1) => { advance(job, s, r, isDate(on) ? on : dateStr(), s === 'interview' ? { nextDate: next } : {}); onClose(); };
  const r = job.stage === 'interview' ? job.round + 1 : 1;
  return (
    <Modal title={`${job.company}、どうなりましたか？`} onClose={onClose}>
      <div className="modal-body">
        <p className="muted">いまは「{stageText(job)}」です。</p>
        <div className="choices">
          {job.stage === 'offer'
            ? <button type="button" className="choice" onClick={() => go('accepted')}><KindIcon tone="result" size={34} /><span><b>ここに決めた</b><small>入社を決めました</small></span></button>
            : <>
              <button type="button" className="choice" onClick={() => go('interview', r)}><KindIcon tone="interview" size={34} /><span><b>{roundText(r)}へ進んだ</b><small>{job.stage === 'applied' ? '書類を通過しました' : '前の面接を通過しました'}</small></span></button>
              <button type="button" className="choice" onClick={() => go('offer')}><KindIcon tone="result" size={34} /><span><b>内定をもらった</b><small>すべての選考を通過しました</small></span></button>
              <button type="button" className="choice" onClick={() => go('rejected')}><KindIcon tone="result" size={34} /><span><b>お見送りだった</b><small>おつかれさまでした。これも大事な一歩です</small></span></button>
            </>}
          <button type="button" className="choice" onClick={() => go('declined')}><KindIcon tone="decide" size={34} /><span><b>辞退した</b><small>自分から区切りをつけました</small></span></button>
        </div>
        <div className="two">
          <Field label="わかった日"><input type="date" value={on} onChange={e => setOn(e.target.value)} /></Field>
          {job.stage !== 'offer' && <Field label="次の面接日（決まっていれば）"><input type="date" value={next} onChange={e => setNext(e.target.value)} /></Field>}
        </div>
      </div>
    </Modal>
  );
}

export function JobDialog({ job, onClose }: { job: Job | null; onClose: () => void }) {
  const { lists } = useStore().data;
  const [d, setD] = useState<Job>(() => job ?? newJob({ stage: 'inbox' }));
  const [err, setErr] = useState('');
  const f = (k: 'company' | 'role' | 'industry' | 'jobType' | 'url' | 'location' | 'source' | 'deadline' | 'note' | 'memo' | 'nextAction' | 'nextDate') =>
    ({ value: d[k], onChange: (e: { target: { value: string } }) => { const v = e.target.value; setD(o => ({ ...o, [k]: v })); } });
  const move = (s: Stage, r: number) => setD(o => ({ ...moveTo(o, s, r), nextAction: o.nextAction, nextDate: o.nextDate }));
  const save = (e: FormEvent) => {
    e.preventDefault();
    const company = d.company.trim(), role = d.role.trim();
    if (!company || !role) return setErr('会社名と職種名を入れてください。');
    const u = d.url.trim(), url = u && safeUrl(/^https?:\/\//i.test(u) ? u : 'https://' + u);
    if (u && !url) return setErr('リンクの形が正しくありません。https:// から始まるものを貼ってください。');
    saveJobs([{ ...d, company, role, url, ...Object.fromEntries(LIST_KEYS.map(k => [k, matchList(d[k].trim(), lists[k])])), sample: undefined }]);
    if (!job) notify('求人を入れました', { sub: STAGE_LABEL[d.stage], kind: 'decide' });
    else notify('保存しました');
    onClose();
  };
  const del = () => { removeJob(job!); notify('削除しました', { undo: () => saveJobs([job!]) }); onClose(); };
  // 新しく入れるときは会社名から、あとで開いたときは状況とメモから
  const basics = <>
      <div className="two">
        <Field label="会社名"><input {...f('company')} maxLength={200} required /></Field>
        <Field label="職種名"><input {...f('role')} maxLength={300} required /></Field>
        {LIST_KEYS.map(k => <Field key={k} label={LIST_LABEL[k]} hint={LIST_HINT[k]}><input {...f(k)} list={`list-${k}`} maxLength={60} placeholder="選ぶか、自由に入力" /></Field>)}
      </div>
      {LIST_KEYS.map(k => <datalist key={k} id={`list-${k}`}>{lists[k].map(x => <option key={x} value={x} />)}</datalist>)}
  </>;
  const now = <>
      <div className="two now">
        <Field label="いまの状況"><select value={d.stage} onChange={e => move(e.target.value as Stage, d.round || 1)}>{STAGES.map(s => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></Field>
        {d.stage === 'interview' && <Field label="何回目の面接"><input type="number" min={1} max={20} value={d.round} onChange={e => move('interview', Number(e.target.value))} /></Field>}
      </div>
      {inPipeline(d.stage) && !isResult(d.stage) && <div className="two">
        <Field label="次にやること"><input {...f('nextAction')} maxLength={200} placeholder="例：想定質問を3つ書き出す" /></Field>
        <Field label={d.stage === 'interview' ? '面接日・予定日' : '予定日'}><input type="date" {...f('nextDate')} /></Field>
      </div>}
  </>;
  const about = <>
      <Field label="求人のリンク"><input {...f('url')} type="url" inputMode="url" maxLength={2000} placeholder="https://" /></Field>
      <div className="two">
        <Field label="勤務地・働き方"><input {...f('location')} maxLength={200} /></Field>
        <Field label="締め切り"><input type="date" {...f('deadline')} /></Field>
        <Field label="おすすめ度"><select value={d.fit} onChange={e => setD({ ...d, fit: e.target.value as Job['fit'] })}>{Object.entries(FIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="見つけた場所"><input {...f('source')} maxLength={60} /></Field>
      </div>
      <Field label="求人の特徴"><textarea {...f('note')} maxLength={1000} rows={3} /></Field>
  </>;
  const memo = <>
      <Field label="自分メモ" hint="志望動機、聞かれた質問、感じたことなど"><textarea {...f('memo')} maxLength={4000} rows={4} /></Field>
  </>;
  const trail = <>
      {d.history.length > 0 && <fieldset className="trail">
        <legend>歩いてきた道</legend>
        {d.history.map((h, i) => <div key={h.stage + (h.round ?? '')}>
          <KindIcon tone={kindOf(h.stage)} size={24} /><span>{h.stage === 'interview' ? roundText(h.round ?? 1) : h.stage === 'todo' ? '応募すると決めた' : STAGE_LABEL[h.stage]}</span>
          <input type="date" aria-label={`${STAGE_LABEL[h.stage]}の日付`} value={h.on} onChange={e => setD({ ...d, history: d.history.map((x, k) => (k === i ? { ...x, on: e.target.value } : x)) })} />
        </div>)}
      </fieldset>}
  </>;
  return (
    <Modal title={job ? job.company : '求人を入れる'} onClose={onClose} wide>
      <form onSubmit={save} noValidate>
        <div className="modal-body">
          {job ? <>{now}{memo}{trail}{basics}{about}</> : <>{basics}{now}{about}{memo}</>}
        </div>
        <div className="modal-foot">
          {err && <p className="error" role="alert">{err}</p>}
          {job && <button type="button" className="text-btn danger" onClick={del}>削除</button>}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>やめる</button>
          <button type="submit" className="btn main">{job ? '保存する' : '入れる'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { lists } = useStore().data, prompt = collectPrompt(lists);
  const [src, setSrc] = useState('');
  const [err, setErr] = useState('');
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [bad, setBad] = useState(0);
  const read = () => {
    const r = buildPicks(src, Object.values(getState().data.jobs).filter(j => !j.deleted), dateStr(), lists);
    if (!r.picks.length) return setErr(r.empty ? 'AIの返事は「該当なし」でした。条件を少し広げて、もう一度探してもらいましょう。' : r.bad ? '求人らしいものはありましたが、会社名か職種名が読めませんでした。' : '求人の一覧が見つかりませんでした。AIの返事を、最後まで全部コピーして貼ってください。');
    setErr(''); setBad(r.bad); setPicks(r.picks);
  };
  const on = picks?.filter(p => p.on) ?? [];
  const add = () => {
    const jobs = on.map(p => p.job);
    saveJobs(jobs);
    notify(`${jobs.length}件を求人リストに入れました`, { sub: '直感で振り分けてみましょう', kind: 'decide', undo: () => saveJobs(jobs.map(j => ({ ...j, deleted: true }))) });
    onClose();
  };
  const count = (k: Pick['kind']) => picks!.filter(p => p.kind === k).length;
  const loose = picks?.filter(p => p.kind !== 'dup' && LIST_KEYS.some(k => !lists[k].includes(p.job[k]))).length ?? 0;
  if (picks) return (
    <Modal title="入れる求人を選ぶ" onClose={onClose} wide>
      <div className="modal-body">
        <p>新しい求人 {count('new')}件{count('near') ? `、確かめてほしいもの ${count('near')}件` : ''}{count('dup') ? `、もう入っているもの ${count('dup')}件` : ''}</p>
        {loose > 0 && <p className="note">業界か職種が空か、候補にないものが{loose}件あります。下の一覧で選び直せます。そのままでも入れられます。</p>}
        {bad > 0 && <p className="error">{bad}件は読み取れませんでした。会社名か職種名がないか、文が途中で切れています。</p>}
        <div className="picks">{[...picks].sort((a, b) => 'new near dup'.indexOf(a.kind) - 'new near dup'.indexOf(b.kind)).map(p => (
          <div key={p.job.id} className="pick-one"><label className={p.kind === 'dup' ? 'pick dup' : 'pick'}>
            <input type="checkbox" checked={p.on} disabled={p.kind === 'dup'} onChange={e => setPicks(picks.map(x => (x === p ? { ...x, on: e.target.checked } : x)))} />
            <span><b>{p.job.company}</b><span>{p.job.role}</span>
              {p.why && <small className={p.kind === 'near' ? 'warn' : ''}>{p.why}</small>}
              {p.kind !== 'dup' && p.job.note && <small>{p.job.note}</small>}
              {p.kind !== 'dup' && <small>{[p.job.location, p.job.deadline && `締め切り ${shortDate(p.job.deadline)}`, p.job.url ? '' : 'リンクなし'].filter(Boolean).join('・')}</small>}
            </span>
          </label>
          {p.kind !== 'dup' && <div className="pick-tags">{LIST_KEYS.map(k => {
            const v = p.job[k], known = lists[k].includes(v);
            return <label key={k} className={known ? '' : 'todo'}>{LIST_LABEL[k]}
              <select value={v} onChange={e => { const name = e.target.value; setPicks(picks.map(x => (x.job.id === p.job.id ? { ...x, job: { ...x.job, [k]: name } } : x))); }}>
                {!v && <option value="">選んでください</option>}
                {v && !known && <option value={v}>{v}（候補にない名前）</option>}
                {lists[k].map(x => <option key={x} value={x}>{x}</option>)}
              </select></label>;
          })}</div>}</div>))}</div>
      </div>
      <div className="modal-foot"><button type="button" className="btn" onClick={() => setPicks(null)}>貼り直す</button><span className="grow" /><button type="button" className="btn main" disabled={!on.length} onClick={add}>{on.length ? `${on.length}件を入れる` : '選んでください'}</button></div>
    </Modal>
  );
  return (
    <Modal title="AIで集めた求人を入れる" onClose={onClose} wide>
      <div className="modal-body">
        <section className="how">
          <h3>いつものAIに、形式を伝える</h3>
          <p>求人探しは、あなたのことをいちばん知っている、いつものAIにお任せ。この文章をいっしょに送ると、業界と職種もそろえて、ここに入れられる形で返してくれます。</p>
          <div className="row"><button type="button" className="btn main" onClick={() => copy(prompt, 'プロンプトをコピーしました')}>プロンプトをコピー</button></div>
          <details><summary>文章を見る</summary><pre>{prompt}</pre></details>
          <p className="note">業界と職種の候補は「マイ設定」で変えられます。変えたあとは、もう一度コピーして送ってください。</p>
        </section>
        <section className="how">
          <h3>AIの返事を、そのまま貼る</h3>
          <p>前後に文章がついていても大丈夫です。入れる前に、中身を確かめられます。</p>
          <textarea aria-label="AIの返事" rows={8} value={src} onChange={e => setSrc(e.target.value)} placeholder="ここに貼り付け" />
        </section>
      </div>
      <div className="modal-foot">{err && <p className="error" role="alert">{err}</p>}<span className="grow" /><button type="button" className="btn main" disabled={!src.trim()} onClick={read}>中身を確かめる</button></div>
    </Modal>
  );
}

export function AddChoice({ onClose, pick }: { onClose: () => void; pick: (k: 'ai' | 'one') => void }) {
  return <Modal title="求人を入れる" onClose={onClose}><div className="modal-body"><div className="choices">
    <button type="button" className="choice" onClick={() => pick('ai')}><KindIcon tone="applied" size={34} /><span><b>AIで集めた求人をまとめて</b><small>AIの返事を貼り付けるだけ</small></span></button>
    <button type="button" className="choice" onClick={() => pick('one')}><KindIcon tone="decide" size={34} /><span><b>自分で1件ずつ</b><small>会社名と職種名だけでも入れられます</small></span></button>
  </div></div></Modal>;
}

export const JobLink = ({ job }: { job: Job }) => (job.url ? <a className="joblink" href={job.url} target="_blank" rel="noopener noreferrer">求人を見る<Icon name="link" size={14} /></a> : null);
