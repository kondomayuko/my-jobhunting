import { useEffect, useMemo, useState } from 'react';
import { Icon, PetArt } from './Pixels';
import { AddChoice, ImportDialog, JobDialog, MoveDialog } from './dialogs';
import type { Job } from './model';
import Settings from './Settings';
import { cloudReady } from './remote';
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
export type Act = { open: (o: Open) => void; go: (v: View) => void; login: () => void };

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
  /** マイ設定の「ログインと同期」へ */
  const login = () => { go('color'); setTimeout(() => document.getElementById('account')?.scrollIntoView({ block: 'start' }), 60); };
  const act: Act = { open: setOpen, go, login };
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
        <SyncState login={login} />
      </header>

      <main>
        {s.saveError && <p className="banner error" role="alert">この端末に保存できませんでした。空き容量か、ブラウザの設定（プライベートモードなど）を確かめてください。</p>}
        {jobs.some(j => j.sample) && (
          <p className="banner">いまはサンプルの求人が入っています。<button type="button" className="text-btn" onClick={() => { removeSamples(); notify('サンプルを片づけました'); }}>片づけて自分の就活をはじめる</button></p>
        )}
        {view === 'home' && <LoginTip login={login} />}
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

const TIP = 'my-shukatsu:login-tip-closed';
/** ログインできることを、ホームで一度だけ知らせる。閉じたら出さない */
function LoginTip({ login }: { login: () => void }) {
  const s = useStore();
  const [closed, setClosed] = useState(() => { try { return !!localStorage.getItem(TIP); } catch { return false; } });
  if (!cloudReady || s.user || closed) return null;
  const close = () => { try { localStorage.setItem(TIP, '1'); } catch { /* 次に開いたときもう一度出るだけ */ } setClosed(true); };
  return (
    <div className="banner tip">
      <p><b>PCとスマホで、同じ記録を見られます。</b>メールアドレスでログインすると、入れた求人が自動で同期されます。パスワードはいりません。</p>
      <div className="row"><button type="button" className="btn main" onClick={login}>ログインする</button><button type="button" className="text-btn" onClick={close}>いまはしない</button></div>
    </div>
  );
}

/** いまの保存先。押すとマイ設定の「ログインと同期」へ */
function SyncState({ login }: { login: () => void }) {
  const s = useStore();
  if (!cloudReady) return <p className="sync"><i className="dot" />この端末だけに保存中</p>;
  // short はスマホの上のバー用
  const [text, short, tone, act] = !s.user ? ['ログインして同期する', 'ログイン', 'off', login]
    : s.needsLogin ? ['もう一度ログインしてください', '要ログイン', 'warn', login]
    : s.sync === 'error' ? ['同期できません。押すと再試行', '再試行', 'warn', () => void sync()]
    : s.sync === 'syncing' ? ['同期しています', '同期中', 'on', login] : ['同期済み', '同期済み', 'on', login];
  return (
    <button type="button" className={`btn sync ${tone}`} onClick={act} aria-label={text} title={s.user && !s.needsLogin ? s.user.email : undefined}>
      <i className="dot" /><span className="long">{text}</span><span className="short">{short}</span>
    </button>
  );
}
