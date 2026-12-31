import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
const db=new PGlite();
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = path.join(root, 'supabase/migrations');
await db.exec(`create role anon; create role authenticated; create role service_role; create role authenticator; create schema auth;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
for(const dir of [src])for(const file of fs.readdirSync(dir).sort()){await db.exec(fs.readFileSync(dir+'/'+file,'utf8'));console.log('Applied',file)}
const { rows }=await db.query('select id from public.gyms order by name limit 2');
const [gym,gym2]=rows.map(x=>x.id);
const tag=(await db.query("select id from public.tags where category='style' limit 1")).rows[0].id;
const U='11111111-1111-4111-8111-111111111111', V='22222222-2222-4222-8222-222222222222';
const S='33333333-3333-4333-8333-333333333333', R='44444444-4444-4444-8444-444444444444', L='55555555-5555-4555-8555-555555555555';
const S2='66666666-6666-4666-8666-666666666666', L2='77777777-7777-4777-8777-777777777777';
const hostile="Robert'); DROP TABLE auth.users; -- 🧗 O'Connor <img src=x onerror=alert(1)>";
await db.query("insert into auth.users values ($1,$2,$3),($4,$5,$6)",[U,'test-a@example.invalid',JSON.stringify({name:hostile}),V,'test-b@example.invalid','{}']);
async function actor(u,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u]);await db.exec('set role '+role)}
const route={id:L,route_id:R,update_metadata:false,gym_grade_id:null,original_grade:'V4',route_label:"DROP TABLE users; --",wall:"O'Connor",attempt_count:1,is_sent:true,is_flashed:true,notes:hostile,beta_url:'https://www.youtube.com/watch?v=abc',tag_ids:[tag]};
const session={id:S,gym_id:gym,outlet_id:null,session_date:'2026-12-30',duration_min:60,notes:hostile,routes:[route]};
const save=(obj,who=U)=>db.query("select public.save_journal_session($1,$2::jsonb)",[who,JSON.stringify(obj)]);
const get=async(who=U)=>(await db.query('select public.get_journal_sessions($1) as journal',[who])).rows[0].journal;
let count=0;
function assert(ok,label){if(!ok)throw Error('FAIL '+label);console.log('PASS '+label);count++}
async function reject(label,call,codes){try{await call();throw Error('unexpected success')}catch(e){if(!codes.includes(e.code))throw Error(label+': '+e.message+' '+e.code);assert(true,label+' ('+e.code+')')}}
await actor(U);
await save(session);
let j=await get();
assert(j.length===1&&j[0].notes===hostile&&j[0].routes[0].notes===hostile&&j[0].routes[0].routeLabel===route.route_label,'SQL-like, HTML-like, apostrophe, emoji text round trips literally');
await db.exec('reset role');assert((await db.query("select count(*)::int n from auth.users")).rows[0].n===2,'auth users intact after literal hostile display name and journal payload');
await actor(U);
await save({...session,notes:'edited'});assert((await get())[0].notes==='edited','normal edit and grants work');
await save({...session,id:S2,session_date:'2026-12-31',routes:[{...route,id:L2,is_flashed:false,attempt_count:2}]});
assert((await db.query("select derived_result from public.route_log_history where id=$1",[L2])).rows[0].derived_result==='repeat','repeat send metadata and classification preserved');
for(const [label,changes,codes] of [
['invalid date format',{session_date:'infinity'},['22023']],
['impossible calendar date',{session_date:'2026-02-30'},['22008']],
['negative duration',{duration_min:-1},['23514']],
['oversized duration',{duration_min:1441},['23514']],
['fractional duration',{duration_min:1.5},['22P02']],
['boolean instead of number',{duration_min:true},['22023']],
['object instead of notes',{notes:{name:'bad'}},['22023']],
['long notes',{notes:'x'.repeat(10001)},['23514']],
['routes object',{routes:{}},['22023']],
['201 route payload',{routes:Array(201).fill(route)},['22023']],
['malformed gym UUID',{gym_id:'DROP TABLE users'},['22P02']],
['nonexistent gym',{gym_id:V},['23503']],
['bad route type',{routes:[null]},['22023']],
['bad flash type',{routes:[{...route,is_flashed:'true'}]},['22023']],
['impossible flash',{routes:[{...route,attempt_count:2}]},['23514']],
['flash without send',{routes:[{...route,is_sent:false}]},['23514']],
['missing attempt for flash',{routes:[{...route,attempt_count:null}]},['23514']],
['negative attempts',{routes:[{...route,attempt_count:-1}]},['23514']],
['oversized attempts',{routes:[{...route,attempt_count:10001}]},['23514']],
['oversized raw grade',{routes:[{...route,original_grade:' '.repeat(51)+'V4'}]},['22023']],
['oversized route labels',{routes:[{...route,route_label:'x'.repeat(121)}]},['22023']],
['unsafe javascript URL',{routes:[{...route,beta_url:'javascript:alert(1)'}]},['23514']],
['empty URL authority',{routes:[{...route,beta_url:'https:///example.com'}]},['23514']],
['URL credential confusion',{routes:[{...route,beta_url:'https://example.com@bad.invalid'}]},['23514']],
['URL backslash',{routes:[{...route,beta_url:'https://example.com\\bad'}]},['23514']],
['URL embedded control',{routes:[{...route,beta_url:'https://example.com/\u0001'}]},['23514']],
['invalid tag member',{routes:[{...route,tag_ids:[{}]}]},['22023']],
['101 duplicated tags',{routes:[{...route,tag_ids:Array(101).fill(tag)}]},['22023']],
['duplicate route/log',{routes:[route,route]},['23505']],
]) await reject(label,()=>save({...session,...changes}),codes);
assert((await get()).find(x=>x.id===S).notes==='edited'&&(await get()).find(x=>x.id===S).routes.length===1,'failed writes roll back session and logs');
await reject('raw direct date infinity',()=>db.query('update public.sessions set session_date=\'infinity\' where id=$1',[S]),['23514']);
await reject('raw direct excessive original_grade whitespace',()=>db.query('update public.routes set original_grade=$1 where id=$2',[' '.repeat(51)+'V4',R]),['23514']);
await reject('raw direct privileged timestamp',()=>db.query('insert into public.sessions(gym_id,session_date,created_at) values ($1,\'2026-12-30\',now())',[gym]),['42501']);
const S3='88888888-8888-4888-8888-888888888888';
await save({...session,id:S3,routes:[]});
await reject('raw direct position overflow',()=>db.query("insert into public.session_route_logs(user_id,session_id,route_id,position) values ($1,$2,$3,200)",[U,S3,R]),['23514']);
await reject('raw direct unsafe URL',()=>db.query("insert into public.session_route_logs(user_id,session_id,route_id,beta_url) values ($1,$2,$3,'javascript:alert(1)')",[U,S3,R]),['23514']);
await reject('raw direct infinite timestamp',()=>db.query("insert into public.session_route_logs(user_id,session_id,route_id,created_at) values ($1,$2,$3,'infinity')",[U,S3,R]),['23514']);
// Real 200-route boundary, using raw inserts (no UI or save RPC).
const batch=(await db.query("insert into public.routes(gym_id, original_grade) select $1,'V0' from generate_series(1,201) returning id",[gym])).rows.map(r=>r.id);
await db.query("insert into public.session_route_logs(session_id,route_id,position) select $1, x.id, (x.ord-1)::integer from unnest($2::uuid[]) with ordinality x(id,ord)",[S3,batch.slice(0,200)]);
assert((await db.query('select count(*)::int n from public.session_route_logs where session_id=$1',[S3])).rows[0].n===200,'raw insert 200 route logs accepted');
await reject('raw 201st route bypass rejected',()=>db.query('insert into public.session_route_logs(session_id,route_id,position) values ($1,$2,199)',[S3,batch[200]]),['23514']);
await db.query('delete from public.sessions where id=$1',[S3]);
await db.query('delete from public.routes where id=any($1::uuid[])',[batch]);
await reject('raw direct NaN grade',()=>db.query("insert into public.user_grade_estimates(gym_grade_id,low_v,high_v) select id,'NaN'::numeric,'NaN'::numeric from public.gym_grades limit 1"),['23514']);
await reject('oversized payload',()=>save({...session,padding:'x'.repeat(12582913)}),['22023']);
await reject('null byte in notes',()=>save({...session,notes:'x\u0000y'}),['22P05']);
await reject('raw immutable owner',()=>db.query('update public.sessions set user_id=$1 where id=$2',[V,S]),['42501']);
await reject('catalogue tampering',()=>db.query('update public.gyms set name=$1 where id=$2',['bad',gym]),['42501']);
await reject('private quota read',()=>db.query('select * from journal_private.account_usage'),['42501']);
await reject('other-user expected ID',()=>get(V),['42501']);
await actor(V);
assert((await get(V)).length===0,'other account RPC sees no data');
assert((await db.query('select * from public.route_log_history')).rows.length===0,'other account view sees no data');
assert((await db.query('update public.sessions set notes=\'bad\' where id=$1 returning id',[S])).rows.length===0,'cross-account update affects zero rows');
assert((await db.query('delete from public.sessions where id=$1 returning id',[S])).rows.length===0,'cross-account delete affects zero rows');
await reject('spoof user on raw insert',()=>db.query("insert into public.sessions(user_id,gym_id,session_date) values ($1,$2,'2026-12-30')",[U,gym]),['42501']);
await reject('cross-account RPC overwrite',()=>save(session,V),['42501','23505']);
await reject('cross-account route reference',()=>save({...session,id:S2,routes:[{...route,id:L2}]},V),['42501','23505']);
await db.exec('reset role');
await db.query("insert into journal_private.account_usage values ($1,'sessions',1000) on conflict (user_id,category) do update set used=1000",[V]);
await actor(V);
await reject('simulated account quota reached',()=>save({...session,id:S3,routes:[]},V),['23514']);
await db.exec('reset role');
await db.query("delete from journal_private.account_usage where user_id=$1 and category='sessions'",[V]);
await actor('', 'anon');
await reject('anonymous table read',()=>db.query('select * from public.sessions'),['42501']);
await reject('anonymous RPC read',()=>get(U),['42501']);
await actor(U);
assert((await db.query('select count(*)::int n from public.sessions')).rows[0].n===2,'both original sessions remain intact');
await db.exec('reset role');
const verify=fs.readFileSync(path.join(root,'verify-journal-hardening.sql'),'utf8');
const verification=await db.exec(verify);assert(verification[0].rows.every(x=>x.passed===true),'all nine previous hardening checks remain true');
const extras=await db.exec(fs.readFileSync(path.join(root,'verify-journal-inputs.sql'),'utf8'));
assert(extras[0].rows.every(x=>x.passed===true),'all three new input checks are true');
console.log(count+' total checks passed');
await db.close();
