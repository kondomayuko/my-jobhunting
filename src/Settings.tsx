import { type FormEvent, useRef, useState } from 'react';
import { DEFAULT_LISTS, dateStr, LIST_HINT, LIST_KEYS, LIST_LABEL, LIST_MAX, type ListKey, sameName, tidyList } from './model';
import { cloudReady, googleReady } from './remote';
import { petStage } from './stats';
import { checkCode, deleteAccount, exportJson, googleLogin, importJson, jobsNamed, logout, renameChoice, saveJobs, saveLists, saveTheme, sendCode, unsynced, useStore } from './store';
import { type Color, COLORS, FAMILIES, TONES } from './theme';
import { GROW_AT, PET_IDS, PETS } from './pets';
import { PetArt } from './Pixels';
import { Field, Modal, notify } from './ui';

export default function Settings() {
  const { data } = useStore(), theme = data.theme;
  const stage = petStage(Object.values(data.jobs).filter(j => !j.deleted));
  return (
    <>
      <div className="page-head"><h1>マイ設定</h1><p className="muted">ログインのこと、色と相棒、業界と職種の候補。自分に合う形にしましょう。</p></div>
      <section id="account"><h2>ログインと同期</h2><Account /></section>
      <section>
        <h2>色の系統</h2>
        <div className="families">
          {COLORS.map(t => (
            <button type="button" key={t} className="family" aria-pressed={t === theme.color} onClick={() => saveTheme({ color: t })}>
              <Swatch t={t} /><span>{FAMILIES[t].name}</span>
            </button>
          ))}
        </div>
        <p className="note">選んだ色で、ボタンや景色、相棒のスカーフが変わります。</p>
      </section>
      <section>
        <h2>いっしょに歩く相棒</h2>
        <div className="families pets">
          {PET_IDS.map(p => (
            <button type="button" key={p} className="family" aria-pressed={p === theme.pet} onClick={() => saveTheme({ pet: p })}>
              <PetArt pet={p} stage={1} px={7} /><span>{PETS[p].name}</span>
            </button>
          ))}
        </div>
        <ol className="grown">
          {PETS[theme.pet].stages.map((g, i) => (
            <li key={g.label} aria-current={i === stage ? 'step' : undefined}>
              <PetArt pet={theme.pet} stage={i as 0 | 1 | 2} px={6} />
              <b>{g.label}</b><span>{i === stage ? 'いまここ' : i < stage ? '育ちました' : (i === 2 ? `${GROW_AT[i]}歩か、内定で` : `${GROW_AT[i]}歩で`)}</span>
            </li>
          ))}
        </ol>
        <p className="note">進んだ歩数に合わせて育ち、内定が出てゴールに着くと大人になります。途中で相棒を変えても、育ちぐあいは引き継ぎます。</p>
      </section>
      <section><h2>業界と職種の候補</h2><Choices /></section>
      <section><h2>データ</h2><Backup /></section>
      <section className="about">
        <h2>データの扱い</h2>
        <p>ログインしないときは、入力した内容はこの端末のブラウザの中だけに保存されます。ログインすると、同期のためにデータベースにも保存され、ほかの利用者からは見えません。通過率とヒントの計算は端末の中で行い、AIへ自動で送ることはありません。</p>
        <p className="series">My Mode シリーズ　自分のやり方で生きる。</p>
      </section>
    </>
  );
}

/** 求人を入れるときの候補。AI用のプロンプトにも同じものが入る */
function Choices() {
  const { lists } = useStore().data;
  const [k, setK] = useState<ListKey>('industry');
  const [add, setAdd] = useState('');
  const [edit, setEdit] = useState<{ from: string; to: string } | null>(null);
  const list = lists[k], label = LIST_LABEL[k], changed = list.join('\n') !== DEFAULT_LISTS[k].join('\n');
  const put = (next: string[], text: string, sub?: string) => {
    saveLists({ [k]: next });
    notify(text, { sub, undo: () => saveLists({ [k]: list }) });
  };
  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    const fresh = tidyList(add.split(/[、,]/)).filter(x => !list.some(y => sameName(x, y)));
    if (!fresh.length) return add.trim() ? notify('もう候補に入っています') : undefined;
    if (list.length + fresh.length > LIST_MAX) return notify(`候補は${LIST_MAX}個までです`, { sub: '使わないものを消すと、足せるようになります' });
    const last = list[list.length - 1] === 'その他' ? list.length - 1 : list.length; // 「その他」は最後のまま
    put([...list.slice(0, last), ...fresh, ...list.slice(last)], `${label}に「${fresh.join('」「')}」を足しました`);
    setAdd('');
  };
  const onRename = (e: FormEvent) => {
    e.preventDefault();
    const from = edit!.from, to = tidyList([edit!.to])[0];
    if (!to) return;
    if (to !== from) {
      const used = jobsNamed(k, from);
      renameChoice(k, from, to);
      notify(`「${to}」に変えました`, { sub: used.length ? `${used.length}件の求人も、同じ名前にそろえました` : undefined, undo: () => { saveLists({ [k]: list }); if (used.length) saveJobs(used); } });
    }
    setEdit(null);
  };
  const used = edit ? jobsNamed(k, edit.from).length : 0;
  const clash = !!edit && list.some(x => x !== edit.from && sameName(x, edit.to));
  return (
    <div className="panel choices-edit">
      <p>求人を入れるときに選ぶ候補です。AIに渡すプロンプトにも、同じ候補が入ります。押すと、名前を変えたり消したりできます。</p>
      <div className="seg">{LIST_KEYS.map(x => <button type="button" key={x} aria-pressed={x === k} onClick={() => { setK(x); setAdd(''); }}>{LIST_LABEL[x]}<b>{lists[x].length}</b></button>)}</div>
      <p className="note">{label}は、{LIST_HINT[k]}の分類です。</p>
      <div className="chips">{list.map(x => <button type="button" key={x} className="btn" aria-label={`${x}を直す`} onClick={() => setEdit({ from: x, to: x })}>{x}</button>)}</div>
      <form className="chip-add" onSubmit={onAdd}>
        <Field label={`${label}を足す`} hint="「、」で区切ると、まとめて足せます"><input value={add} onChange={e => setAdd(e.target.value)} maxLength={300} /></Field>
        <button type="submit" className="btn main" disabled={!add.trim()}>足す</button>
      </form>
      {changed && <button type="button" className="text-btn" onClick={() => put(DEFAULT_LISTS[k], `${label}を、はじめの候補に戻しました`)}>はじめの候補に戻す</button>}
      <p className="note">候補を変えたら、「AIで集めた求人を入れる」からプロンプトをコピーし直してください。</p>
      {edit && (
        <Modal title={`${label}の候補を直す`} onClose={() => setEdit(null)}>
          <form onSubmit={onRename}>
            <div className="modal-body">
              <Field label="名前"><input value={edit.to} maxLength={60} required onChange={e => setEdit({ ...edit, to: e.target.value })} /></Field>
              {clash && <p className="note">同じ名前の候補があるので、ひとつにまとめます。</p>}
              {used > 0 && <p className="note">いま{used}件の求人で使っています。名前を変えると、求人のほうも同じ名前にそろえます。候補から消しても、求人の記録はそのまま残ります。</p>}
            </div>
            <div className="modal-foot">
              <button type="button" className="text-btn danger" disabled={list.length < 2} onClick={() => { put(list.filter(x => x !== edit.from), `「${edit.from}」を候補から消しました`, used ? '求人の記録はそのままです' : undefined); setEdit(null); }}>候補から消す</button>
              <span className="grow" />
              <button type="button" className="btn" onClick={() => setEdit(null)}>やめる</button>
              <button type="submit" className="btn main" disabled={!edit.to.trim()}>保存する</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/** 4×4の丸いドットで、系統の濃淡を見せる */
function Swatch({ t }: { t: Color }) {
  const p = FAMILIES[t].palette;
  return <span className="swatch">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ background: p[TONES[[1, 1, 2, 2, 1, 2, 2, 0, 2, 2, 0, 3, 2, 0, 3, 4][i]]] }} />)}</span>;
}

function Account() {
  const s = useStore();
  const [email, setEmail] = useState(s.needsLogin ? s.user?.email ?? '' : '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState<'out' | 'delete' | null>(null);
  const run = async (f: () => Promise<void>, msg: string) => {
    setBusy(true);
    setErr('');
    try { await f(); } catch (e) {
      console.warn(e);
      const x = e as { status?: number; code?: string };
      setErr(x?.status === 429 ? '短い時間に何度も送ったため、少し待つ必要があります。1時間ほどあけて試してください。'
        : x?.code === 'email_address_not_authorized' ? 'いまは準備中のため、登録済みのメールアドレスにだけ送れます。' : msg);
    }
    setBusy(false);
  };

  if (!cloudReady) return <div className="panel"><p>いまは、この端末だけに保存しています。</p><p className="note">PCとスマホの同期は、データベースの接続設定をすると使えるようになります。</p></div>;

  if (s.user && !s.needsLogin) {
    const out = ask === 'out';
    return (
      <div className="panel">
        <p className="signed"><i className="dot" /><span><b>{s.user.email}</b> でログインしています。{s.sync === 'ok' && !unsynced() ? 'PCとスマホで同じ内容を見られます。' : s.sync === 'error' ? '同期できていません。通信を確かめてください。' : '同期しています。'}</span></p>
        <p className="note">ほかの端末でも、同じメールアドレスでログインしてください。</p>
        {err && <p className="error" role="alert">{err}</p>}
        <div className="row"><button type="button" className="btn" onClick={() => setAsk('out')}>ログアウト</button><button type="button" className="text-btn danger" onClick={() => setAsk('delete')}>アカウントとデータを消す</button></div>
        {ask && (
          <Modal title={out ? 'ログアウトしますか？' : 'すべて消しますか？'} onClose={() => setAsk(null)}>
            <div className="modal-body"><p>{!out ? '求人、応募の記録、マイ設定、アカウントをすべて消します。My Mode シリーズのほかのアプリで同じアカウントを使っている場合は、そちらにも入れなくなります。元には戻せないので、残したいものは先にバックアップしてください。'
              : unsynced() ? 'まだ同期できていない変更があります。このままログアウトすると、その変更は失われます。' : 'この端末からデータを片づけます。もう一度ログインすれば、また見られます。'}</p></div>
            <div className="modal-foot">
              <button type="button" className="btn" onClick={() => setAsk(null)}>やめる</button><span className="grow" />
              <button type="button" className="btn danger" onClick={() => { setAsk(null); void (out ? run(logout, 'ログアウトできませんでした。通信を確かめてください。') : run(deleteAccount, '消せませんでした。通信を確かめて、もう一度試してください。')); }}>{out ? 'ログアウトする' : 'すべて消す'}</button>
            </div>
          </Modal>
        )}
      </div>
    );
  }

  const send = (e: FormEvent) => { e.preventDefault(); void run(async () => { await sendCode(email.trim()); setSent(true); }, 'メールを送れませんでした。アドレスと通信を確かめてください。'); };
  const check = (e: FormEvent) => { e.preventDefault(); void run(() => checkCode(email.trim(), code.normalize('NFKC').replace(/\D/g, '')), 'コードが違うか、期限が切れています。もう一度送ってください。'); };
  return (
    <div className="panel">
      <p><b>いまは、この端末だけに保存しています。</b>メールアドレスでログインすると、PCとスマホで同じ内容を見られます。パスワードはいりません。</p>
      <p className="note">ログインする前にこの端末で入れた求人は、ログインしたあとにアカウントへ移すか選べます。</p>
      {!sent ? (
        <form className="login" onSubmit={send}>
          <Field label="メールアドレス"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
          <div className="row">
            <button type="submit" className="btn main" disabled={busy}>{busy ? '送っています' : 'ログイン用メールを送る'}</button>
            {googleReady && <button type="button" className="btn" disabled={busy} onClick={() => void run(googleLogin, 'Google ログインを始められませんでした。')}>Google でログイン</button>}
          </div>
        </form>
      ) : (
        <form className="login" onSubmit={check}>
          <p>{email} に送りました。<b>届いたメールのリンクを開くと、ログインできます。</b>見当たらないときは、迷惑メールも見てください。</p>
          <Field label="メールのコード" hint="メールに数字のコードがあれば、ここに入れてもログインできます"><input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} /></Field>
          <div className="row">
            <button type="submit" className="btn main" disabled={busy || !code.trim()}>ログイン</button>
            <button type="button" className="text-btn" onClick={() => { setSent(false); setCode(''); setErr(''); }}>送り直す</button>
          </div>
        </form>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}

function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
    a.download = `my-shukatsu-${dateStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async (f?: File) => {
    if (!f) return;
    try {
      const n = importJson(await f.text());
      notify(n ? `${n}件を読み込みました` : 'すでに、いまの内容が最新です');
    } catch { notify('読み込めませんでした', { sub: 'My就活で保存したファイルを選んでください' }); }
    if (file.current) file.current.value = '';
  };
  return (
    <div className="panel">
      <p>求人と記録を、ファイルとして手元に残せます。</p>
      <div className="row">
        <button type="button" className="btn" onClick={save}>バックアップを保存</button>
        <button type="button" className="btn" onClick={() => file.current?.click()}>バックアップから戻す</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => void load(e.target.files?.[0])} />
      </div>
    </div>
  );
}
