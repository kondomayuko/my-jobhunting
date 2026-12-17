import { useSyncExternalStore } from 'react';
import { type Data, emptyData, mergeJobs, parseData, putJobs, putLists, putTheme, syncOnce } from './data';
import { type Job, type ListKey, type Lists, normalizeJob, normalizeLists, sameName } from './model';
import { cloudReady, cloudRemote, supabase } from './remote';
import { applyTheme, normalizeTheme, type Theme } from './theme';

export type User = { id: string; email: string };
type State = { data: Data; user: User | null; needsLogin: boolean; sync: 'off' | 'syncing' | 'ok' | 'error'; saveError: boolean; guestJobs: number };

const PRE = 'my-shukatsu:v1:';
const LAST = 'my-shukatsu:user';
const key = (u: User | null) => PRE + (u?.id ?? 'guest');
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const live = (d: Data) => Object.values(d.jobs).filter(j => !j.deleted);

function lastUser(): User | null {
  if (!cloudReady) return null;
  try { const u = JSON.parse(read(LAST) ?? 'null'); return u && typeof u.id === 'string' ? { id: u.id, email: String(u.email ?? '') } : null; } catch { return null; }
}

const first = lastUser();
let state: State = { data: parseData(read(key(first))), user: first, needsLogin: !!first, sync: first ? 'syncing' : 'off', saveError: false, guestJobs: 0 };
const subs = new Set<() => void>();
function set(p: Partial<State>) {
  if (p.data && p.data.theme.color !== state.data.theme.color) applyTheme(p.data.theme);
  state = { ...state, ...p };
  subs.forEach(f => f());
}
function setData(data: Data) {
  let saveError = false;
  try { localStorage.setItem(key(state.user), JSON.stringify(data)); } catch { saveError = true; }
  set({ data, saveError });
}
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state);
export const getState = () => state;

// ---- 変更 ----
let timer = 0;
const soon = () => { clearTimeout(timer); timer = window.setTimeout(sync, 800); };
export function saveJobs(jobs: Job[]) { setData(putJobs(state.data, jobs)); soon(); }
export const removeJob = (j: Job) => saveJobs([{ ...j, deleted: true }]);
export function saveTheme(t: Partial<Theme>) { setData(putTheme(state.data, { ...state.data.theme, ...t })); soon(); }
export function saveLists(l: Partial<Lists>) { setData(putLists(state.data, { ...state.data.lists, ...l })); soon(); }
/** その分類の名前を使っている求人 */
export const jobsNamed = (k: ListKey, name: string) => live(state.data).filter(j => sameName(j[k], name));
/** 候補の名前を変え、使っている求人も同じ名前にそろえる（分析で別々に数えないため） */
export function renameChoice(k: ListKey, from: string, to: string) {
  const used = jobsNamed(k, from);
  saveLists({ [k]: state.data.lists[k].map(x => (x === from ? to : x)) });
  if (used.length) saveJobs(used.map(j => ({ ...j, [k]: to })));
}
export function removeSamples() {
  const jobs = Object.fromEntries(Object.entries(state.data.jobs).filter(([, j]) => !j.sample));
  setData({ ...state.data, jobs });
}

// ---- 同期 ----
let running = false, again = false;
export async function sync() {
  const u = state.user;
  if (!u || state.needsLogin) return;
  if (running) { again = true; return; }
  running = true;
  set({ sync: 'syncing' });
  const alive = () => state.user?.id === u.id;
  try {
    await syncOnce(cloudRemote(u.id), () => state.data, setData, alive);
    if (alive()) set({ sync: 'ok' });
  } catch (e) {
    console.warn('同期できませんでした', e);
    if (alive()) set({ sync: 'error' });
  } finally {
    running = false;
    if (again) { again = false; void sync(); }
  }
}

function enter(u: User) {
  if (state.user?.id !== u.id) set({ user: u, data: parseData(read(key(u))) });
  try { localStorage.setItem(LAST, JSON.stringify(u)); } catch { /* 次回もログイン画面から入れる */ }
  const guest = parseData(read(key(null)));
  set({ user: u, needsLogin: false, guestJobs: live(guest).filter(j => !j.sample).length });
  void sync();
}
/** ログイン前にこの端末で入れた求人を、アカウントへ移す（本人が選んだときだけ） */
export function takeGuest(yes: boolean) {
  if (yes) {
    const g = parseData(read(key(null)));
    if (g.listsAt > state.data.listsAt) setData({ ...state.data, lists: g.lists, listsAt: g.listsAt, listsDirty: true });
    saveJobs(live(g).filter(j => !j.sample && !state.data.jobs[j.id]));
    if (!state.saveError) localStorage.removeItem(key(null));
  }
  set({ guestJobs: 0 });
}

export async function start() {
  applyTheme(state.data.theme);
  window.addEventListener('storage', e => {
    if (e.key !== key(state.user) || !e.newValue) return;
    const other = parseData(e.newValue);
    const d = mergeJobs(state.data, Object.values(other.jobs));
    const t = other.themeAt > d.themeAt ? { theme: other.theme, themeAt: other.themeAt, themeDirty: other.themeDirty } : {};
    const l = other.listsAt > d.listsAt ? { lists: other.lists, listsAt: other.listsAt, listsDirty: other.listsDirty } : {};
    set({ data: { ...d, ...t, ...l, dirty: { ...d.dirty, ...other.dirty } } });
  });
  if (!cloudReady) return;
  const wake = () => { if (document.visibilityState === 'visible') void sync(); };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  setInterval(wake, 60_000);
  const db = await supabase();
  db.auth.onAuthStateChange((event, s) => {
    // この中で Supabase を直接呼ぶと止まることがあるので、いったん外へ出す
    if (s?.user) setTimeout(() => { if (state.needsLogin || state.user?.id !== s.user.id) enter({ id: s.user.id, email: s.user.email ?? '' }); }, 0);
    else if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') setTimeout(() => { if (state.user) set({ needsLogin: true, sync: 'error' }); }, 0);
  });
}

// ---- ログイン ----
const here = () => location.origin + location.pathname;
export async function sendCode(email: string) {
  const { error } = await (await supabase()).auth.signInWithOtp({ email, options: { emailRedirectTo: here() } });
  if (error) throw error;
}
export async function checkCode(email: string, token: string) {
  const { error } = await (await supabase()).auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}
export async function googleLogin() {
  const { error } = await (await supabase()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here() } });
  if (error) throw error;
}
function leave() {
  const old = key(state.user);
  localStorage.removeItem(LAST);
  localStorage.removeItem(old);
  set({ user: null, needsLogin: false, sync: 'off', guestJobs: 0, data: parseData(read(key(null))) });
}
export const unsynced = () => Object.keys(state.data.dirty).length + (state.data.themeDirty ? 1 : 0) + (state.data.listsDirty ? 1 : 0);
export async function logout() {
  await (await supabase()).auth.signOut({ scope: 'local' });
  leave();
}
export async function deleteAccount() {
  const db = await supabase();
  const { error } = await db.rpc('delete_my_account');
  if (error) throw error;
  await db.auth.signOut({ scope: 'local' });
  leave();
}

// ---- バックアップ ----
export function exportJson(): string {
  return JSON.stringify({ app: 'my-shukatsu', version: 1, theme: state.data.theme, lists: state.data.lists, jobs: live(state.data).filter(j => !j.sample) }, null, 2);
}
export function importJson(src: string): number {
  const o = JSON.parse(src);
  if (o?.app !== 'my-shukatsu' || !Array.isArray(o.jobs)) throw new Error('format');
  const jobs = o.jobs.map(normalizeJob).filter((j: Job | null): j is Job => !!j && !j.deleted);
  // いまの内容のほうが新しいものは上書きしない
  const use = jobs.filter((j: Job) => { const m = state.data.jobs[j.id]; return !m || m.deleted || j.updatedAt > m.updatedAt; });
  saveJobs(use);
  if (o.theme) saveTheme(normalizeTheme(o.theme));
  if (o.lists) saveLists(normalizeLists(o.lists));
  return use.length;
}
export function clearDevice() { localStorage.removeItem(key(null)); set({ data: emptyData() }); applyTheme(state.data.theme); }
