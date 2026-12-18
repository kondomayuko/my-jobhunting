import { useMemo } from 'react';
import type { Act, View } from '../App';
import { AREA, type IconName, KindIcon, PixelNumber, Walk, whereNow } from '../Pixels';
import { KINDS, KIND_LABEL, type Kind, dateStr, daysBetween, type Job } from '../model';
import { GROW_AT, PETS } from '../pets';
import { sampleJobs } from '../samples';
import { distance, petStage, reachedGoal, STRIDE, stepsOf, milestones, type Todo, todaySteps } from '../stats';
import { saveJobs, useStore } from '../store';

export default function Home({ jobs, act }: { jobs: Job[]; act: Act }) {
  const walked = useMemo(() => stepsOf(jobs), [jobs]);
  const pet = useStore().data.theme.pet;
  const steps = todaySteps(jobs), ms = milestones(jobs), today = dateStr();
  const next = ms.find(m => !m.done);
  const n = (f: (j: Job) => boolean) => jobs.filter(f).length;
  const total = distance(walked), stage = petStage(jobs), goal = reachedGoal(jobs);
  const inWeek = (d: string) => !!d && daysBetween(d, today) >= 0 && daysBetween(d, today) < 7;
  const week = distance(walked.filter(m => inWeek(m.on)));

  const start = (t: Todo) => {
    if (t.go === 'add') return act.open({ kind: 'add' });
    if (t.go === 'list') return act.go('list');
    const job = jobs.find(j => j.id === t.jobId);
    if (job) act.open({ kind: t.key.startsWith('how') ? 'move' : 'job', job });
  };
  const flow: { label: string; count: number; tone: Kind; icon?: IconName; to: View }[] = [
    { label: '未振り分け', count: n(j => j.stage === 'inbox'), tone: 'decide', icon: 'tray', to: 'list' },
    { label: '応募準備中', count: n(j => j.stage === 'todo'), tone: 'decide', icon: 'pencil', to: 'board' },
    { label: '応募済み', count: n(j => j.stage === 'applied'), tone: 'applied', to: 'board' },
    { label: '面接', count: n(j => j.stage === 'interview'), tone: 'interview', to: 'board' },
    { label: '内定', count: n(j => j.stage === 'offer' || j.stage === 'accepted'), tone: 'result', to: 'board' },
  ];
  const at = whereNow(total);
  const words = goal ? `ゴール！内定が出ました。ここまで${total}歩、自分のやり方で歩いてきました。おめでとうございます。` : !walked.length ? '決めたこと、応募したこと、話したこと。進むたびに一歩ずつ歩いて、花が咲き、太陽がのぼり、景色がにぎやかになっていきます。'
    : `${at.pos === AREA ? `${at.name}を歩ききりました。次の一歩で、新しい場所へ。` : `いまは「${at.name}」。旗まであと${AREA - at.pos}歩です。`}${week ? `この7日間で${week}歩進みました。` : '休むのも大事な時間です。'}`;

  return (
    <>
      <section className="hero">
        <Walk steps={walked} pet={pet} stage={stage} goal={goal} />
        <div className="hero-text">
          <h1 className="lead">自分のやり方で、一歩ずつ。</h1>
          <p className="total"><PixelNumber value={total} height={63} /><span>歩、進みました</span></p>
          <p className="muted">{words}</p>
          {stage < 2 && <p className="grow-next">あと<b>{GROW_AT[stage + 1] - total}歩</b>で、相棒が「{PETS[pet].stages[stage + 1].label}」に育ちます。</p>}
          <ul className="legend">{KINDS.map(k => <li key={k}><KindIcon tone={k} size={20} />{KIND_LABEL[k]}<b>{walked.filter(c => c.kind === k).length}</b></li>)}</ul>
          <p className="note">ひとつの場所は{AREA}歩。振り分けは{STRIDE.decide}歩、応募は{STRIDE.applied}歩、面接と結果は{STRIDE.interview}歩ずつ進みます。内定が出たところが、ゴールです。</p>
          {!jobs.length && (
            <div className="row">
              <button type="button" className="btn main" onClick={() => act.open({ kind: 'add' })}>最初の求人を入れる</button>
              <button type="button" className="btn" onClick={() => saveJobs(sampleJobs())}>サンプルで試す</button>
            </div>
          )}
        </div>
      </section>

      <div className="split">
        <section>
          <h2>今日の一歩</h2>
          <ul className="steps">
            {steps.map(t => (
              <li key={t.key}><KindIcon tone={t.kind} size={33} /><div><b>{t.title}</b><span>{t.detail}</span></div><button type="button" className="btn" onClick={() => start(t)}>{t.action}</button></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>節目</h2>
          <p className="next-ms">{next ? <>次は<b>「{next.label}」</b>{next.goal > 1 && `あと${next.goal - next.now}`}</> : 'すべての節目を越えました。'}</p>
          <ul className="miles">
            {ms.map(m => <li key={m.label} className={m.done ? 'done' : ''}><KindIcon tone={m.kind} size={26} off={!m.done} /><span>{m.label}</span><span className="sr">{m.done ? '達成' : `${m.now}/${m.goal}`}</span></li>)}
          </ul>
        </section>
      </div>

      <section>
        <h2>いまの流れ</h2>
        <div className="flow">
          {flow.map(x => <button type="button" key={x.label} className="tile" onClick={() => act.go(x.to)}><KindIcon tone={x.tone} name={x.icon} size={44} /><PixelNumber value={x.count} height={35} /><span>{x.label}</span></button>)}
        </div>
      </section>
    </>
  );
}
