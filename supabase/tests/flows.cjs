const { PGlite }=require('@electric-sql/pglite');
const assert=require('node:assert/strict');
async function test(sql,seed) {
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,invited_at timestamptz,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 insert into auth.users(id,invited_at,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001',now(),now()),
 ('00000000-0000-4000-8000-000000000002',now(),now()),
 ('00000000-0000-4000-8000-000000000003',null,now());`);
 await db.exec(sql);await db.exec(seed);await db.exec(seed);
 const as=async n=>db.exec("set role authenticated;set request.jwt.claim.sub='00000000-0000-4000-8000-00000000000"+n+"'");
 const query=async q=>(await db.query('select '+q+' as result')).rows[0].result;
 const feed=()=>query('sh_feed()');
 await db.exec('set role anon');await assert.rejects(feed,/permission denied/);
 await as(3);await assert.rejects(feed,/приглашение/);
 await as(1);await assert.rejects(()=>db.query('select * from shodim.meetings'),/permission denied/);
 let data=await feed();assert.equal(data.length,10);assert(data.every(e=>e.point===null&&e.fictional));
 await query("sh_profile('{"+
 '"nickname":"Саша","interests":[1,84],"radius":5,"district":"","strict_match":true,"birth_date":"1996-03-02"'+
 "}')");assert.equal((await query('sh_profile()')).nickname,'Саша');
 const set=x=>query("sh_decide(2,'"+x+"')");
 await set("saved");await assert.rejects(()=>query('sh_chat(2)'),/участников/);
 await set('joined');await set('joined');assert.equal((await feed()).find(e=>e.id===2).taken,4);
 assert((await feed()).find(e=>e.id===2).point);
 assert.equal((await query("sh_chat(2,'Проверка')")).length,1);
 await as(2);await assert.rejects(()=>set('joined'),/мест/);
 await assert.rejects(()=>query('sh_chat(2)'),/участников/);
 await as(1);await set('leave');await assert.rejects(()=>query('sh_chat(2)'),/участников/);
 await as(2);await set('joined');
 let draft={title:'Тест встречи',kind:2,capacity:5,area:'Сад',district:'Центральный',lat:59.93,lon:30.31,point:'У входа',details:'Без оплаты',starts:new Date(Date.now()+86400000).toISOString()};
 let id=await query("sh_create('"+JSON.stringify(draft)+"')");assert.equal((await feed()).length,11);
 await as(1);assert.equal((await feed()).length,10);await assert.rejects(()=>query('sh_cancel('+id+')'),/организатора/);
 await as(2);await query('sh_cancel('+id+')');
 console.log('PASS: access, seed x2, profile, save, join, capacity, private point, chat, leave, creation, ownership');
 await db.close()
}
const fs=require('node:fs');
test(fs.readFileSync('supabase/migrations/20260101000000_shodim.sql','utf8'),fs.readFileSync('supabase/seed.sql','utf8')).catch(e=>{ console.error(e.message); process.exitCode=1 })
