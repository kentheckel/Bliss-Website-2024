// Disposable Postgres only. Install @electric-sql/pglite or set PGLITE_MODULE to its entry point.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
const migrate=name=>db.exec(readFileSync('supabase/migrations/'+name+'.sql','utf8'));
const [me,friend,privateFriend,pending,stranger]='abcde'.split('').map(ch=>ch.repeat(64));
async function registry(actor,command={}){
  const {rows}=await db.query("select public.wikitcg_registry($1,'registry',null,$2) as data",
    [actor,JSON.stringify(command)]);
  return rows[0].data;
}
try{
  await db.exec('create role anon; create role authenticated; create role service_role;');
  await migrate('20261207015000_wikitcg_live_exchange');
  await migrate('20261213170000_wikitcg_population');
  await migrate('20261230015350_wikitcg_friend_tables');
  await db.exec(`
    set search_path=wikitcg_live,pg_catalog;
    grant usage on schema wikitcg_live to service_role;
    alter table prints add column expires_at timestamptz;
    create table profiles(owner_hash text primary key,name text,avatar text,deck_pins jsonb,stats jsonb);
    create table market_sales(id bigint generated always as identity primary key,serial text,subject text,
      finish text,grade int,price int,sold_at timestamptz,game_trade boolean,buyer text,seller text);
    create table auction_lots(id uuid primary key default gen_random_uuid(),serial text references prints,
      seller text,opening int,price int,ends timestamptz,leader text,closed boolean,delivered boolean);

    insert into profiles(owner_hash,name) values ('${me}','Owner'),('${friend}','Robin'),
      ('${privateFriend}','Hidden'),('${pending}','Requested'),('${stranger}','Unknown');
    insert into social_profiles(owner_hash,sharing) select owner_hash,owner_hash<>'${privateFriend}' from profiles;
    insert into friendships(sender,recipient,accepted) values ('${friend}','${me}',true),
      ('${me}','${privateFriend}',true),('${me}','${pending}',false);

    insert into prints(serial,subject,finish,grade,owner_hash,ask,expires_at,retired) values
      ('11111111111111111111zwood','cube','Full Art',0,'${friend}',2300,now()+interval '1 hour',false),
      ('22222222222222222222','cube','Standard',2,'${me}',500,now()-interval '1 hour',false),
      ('33333333333333333333','cube','Standard',3,'${me}',null,null,true),
      ('44444444444444444444','cube','Standard',4,'dealer:Sample',80,null,false),
      ('55555555555555555555','cube','Standard',5,'collector:Sample',null,null,false),
      ('66666666666666666666abcdef123456','luna','Standard',6,'${me}',100,null,false);

    -- Simulate an old save that still claims a traded print, a retired print and dealer inventory.
    insert into registered_prints
      select md5(serial),subject,finish,substr(serial,21),grade,'${me}',md5('profile/${me}')
      from prints where subject='cube';
    insert into registered_prints values
      (md5('bbbbbbbbbbbbbbbbbbbbztwelve'),'cube','Full Art','ztwelve',12,'${me}',md5('profile/${me}')),
      (md5('77777777777777777777zice'),'cube','Full Art','zice',999999,'${me}',md5('profile/${me}')),
      (md5('88888888888888888888'),'cube','Standard','',8,'${privateFriend}',md5('profile/${privateFriend}')),
      (md5('99999999999999999999'),'cube','Standard','',9,'${pending}',md5('profile/${pending}')),
      (md5('aaaaaaaaaaaaaaaaaaaa'),'cube','Standard','',9,'${stranger}',md5('profile/${stranger}'));

    insert into market_sales(serial,subject,finish,grade,price,sold_at,game_trade,buyer,seller)
      select serial,subject,finish,grade,price,sale_time,npc,md5('profile/${friend}'),md5('profile/${me}')
      from prints cross join (values
        (900,'2026-12-15 10:00:00+00'::timestamptz,false),
        (9900,now(),true),(100,null,false),(0,now(),false)
      ) as sales(price,sale_time,npc) where grade in (0,6);
  `);
  await migrate('20270101150000_wikitcg_registry');
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(registry(me),{code:'42501'});
    await db.exec('reset role');
  }
  await db.exec('set role service_role');
  await assert.rejects(db.query('select * from wikitcg_live.registered_prints'),{code:'42501'});
  const all=await registry(me);
  assert.deepEqual(await registry('dealer:Sample'),{rows:[],sales:[],collectors:{}});
  assert.equal(all.rows.length,7);
  assert.equal(all.rows.find(row=>row[0]==='luna')[3],'','UUID tail is not an edition suffix');
  assert.equal(all.sales.find(row=>row[0]==='luna')[3],'');
  assert.deepEqual(all.collectors,{cube:5,luna:1});
  assert.equal(all.sales.length,2);
  const cube=await registry(me,{subject:'cube'});
  assert.deepEqual(cube.collectors,{cube:5});
  assert.deepEqual(cube.rows.map(row=>row[2]).sort((a,b)=>a-b),[0,2,8,9,9,999999]);
  assert.deepEqual(cube.rows.find(row=>row[2]===0),['cube','Full Art',0,'zwood',2300,false,'Robin']);
  assert.equal(cube.rows.find(row=>row[2]===2)[4],null,'expired ask');
  assert.equal(cube.rows.find(row=>row[2]===999999)[3],'zice');
  assert.deepEqual(cube.rows.filter(row=>row[5]).map(row=>row[2]).sort((a,b)=>a-b),[2,999999]);
  assert.equal(cube.sales.length,1);
  assert.deepEqual(cube.sales[0].slice(0,5),['cube','Full Art',0,'zwood',900]);
  assert.equal(Date.parse(cube.sales[0][5]),Date.parse('2026-12-15T10:00:00Z'));
  assert.doesNotMatch(JSON.stringify(all),/Hidden|Requested|Unknown|[a-f0-9]{20}/,'private names and serials');
  assert.doesNotMatch(JSON.stringify(await registry(stranger)),/Robin|Owner|Hidden|Requested/);
  const missing=await registry(me,{subject:'absent'});
  assert.deepEqual(missing.rows,[]);
  assert.deepEqual(missing.sales,[]);
  await db.exec('reset role');
  await db.exec(`update social_profiles set sharing=false where owner_hash='${friend}'`);
  assert.doesNotMatch(JSON.stringify(await registry(me)),/Robin/);
  await db.exec(`
    insert into prints(serial,subject,finish,grade,owner_hash) values
      ('12121212121212121212','luna','Standard',13,'auction:escrow'),
      ('13131313131313131313','luna','Standard',14,'auction:escrow'),
      ('14141414141414141414','luna','Standard',15,'auction:escrow');
    insert into auction_lots(serial,seller,leader,closed,delivered) values
      ('12121212121212121212','${me}',null,false,false),
      ('13131313131313131313','dealer:Sample',null,false,false),
      ('14141414141414141414','${me}','${friend}',true,false);
  `);
  const lots=await registry(friend,{subject:'luna'});
  assert.deepEqual(lots.rows.map(row=>row[2]).sort((a,b)=>a-b),[6,13,15]);
  assert.deepEqual(lots.rows.filter(row=>row[5]).map(row=>row[2]),[15]);
  assert.equal(lots.collectors.luna,2,'unsettled auction escrow is not an extra collector');
  console.log('Registry deduplication, collector visibility, sales and permissions passed.');
}finally{
  await db.close();
}
