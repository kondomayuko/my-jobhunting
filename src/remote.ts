import type { SupabaseClient } from '@supabase/supabase-js';
import type { Job, Lists } from './model';
import type { Theme } from './theme';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const cloudReady = !!(URL_ && KEY);
export const googleReady = cloudReady && import.meta.env.VITE_GOOGLE_LOGIN === 'true';

let client: Promise<SupabaseClient> | null = null;
export const supabase = () => (client ??= import('@supabase/supabase-js').then(m => m.createClient(URL_!, KEY!)));

/** 同期の相手。テストではメモリ上の代わりを渡す。 */
export interface Remote {
  pullJobs(): Promise<unknown[]>;
  pushJobs(jobs: Job[]): Promise<void>;
  pullTheme(): Promise<{ theme: unknown; at: number } | null>;
  pushTheme(theme: Theme, at: number): Promise<void>;
  pullLists(): Promise<{ lists: unknown; at: number } | null>;
  pushLists(lists: Lists, at: number): Promise<void>;
}

export function cloudRemote(uid: string): Remote {
  return {
    async pullJobs() {
      const db = await supabase(), out: unknown[] = [], size = 500;
      for (let from = 0; ; from += size) {
        const { data, error } = await db.from('shukatsu_jobs').select('id,data,updated_at,deleted').eq('user_id', uid).order('id').range(from, from + size - 1);
        if (error) throw error;
        for (const r of data) out.push({ ...r.data, id: r.id, updatedAt: Number(r.updated_at), deleted: r.deleted });
        if (data.length < size) return out;
      }
    },
    async pushJobs(jobs) {
      const db = await supabase();
      for (let i = 0; i < jobs.length; i += 200) {
        const rows = jobs.slice(i, i + 200).map(({ deleted, ...j }) => ({ user_id: uid, id: j.id, updated_at: j.updatedAt, deleted: !!deleted, data: deleted ? {} : j }));
        const { error } = await db.from('shukatsu_jobs').upsert(rows, { onConflict: 'user_id,id' });
        if (error) throw error;
      }
    },
    async pullTheme() {
      const { data, error } = await (await supabase()).from('mymode_profiles').select('theme,updated_at').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      return data ? { theme: data.theme, at: Number(data.updated_at) } : null;
    },
    async pushTheme(theme, at) {
      const { error } = await (await supabase()).from('mymode_profiles').upsert({ user_id: uid, theme, updated_at: at }, { onConflict: 'user_id' });
      if (error) throw error;
    },
    async pullLists() {
      const { data, error } = await (await supabase()).from('shukatsu_settings').select('lists,updated_at').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      return data ? { lists: data.lists, at: Number(data.updated_at) } : null;
    },
    async pushLists(lists, at) {
      const { error } = await (await supabase()).from('shukatsu_settings').upsert({ user_id: uid, lists, updated_at: at }, { onConflict: 'user_id' });
      if (error) throw error;
    },
  };
}
