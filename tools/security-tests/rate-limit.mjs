import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role; create role authenticator;
create schema auth;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
const dir = path.join(root, 'supabase/migrations');
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  await db.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
}
const U = '11111111-1111-4111-8111-111111111111';
const V = '22222222-2222-4222-8222-222222222222';
await db.query('insert into auth.users values ($1,$2,$3),($4,$5,$6)', [U,'test-a@example.invalid','{}',V,'test-b@example.invalid','{}']);
let checks = 0;
function assert(value, label) {
  if (!value) throw Error('FAIL ' + label);
  console.log('PASS ' + label); checks++;
}
async function actor(id, role = 'authenticated', method = 'POST') {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.method',$2,false)", [id, method]);
  await db.exec('set role ' + role);
}
const hook = () => db.query('select journal_api_guard.check_write_budget()');
async function reject(label, call, code) {
  try { await call(); throw Error('unexpected success'); }
  catch (e) { if (e.code !== code) throw Error(label+': '+e.message+' '+e.code); assert(true,label+' ('+code+')'); }
}
async function counter(u) {
  await db.exec('reset role');
  return (await db.query('select minute_count, hour_count from journal_private.api_write_budget where user_id=$1',[u])).rows[0];
}
async function seed(u, minuteCount, hourCount, minuteOffset='0 minutes', hourOffset='0 hours') {
  await db.exec('reset role');
  await db.query(`insert into journal_private.api_write_budget values
    ($1,date_trunc('minute',clock_timestamp(),'UTC')+$4::interval,$2,
     date_trunc('hour',clock_timestamp(),'UTC')+$5::interval,$3)
  on conflict(user_id) do update set minute_bucket=excluded.minute_bucket,minute_count=excluded.minute_count,
    hour_bucket=excluded.hour_bucket,hour_count=excluded.hour_count`,[u,minuteCount,hourCount,minuteOffset,hourOffset]);
}
await actor(U);
await hook();
assert((await counter(U)).minute_count===1,'first authenticated write consumes one slot');
for (const method of ['POST','PUT','PATCH','DELETE']) {
  await actor(U,'authenticated',method);
  await hook();
}
assert((await counter(U)).hour_count===5,'all four write methods share the account budget');
for (const method of ['GET','HEAD','OPTIONS','']) {
  await actor(U,'authenticated',method); await hook();
}
assert((await counter(U)).hour_count===5,'read and non-write methods do not consume budget');
await actor(U,'authenticated','POST');
await db.exec('begin read only');
await hook();
await db.exec('commit');
assert((await counter(U)).hour_count===5,'read-only POST RPC does not consume or attempt to write');
await actor('', 'anon', 'POST');
await hook();
await reject('anonymous journal write still denied',()=>db.query("delete from public.sessions"),'42501');
await actor(U,'service_role','POST');
await hook();
assert((await counter(U)).hour_count===5,'trusted service role does not consume user budget');
await actor('', 'authenticated','POST');
await reject('missing authenticated subject',hook,'PT401');
await actor(U);
await reject('counter inaccessible to authenticated SELECT',()=>db.query('select * from journal_private.api_write_budget'),'42501');
await reject('counter inaccessible to authenticated DELETE',()=>db.query('delete from journal_private.api_write_budget'),'42501');
await reject('authenticated cannot create objects in hook schema',()=>db.exec('create table journal_api_guard.fake(x int)'),'42501');
// Seed a future bucket solely to make boundary tests deterministic across clock ticks.
// Normal requests never produce future buckets.
await seed(U,29,29,'1 minute','1 hour');
await actor(U);
await hook();
let c=await counter(U);
assert(c.minute_count===30&&c.hour_count===30,'30th write accepted exactly');
await actor(U);
await reject('31st write rejected',hook,'PT429');
c=await counter(U);
assert(c.minute_count===30&&c.hour_count===30,'rejected request leaves counters unchanged');
await actor(V);
await hook();
assert((await counter(V)).hour_count===1,'a different account has its own budget');
await seed(U,30,100,'-1 minute','1 hour');
await actor(U); await hook();
c=await counter(U);
assert(c.minute_count===1&&c.hour_count===101,'expired minute resets only minute counter');
await seed(U,1,299,'1 minute','1 hour');
await actor(U); await hook();
c=await counter(U);
assert(c.hour_count===300,'300th hourly write accepted');
await actor(U);
await reject('301st hourly write rejected even with minute slots remaining',hook,'PT429');
await seed(U,30,300,'-1 minute','-1 hour');
await actor(U); await hook();
c=await counter(U);
assert(c.minute_count===1&&c.hour_count===1,'expired hour and minute both reset');
// Simulated PostgREST transaction: budget and endpoint mutation commit or roll back together.
await seed(U,3,3,'1 minute','1 hour');
await actor(U);
await db.exec('begin');
await hook();
await db.exec('rollback');
c=await counter(U);
assert(c.minute_count===3&&c.hour_count===3,'rollback does not charge a write; limitation documented');
await actor(U);
await db.exec('begin');
await hook();
await db.exec('commit');
assert((await counter(U)).minute_count===4,'committed transaction charges exactly one slot');
// Confirm normal journal RPC still works inside a write transaction.
const gym=(await db.query('select id from public.gyms limit 1')).rows[0].id;
const sessionId='33333333-3333-4333-8333-333333333333';
await actor(U);
await db.exec('begin'); await hook();
await db.query('select public.save_journal_session($1,$2::jsonb)',[U,JSON.stringify({id:sessionId,gym_id:gym,outlet_id:null,session_date:'2026-12-31',duration_min:60,notes:'rate test',routes:[]})]);
await db.exec('commit');
const sessions=(await db.query('select public.get_journal_sessions($1) as sessions',[U])).rows[0].sessions;
assert(sessions.length===1&&sessions[0].notes==='rate test','normal save RPC still works');
assert((await counter(U)).minute_count===5,'normal save consumes one write slot, not one per route');
await actor(U);
await db.exec('begin'); await hook();
try {
  await db.query('update public.sessions set duration_min=-1 where id=$1',[sessionId]);
  throw Error('invalid write unexpectedly succeeded');
} catch (e) {
  if (e.code !== '23514') throw e;
  await db.exec('rollback');
}
assert((await counter(U)).minute_count===5,'failed endpoint write rolls back its charge');
await actor(U);
await db.exec('begin read only'); await hook();
const read=(await db.query('select public.get_journal_sessions($1) as sessions',[U])).rows[0].sessions;
await db.exec('commit');
assert(read.length===1,'read-only journal RPC works even with PostgREST POST');
await db.exec('reset role');
await db.query('delete from auth.users where id=$1',[V]);
assert(!(await counter(V)),'deleting test account removes its counter');
// A deployment must refuse to overwrite another existing hook.
await db.exec("alter role authenticator set pgrst.db_pre_request='public.existing_hook'");
try {
  await db.exec(fs.readFileSync(path.join(dir,'20261231140000_limit_journal_api_writes.sql'),'utf8'));
  throw Error('migration unexpectedly overwrote an existing hook');
} catch (e) {
  if (!String(e.message).includes('different PostgREST pre-request hook')) throw e;
  await db.exec('rollback');
  assert(true,'migration refuses to overwrite an existing pre-request hook');
}
await db.exec("alter role authenticator set pgrst.db_pre_request='journal_api_guard.check_write_budget'");
const results=await db.exec(fs.readFileSync(path.join(root,'verify-journal-rate-limit.sql'),'utf8'));
assert(results[0].rows.length===4&&results[0].rows.every(x=>x.passed===true),'all four read-only configuration and privilege checks pass');
console.log(checks+' rate-limit checks passed');
await db.close();
