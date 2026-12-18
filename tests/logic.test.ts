import { describe, expect, it } from 'vitest';
import { type Data, emptyData, parseData, putJobs, putLists, syncOnce } from '../src/data';
import { buildPicks, collectPrompt } from '../src/importer';
import { DEFAULT_LISTS, type Job, LIST_KEYS, matchList, moveTo, newJob, normalizeJob, normalizeLists } from '../src/model';
import type { Remote } from '../src/remote';
import { adviceOf, consultPrompt, distance, petStage, reachedGoal, stepsOf, groupRows, rateRow, todaySteps } from '../src/stats';
import { growth, PET_IDS, PETS } from '../src/pets';
import { AREA, land, visitors } from '../src/Pixels';
import { contrast, DEFAULT_THEME, FAMILIES, normalizeTheme, themeVars, TONES } from '../src/theme';

const job = (p: Partial<Job> = {}) => newJob({ company: 'A社', role: '営業', industry: 'メーカー', ...p });

describe('状況の進め方', () => {
  it('飛ばした段階を補い、戻すと先の記録を消す', () => {
    let j = moveTo(job(), 'interview', 2, '2026-05-01');
    expect(j.history.map(h => h.stage + (h.round ?? ''))).toEqual(['todo', 'applied', 'interview1', 'interview2']);
    j = moveTo(j, 'applied', 0, '2026-05-02');
    expect(j.history.map(h => h.stage)).toEqual(['todo', 'applied']);
    expect(moveTo(j, 'inbox').history).toEqual([]);
  });
  it('内定のあとに決めると、内定の記録も残る', () => {
    const j = moveTo(moveTo(job(), 'offer'), 'accepted');
    expect(j.history.map(h => h.stage)).toEqual(['todo', 'applied', 'offer', 'accepted']);
    expect(moveTo(j, 'rejected').history.map(h => h.stage)).toEqual(['todo', 'applied', 'offer', 'rejected']);
  });
  it('応募しない→応募するに変えても、「決める」の一歩は1つ', () => {
    expect(stepsOf([moveTo(moveTo(job(), 'passed'), 'todo')])).toHaveLength(1);
  });
  it('歩幅は、振り分け1・応募2・面接3・結果3。お見送りも内定も同じ', () => {
    expect(distance(stepsOf([moveTo(job(), 'passed')]))).toBe(1);
    expect(distance(stepsOf([moveTo(job(), 'applied')]))).toBe(3);
    expect(distance(stepsOf([moveTo(job(), 'interview', 2)]))).toBe(9);
    expect(distance(stepsOf([moveTo(moveTo(job(), 'interview', 1), 'rejected')]))).toBe(distance(stepsOf([moveTo(moveTo(job(), 'interview', 1), 'offer')])));
    // 内定が出たらゴール。歩数が少なくても、相棒は大人になる
    expect(reachedGoal([moveTo(job(), 'applied')])).toBe(false);
    expect(petStage([moveTo(job(), 'offer')])).toBe(2);
    expect(petStage([moveTo(moveTo(job(), 'offer'), 'declined')])).toBe(0);
    // 30件を振り分けただけでは、ひとつめの場所も歩ききらない
    expect(distance(stepsOf(Array.from({ length: 30 }, () => moveTo(job(), 'passed'))))).toBeLessThan(AREA);
  });
});

describe('通過率', () => {
  const jobs = [
    moveTo(job(), 'applied'), // 返事待ち: 分母に入れない
    moveTo(moveTo(job(), 'applied'), 'rejected'), // 書類×
    moveTo(moveTo(job(), 'applied'), 'declined'), // 書類前に辞退: 入れない
    moveTo(moveTo(job(), 'interview', 1), 'rejected'), // 書類○ 一次×
    moveTo(moveTo(job(), 'interview', 2), 'accepted'), // 書類○ 一次○ 二次○
    moveTo(job(), 'interview', 2), // 書類○ 一次○ 二次は待ち
    moveTo(job(), 'passed'), job(),
  ];
  it('書類と面接を数える', () => {
    expect(rateRow('x', jobs)).toMatchObject({ sent: 6, waiting: 2, offers: 1, paper: { pass: 3, total: 4 }, interview: { pass: 3, total: 4 } });
  });
  it('業界ごとに分かれ、相談文に会社名が入らない', () => {
    const more = [...jobs, moveTo(job({ industry: '商社', company: 'ひみつ社' }), 'applied')];
    expect(groupRows(more, 'industry').map(r => r.name)).toEqual(['メーカー', '商社']);
    expect(consultPrompt(more)).not.toMatch(/ひみつ社|A社/);
  });
  it('記録がなくても、アドバイスと今日の一歩が出る', () => {
    expect(adviceOf([])).toHaveLength(1);
    expect(todaySteps([])[0].go).toBe('add');
    expect(adviceOf(jobs).length).toBeGreaterThan(0);
  });
});

describe('AIの返事の読み取り', () => {
  it('指示文の例そのものが読める', () => {
    const { picks, bad } = buildPicks(collectPrompt(DEFAULT_LISTS), [], '2026-01-01');
    expect(bad).toBe(0);
    expect(picks).toHaveLength(1);
    expect(picks[0].job).toMatchObject({ company: 'サンプル株式会社', industry: 'IT・ソフトウェア', jobType: '営業', fit: 'stretch', posted: '2026-01-15' });
  });
  it('指示文に、編集した候補が全部入り、例も候補から選ばれる', () => {
    const mine = normalizeLists({ industry: ['宇宙', ' 宇宙 ', '農業'], jobType: [] });
    expect(mine).toEqual({ industry: ['宇宙', '農業'], jobType: DEFAULT_LISTS.jobType });
    const p = collectPrompt(mine);
    for (const k of LIST_KEYS) for (const x of mine[k]) expect(p).toContain(`  - ${x}\n`);
    expect(p).not.toContain('IT・ソフトウェア');
    expect(buildPicks(p, []).picks[0].job).toMatchObject({ industry: '宇宙', jobType: '営業' });
  });
  it('AIの書き方のゆれを候補にそろえ、決められないものはそのまま残す', () => {
    const { industry, jobType } = DEFAULT_LISTS;
    expect(matchList('IT', industry)).toBe('IT・ソフトウェア');
    expect(matchList('ＩＴ/ソフトウェア', industry)).toBe('IT・ソフトウェア');
    expect(matchList('宇宙開発', industry)).toBe('宇宙開発');
    expect(matchList('', industry)).toBe('');
    expect(matchList('医療', ['医療・福祉', '医療・研究'])).toBe('医療');
    expect(matchList('PM', jobType)).toBe('プロダクト・PM');
    const { picks } = buildPicks('[{"会社名":"H社","職種名":"営業担当","業界":"金融","職種":"営業"}]', []);
    expect(picks[0].job).toMatchObject({ industry: '金融・保険', jobType: '営業' });
  });
  it('前後の文章、曲がった引用符、余分なカンマ、途切れた最後の1件があっても読む', () => {
    const src = 'どうぞ！```json\n[{“company”: “B社”, “role”: “企画”, “url”: “[求人](https://b.example/jobs/1?utm_source=x)”,},{"会社名":"C社","職種名":"人事","deadline":"2026/3/5"},{"company":"D社","ro';
    const { picks, bad } = buildPicks(src, [], '2026-01-01');
    expect(picks.map(p => p.job.company)).toEqual(['B社', 'C社']);
    expect(picks[0].job.url).toBe('https://b.example/jobs/1');
    expect(picks[1].job.deadline).toBe('2026-03-05');
    expect(bad).toBe(1);
  });
  it('重複・似たもの・締め切り過ぎ・危ないリンクを分ける', () => {
    const have = [job({ company: '株式会社E', role: 'セールス', url: 'https://e.example/1' })];
    const src = JSON.stringify([{ company: 'E', role: 'セールス', url: 'https://e.example/1' }, { company: 'E', role: 'デザイナー', url: 'https://e.example/1' }, { company: 'F', role: '営業', deadline: '2025-01-01' }, { company: 'G', role: '営業', url: 'javascript:alert(1)' }]);
    const { picks } = buildPicks(src, have, '2026-01-01');
    expect(picks.map(p => p.kind)).toEqual(['dup', 'near', 'near', 'new']);
    expect(picks[3].job.url).toBe('');
  });
  it('空の返事と、関係ない文', () => {
    expect(buildPicks('該当なし []', []).empty).toBe(true);
    expect(buildPicks('こんにちは', [])).toMatchObject({ picks: [], bad: 0, empty: false });
  });
});

describe('色', () => {
  const odd = ['#000000', '#ffffff', '#ffff00', '#0000ff', '#ff0000', '#777777', '#00ff88'].map(c => ({ palette: { base: c, decide: c, applied: c, interview: c, result: c } }));
  it('どの色を選んでも文字が読める', () => {
    for (const { palette } of [...Object.values(FAMILIES), ...odd]) {
      const v = themeVars(palette);
      for (const bg of ['--bg', '--surface', '--sunk']) for (const fg of ['--ink', '--muted', '--deep']) expect(contrast(v[fg], v[bg]), `${palette.base} ${fg} ${bg}`).toBeGreaterThanOrEqual(4.5);
      for (const k of TONES) expect(contrast(v[`--${k}-ink`], v[`--${k}`]), k).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('おかしな色は標準に戻す', () => {
    expect(normalizeTheme({ color: 'red;}', pet: 'toString' })).toEqual(DEFAULT_THEME);
    expect(normalizeTheme(null)).toEqual(DEFAULT_THEME);
    expect(normalizeTheme({ color: 'red', pet: 'dog' })).toEqual({ color: 'red', pet: 'dog' });
    expect(normalizeTheme('blue')).toEqual({ color: 'blue', pet: 'cat' }); // 前の保存の形
  });
});

it('相棒の絵は、マス目の大きさと色がそろっている', () => {
  for (const p of PET_IDS) {
    const arts = [{ rows: PETS[p].face, color: PETS[p].color, w: 11 }, ...PETS[p].stages.map((s, i) => ({ ...s, w: i ? 13 : 9 }))];
    for (const { rows, color, w } of arts) for (const r of rows) {
      expect(r.length, p + r).toBe(w);
      for (const c of r) if (c !== '.') expect(color[c], p + c).toBeTruthy();
    }
    const h = PETS[p].stages.map(s => s.rows.length);
    expect(h[0] < h[1] && h[1] < h[2], p).toBe(true); // 育つほど大きい
  }
  expect([0, 14, 15, 59, 60, 500].map(growth)).toEqual([0, 0, 1, 1, 2, 2]);
});

it('景色は、どの場所でも歩くほど変わっていく', () => {
  const walk = (n: number) => Array.from({ length: n }, (_, i) => ({ kind: 'decide' as const, at: i + 1 }));
  for (let area = 0; area < 6; area++) {
    const seen = Array.from({ length: AREA + 1 }, (_, n) => JSON.stringify(land(area, walk(n), n)));
    expect(new Set(seen).size).toBe(AREA + 1);
    expect(visitors(area, 0)).toEqual([]);
    expect(JSON.stringify(land(area, walk(3), 3, true))).not.toBe(seen[3]); // ゴールの門
    expect(visitors(area, AREA).length).toBeGreaterThan(visitors(area, AREA / 3).length);
  }
});

describe('2台の同期', () => {
  function server() {
    const rows = new Map<string, Job>();
    let theme: { theme: unknown; at: number } | null = null, lists: { lists: unknown; at: number } | null = null;
    const r: Remote = {
      pullJobs: async () => [...rows.values()].map(j => structuredClone(j)),
      pushJobs: async js => { for (const j of js) if (!rows.has(j.id) || j.updatedAt >= rows.get(j.id)!.updatedAt) rows.set(j.id, structuredClone(j)); },
      pullTheme: async () => theme, pushTheme: async (t, at) => { if (!theme || at >= theme.at) theme = { theme: t, at }; },
      pullLists: async () => lists, pushLists: async (l, at) => { if (!lists || at >= lists.at) lists = { lists: l, at }; },
    };
    return r;
  }
  const device = (r: Remote) => {
    let d: Data = emptyData();
    return { get: () => d, put: (j: Job) => { d = putJobs(d, [j]); }, choose: (industry: string[]) => { d = putLists(d, { ...d.lists, industry }); }, sync: () => syncOnce(r, () => d, n => { d = n; }, () => true) };
  };
  it('追加・更新・削除が伝わる。あとの変更が勝つ', async () => {
    const r = server(), pc = device(r), sp = device(r), j = job();
    pc.put(j); await pc.sync(); await sp.sync();
    expect(sp.get().jobs[j.id].company).toBe('A社');
    pc.put({ ...pc.get().jobs[j.id], memo: '古い' });
    sp.put({ ...sp.get().jobs[j.id], memo: '途中' }); sp.put({ ...sp.get().jobs[j.id], memo: '新しい' });
    await sp.sync(); await pc.sync(); await sp.sync();
    expect(pc.get().jobs[j.id].memo).toBe('新しい');
    expect(Object.keys(pc.get().dirty)).toHaveLength(0);
    pc.put({ ...pc.get().jobs[j.id], deleted: true }); await pc.sync(); await sp.sync();
    expect(sp.get().jobs[j.id].deleted).toBe(true);
  });
  it('編集した候補も、もう1台に伝わる', async () => {
    const r = server(), pc = device(r), sp = device(r);
    pc.choose(['宇宙', 'その他']); await pc.sync(); await sp.sync();
    expect(sp.get().lists.industry).toEqual(['宇宙', 'その他']);
    expect(pc.get().listsDirty).toBe(false);
  });
  it('送っている間に変えた内容も失わない', async () => {
    const r = server(), pc = device(r), j = job();
    pc.put(j);
    const slow: Remote = { ...r, pushJobs: async js => { await r.pushJobs(js); pc.put({ ...pc.get().jobs[j.id], memo: '送信中の変更' }); } };
    await syncOnce(slow, pc.get, d => { for (const k of Object.keys(pc.get())) (pc.get() as never as Record<string, unknown>)[k] = (d as never as Record<string, unknown>)[k]; }, () => true);
    expect(pc.get().jobs[j.id].memo).toBe('送信中の変更');
    expect(pc.get().dirty[j.id]).toBe(true);
  });
  it('サンプルは送らない。保存して読み直しても同じ', () => {
    let d = putJobs(emptyData(), [job({ sample: true })]);
    expect(Object.keys(d.dirty)).toHaveLength(0);
    d = putJobs(d, [moveTo(job({ memo: 'x' }), 'interview', 2)]);
    d = putLists(d, { ...d.lists, jobType: ['研究'] });
    expect(parseData(JSON.stringify(d))).toEqual(d);
    expect(parseData('{壊れた')).toEqual(emptyData());
    expect(normalizeJob({ id: 'x' })).toBeNull();
  });
});
