import { useEffect, useMemo, useState } from 'react';
import { Icon, PetArt } from './Pixels';
import { AddChoice, ImportDialog, JobDialog, MoveDialog } from './dialogs';
import type { Job } from './model';
import Settings from './Settings';
import { removeSamples, sync, takeGuest, useStore } from './store';
import { Modal, notify, Toaster } from './ui';
import Board from './views/Board';
import Home from './views/Home';
import List from './views/List';
import Look from './views/Look';

const VIEWS = { home: 'ホーム', list: '求人リスト', board: '応募ボード', look: 'ふりかえり', color: 'マイ設定' } as const;
export type View = keyof typeof VIEWS;
const viewNow = (): View => {
  const v = new URLSearchParams(location.search).get('v');
  return v && Object.hasOwn(VIEWS, v) ? (v as View) : 'home';
};

export type Open = { kind: 'add' } | { kind: 'ai' } | { kind: 'job'; job: Job | null } | { kind: 'move'; job: Job } | null;
export type Act = { open: (o: Open) => void; go: (v: View) => void };

export default function App() {
  const s = useStore();
  const [view, setView] = useState<View>(viewNow);
  const [open, setOpen] = useState<Open>(null);
  const jobs = useMemo(() => Object.values(s.data.jobs).filter(j => !j.deleted), [s.data.jobs]);
  useEffect(() => {
    const f = () => { setOpen(null); setView(viewNow()); };
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);
  const go = (v: View) => {
    if (v !== view) history.pushState(null, '', v === 'home' ? location.pathname : `?v=${v}`);
    setView(v);
    scrollTo(0, 0);
  };
  const act: Act = { open: setOpen, go };
  const close = () => setOpen(null);
  const inbox = jobs.filter(j => j.stage === 'inbox').length;

  return (
    <div className="app">
      <header className="side">
        <button type="button" className="brand" onClick={() => go('home')} aria-label="My就活 ホーム"><PetArt pet={s.data.theme.pet} px={3.45} /><span>My就活</span></button>
        <nav aria-label="メニュー">
          {(Object.keys(VIEWS) as View[]).map(v => (
            <button type="button" key={v} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
              <Icon name={v} /><span>{VIEWS[v]}</span>{v === 'list' && inbox > 0 && <i>{inbox}</i>}
            </button>
          ))}
        </nav>
        <button type="button" className="btn main add" onClick={() => setOpen({ kind: 'add' })}><Icon name="plus" size={22} /><span>求人を入れる</span></button>
        <SyncState go={go} />
      </header>

      <main>
        {s.saveError && <p className="banner error" role="alert">この端末に保存できませんでした。空き容量か、ブラウザの設定（プライベートモードなど）を確かめてください。</p>}
        {jobs.some(j => j.sample) && (
          <p className="banner">いまはサンプルの求人が入っています。<button type="button" className="text-btn" onClick={() => { removeSamples(); notify('サンプルを片づけました'); }}>片づけて自分の就活をはじめる</button></p>
        )}
        {view === 'home' && <Home jobs={jobs} act={act} />}
        {view === 'list' && <List jobs={jobs} act={act} />}
        {view === 'board' && <Board jobs={jobs} act={act} />}
        {view === 'look' && <Look jobs={jobs} act={act} />}
        {view === 'color' && <Settings />}
      </main>

      {open?.kind === 'add' && <AddChoice onClose={close} pick={k => setOpen(k === 'ai' ? { kind: 'ai' } : { kind: 'job', job: null })} />}
      {open?.kind === 'ai' && <ImportDialog onClose={close} />}
      {open?.kind === 'job' && <JobDialog key={open.job?.id ?? 'new'} job={open.job} onClose={close} />}
      {open?.kind === 'move' && <MoveDialog job={open.job} onClose={close} />}
      {s.guestJobs > 0 && (
        <Modal title="この端末の求人をどうしますか？" onClose={() => takeGuest(false)}>
          <div className="modal-body"><p>ログインする前に、この端末で入れた求人が{s.guestJobs}件あります。アカウントに移すと、ほかの端末でも見られます。</p></div>
          <div className="modal-foot"><button type="button" className="btn" onClick={() => takeGuest(false)}>あとで</button><span className="grow" /><button type="button" className="btn main" onClick={() => takeGuest(true)}>アカウントに移す</button></div>
        </Modal>
      )}
      <Toaster />
    </div>
  );
}

function SyncState({ go }: { go: (v: View) => void }) {
  const s = useStore();
  if (!s.user) return <button type="button" className="sync" onClick={() => go('color')}>この端末だけに保存中</button>;
  if (s.needsLogin) return <button type="button" className="sync warn" onClick={() => go('color')}>もう一度ログインすると同期します</button>;
  return (
    <button type="button" className={s.sync === 'error' ? 'sync warn' : 'sync'} onClick={() => void sync()}>
      {s.sync === 'syncing' ? '同期しています' : s.sync === 'error' ? '同期できません。押すと再試行' : '同期済み'}
    </button>
  );
}
