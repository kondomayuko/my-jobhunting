import { useState } from 'react';
import type { Act } from '../App';
import { type Job, type Kind, LIST_HINT, LIST_KEYS, LIST_LABEL, type ListKey } from '../model';
import { adviceOf, consultPrompt, groupRows, pct, type Rate, rateRow } from '../stats';
import { Gauge, PixelNumber } from '../Pixels';
import { copy } from '../ui';

function Meter({ rate, tone, label }: { rate: Rate; tone: Kind; label: string }) {
  const p = pct(rate);
  return (
    <div className="meter" title={`${label}：${rate.total}件中${rate.pass}件通過`}>
      <Gauge value={p} tone={tone} />
      <span className="num">{p === null ? '—' : `${p}%`}<small>{rate.pass}/{rate.total}</small></span>
    </div>
  );
}

function Stat({ label, value, unit, sub }: { label: string; value: number | null; unit: string; sub: string }) {
  return <div className="stat"><span>{label}</span><b>{value === null ? '—' : <><PixelNumber value={value} height={35} /><i>{unit}</i></>}</b><small>{sub}</small></div>;
}

export default function Look({ jobs, act }: { jobs: Job[]; act: Act }) {
  const [by, setBy] = useState<ListKey>('industry');
  const all = rateRow('全体', jobs), rows = groupRows(jobs, by), name = LIST_LABEL[by];
  const sub = (r: Rate, unit: string) => (r.total ? `${r.total}${unit}中${r.pass}${unit}通過` : 'まだ結果待ちです');
  return (
    <>
      <div className="page-head"><h1>ふりかえり</h1><p className="muted">数字は、あなたの価値ではなく、次の打ち手を選ぶためのヒントです。</p></div>
      <div className="stats">
        <Stat label="応募した会社" value={all.sent} unit="社" sub={`選考中 ${all.waiting}社`} />
        <Stat label="書類の通過率" value={pct(all.paper)} unit="%" sub={sub(all.paper, '社')} />
        <Stat label="面接の通過率" value={pct(all.interview)} unit="%" sub={sub(all.interview, '回')} />
        <Stat label="内定" value={all.offers} unit="社" sub={jobs.some(j => j.stage === 'accepted') ? '進む先を決めました' : 'ひとつあれば十分です'} />
      </div>
      <div className="split">
        <section>
          <div className="sec-head">
            <h2>{name}ごとの通過率</h2>
            <div className="seg">{LIST_KEYS.map(k => <button type="button" key={k} aria-pressed={by === k} onClick={() => setBy(k)}>{LIST_LABEL[k]}</button>)}</div>
          </div>
          <p className="note">{name}は、{LIST_HINT[by]}の分類です。</p>
          {rows.length ? (
            <table className="rates">
              <thead><tr><th scope="col">{name}</th><th scope="col">応募</th><th scope="col">書類</th><th scope="col">面接</th></tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.name}>
                  <th scope="row">{r.name}{r.paper.total < 3 && <small>まだ少なめ</small>}</th><td>{r.sent}社</td>
                  <td data-l="書類"><Meter rate={r.paper} tone="applied" label={`${r.name} 書類`} /></td>
                  <td data-l="面接"><Meter rate={r.interview} tone="interview" label={`${r.name} 面接`} /></td>
                </tr>))}
              </tbody>
            </table>
          ) : <div className="empty"><p>応募を記録すると、ここに傾向が出てきます。</p><button type="button" className="btn" onClick={() => act.go('list')}>求人リストを見る</button></div>}
          <p className="note">書類は、結果が出たものだけで計算しています。面接は1回ごとに数えます。「まだ少なめ」は結果が3社未満のところで、たまたまの影響が大きいので参考程度に。</p>
        </section>
        <section>
          <h2>いまのヒント</h2>
          <ul className="tips">{adviceOf(jobs).map(t => <li key={t.title}><b>{t.title}</b><p>{t.body}</p></li>)}</ul>
          <div className="consult">
            <h3>もっと詳しく相談する</h3>
            <p>この数字をまとめた相談文を、いつものAIに渡せます。会社名は入りません。</p>
            <button type="button" className="btn main" disabled={!all.sent} onClick={() => copy(consultPrompt(jobs), '相談文をコピーしました')}>相談文をコピー</button>
            {all.sent > 0 && <details><summary>文章を見る</summary><pre>{consultPrompt(jobs)}</pre></details>}
          </div>
        </section>
      </div>
    </>
  );
}
