// 端末の中のデータと、同期のときの重ね合わせ。画面にも通信にも依存しない。
import { DEFAULT_LISTS, type Job, type Lists, normalizeJob, normalizeLists } from './model';
import type { Remote } from './remote';
import { DEFAULT_THEME, type Theme, normalizeTheme } from './theme';

export type Data = { jobs: Record<string, Job>; dirty: Record<string, true>; theme: Theme; themeAt: number; themeDirty: boolean; lists: Lists; listsAt: number; listsDirty: boolean };
export const emptyData = (): Data => ({ jobs: {}, dirty: {}, theme: DEFAULT_THEME, themeAt: 0, themeDirty: false, lists: DEFAULT_LISTS, listsAt: 0, listsDirty: false });

export function parseData(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    for (const x of Object.values(o.jobs ?? {})) { const j = normalizeJob(x); if (j) d.jobs[j.id] = j; }
    for (const id of Object.keys(o.dirty ?? {})) if (d.jobs[id]) d.dirty[id] = true;
    d.theme = normalizeTheme(o.theme);
    d.themeAt = Number(o.themeAt) || 0;
    d.themeDirty = !!o.themeDirty;
    d.lists = normalizeLists(o.lists);
    d.listsAt = Number(o.listsAt) || 0;
    d.listsDirty = !!o.listsDirty;
  } catch { /* 壊れていたら空から始める */ }
  return d;
}

/** 変更する。時計がずれた端末があっても、あとからの変更が必ず新しくなる。 */
export function putJobs(d: Data, jobs: Job[]): Data {
  const n = { ...d, jobs: { ...d.jobs }, dirty: { ...d.dirty } };
  for (const j of jobs) {
    n.jobs[j.id] = { ...j, updatedAt: Math.max(Date.now(), (d.jobs[j.id]?.updatedAt ?? 0) + 1) };
    if (j.sample) delete n.dirty[j.id]; else n.dirty[j.id] = true; // サンプルは同期しない
  }
  return n;
}
export const putTheme = (d: Data, theme: Theme): Data => ({ ...d, theme, themeAt: Math.max(Date.now(), d.themeAt + 1), themeDirty: true });
export const putLists = (d: Data, lists: Lists): Data => ({ ...d, lists: normalizeLists(lists), listsAt: Math.max(Date.now(), d.listsAt + 1), listsDirty: true });

/** 1件ずつ、新しいほうを残す */
export function mergeJobs(d: Data, incoming: unknown[]): Data {
  const n = { ...d, jobs: { ...d.jobs }, dirty: { ...d.dirty } };
  for (const x of incoming) {
    const j = normalizeJob(x);
    if (!j) continue;
    const mine = n.jobs[j.id];
    if (!mine || j.updatedAt > mine.updatedAt) { n.jobs[j.id] = j; delete n.dirty[j.id]; }
  }
  return n;
}

/** get/set は常に最新のデータを読む。通信中に画面で変更しても失わない。 */
export async function syncOnce(remote: Remote, get: () => Data, set: (d: Data) => void, alive: () => boolean): Promise<void> {
  const [rows, t, l] = await Promise.all([remote.pullJobs(), remote.pullTheme(), remote.pullLists()]);
  if (!alive()) return;
  let d = mergeJobs(get(), rows);
  if (t && t.at > d.themeAt) d = { ...d, theme: normalizeTheme(t.theme), themeAt: t.at, themeDirty: false };
  if (l && l.at > d.listsAt) d = { ...d, lists: normalizeLists(l.lists), listsAt: l.at, listsDirty: false };
  set(d);

  const send = Object.keys(d.dirty).map(id => d.jobs[id]).filter(Boolean);
  if (send.length) {
    await remote.pushJobs(send);
    if (!alive()) return;
    const now = get(), dirty = { ...now.dirty };
    for (const j of send) if (now.jobs[j.id]?.updatedAt === j.updatedAt) delete dirty[j.id];
    set({ ...now, dirty });
  }
  if (d.themeDirty) {
    await remote.pushTheme(d.theme, d.themeAt);
    if (!alive()) return;
    const now = get();
    if (now.themeAt === d.themeAt) set({ ...now, themeDirty: false });
  }
  if (d.listsDirty) {
    await remote.pushLists(d.lists, d.listsAt);
    if (!alive()) return;
    const now = get();
    if (now.listsAt === d.listsAt) set({ ...now, listsDirty: false });
  }
}
