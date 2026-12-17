// 本物の Postgres（PGlite）に schema.sql を流し、他人のデータに触れないことを確かめる。auth の部分だけ Supabase の代わりを置く。
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';

const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', J = '00000000-0000-4000-8000-000000000001';
const db = new PGlite();
const as = async (uid: string | null, sql: string) => {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; select set_config('test.uid', '${uid ?? ''}', false);`);
  try { return (await db.query<Record<string, unknown>>(sql)).rows; } finally { await db.exec('reset role'); }
};
const put = (uid: string, memo: string, at: number) =>
  as(uid, `insert into shukatsu_jobs (user_id,id,data,updated_at) values ('${uid}','${J}','{"memo":"${memo}"}',${at}) on conflict (user_id,id) do update set data=excluded.data, updated_at=excluded.updated_at`);

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; insert into auth.users values ('${A}'), ('${B}');`);
  const sql = readFileSync('supabase/schema.sql', 'utf8');
  await db.exec(sql); await db.exec(sql); // 2回流しても壊れない
}, 60000);

it('本人の行だけ見え、他人の行は見えない・書けない', async () => {
  await put(A, 'ひみつ', 10);
  expect(await as(A, 'select * from shukatsu_jobs')).toHaveLength(1);
  expect(await as(B, 'select * from shukatsu_jobs')).toHaveLength(0);
  await as(B, 'update shukatsu_jobs set updated_at = 999'); await as(B, 'delete from shukatsu_jobs');
  expect((await as(A, 'select updated_at from shukatsu_jobs'))[0].updated_at).toBe(10);
  await expect(as(B, `insert into shukatsu_jobs (user_id,id,updated_at) values ('${A}',gen_random_uuid(),1)`)).rejects.toThrow();
  await expect(as(null, 'select * from shukatsu_jobs')).rejects.toThrow();
});
it('古い内容では上書きされない', async () => {
  await put(A, '新', 30); await put(A, '旧', 20);
  expect((await as(A, 'select data from shukatsu_jobs'))[0].data).toEqual({ memo: '新' });
});
it('候補の設定も、本人だけが読み書きできる', async () => {
  await as(A, `insert into shukatsu_settings (lists,updated_at) values ('{"industry":["宇宙"]}',5)`);
  expect(await as(A, 'select * from shukatsu_settings')).toHaveLength(1);
  expect(await as(B, 'select * from shukatsu_settings')).toHaveLength(0);
  await expect(as(B, `insert into shukatsu_settings (user_id,updated_at) values ('${A}',9)`)).rejects.toThrow();
  await expect(as(null, 'select * from shukatsu_settings')).rejects.toThrow();
});
it('アカウントを消すと自分のデータだけ消える', async () => {
  await put(B, 'b', 1);
  await expect(as(null, 'select delete_my_account()')).rejects.toThrow();
  await as(A, 'select delete_my_account()');
  expect((await db.query('select user_id from shukatsu_jobs')).rows).toEqual([{ user_id: B }]);
  expect((await db.query('select id from auth.users')).rows).toEqual([{ id: B }]);
});
