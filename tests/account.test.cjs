const test=require('node:test');
const assert=require('node:assert/strict');
const create=require('../cloud-account.js');
const Progress=require('../progress.js');
const config={supabaseUrl:'https://test.supabase.co',supabasePublishableKey:'sb_publishable_testkey'};
const tick=()=>new Promise(resolve=>setTimeout(resolve,5));
function sample(n=3){return {version:1,progress:{lv:n,coin:100,wl:[{k:10,enh:4}],pots:{hp:[1,6]},player:{x:2100,y:1400,hp:15,wp:0},checkpoints:[0,1],cooldownUntil:{1:103000}},profile:{nickname:'예찬'},settings:{sound:false},social:{friends:['친구'],blocked:[]}};}
function harness({session=null,rows={},loadError=null,rpcError=null}={}){
  let callback=()=>{},current=session,payload=sample(),calls=[],states=[],loaded=[],startCount=0,blocked=[],paused=0;
  const client={auth:{
    onAuthStateChange:cb=>{callback=cb;return {data:{subscription:{unsubscribe(){}}}};},
    getSession:async()=>({data:{session:current}}),
    getUser:async()=>({data:{user:current?.user}}),
    signInWithPassword:async({email})=>{current={user:{id:email}};callback('SIGNED_IN',current);return {data:{session:current}};},
    signUp:async()=>({data:{session:null,user:{id:'new'}}}),
    signOut:async()=>{current=null;callback('SIGNED_OUT',null);return {error:null};},
    resetPasswordForEmail:async()=>({error:null}),updateUser:async()=>({error:null})
  },from:()=>({select:()=>({eq:(_,id)=>({maybeSingle:async()=>({data:rows[id]||null,error:loadError})})})}),
  rpc:async(name,args)=>{
    calls.push({name,args,user:current?.user.id});
    await tick();if(rpcError)return {error:rpcError};
    const row=rows[current.user.id];
    if((row?.revision||0)!==args.p_expected_revision)return {error:{code:'40001',message:'save_conflict'}};
    const saved={revision:args.p_expected_revision+1,state:args.p_state,updated_at:new Date().toISOString()};rows[current.user.id]=saved;
    return {data:saved};
  }};
  const ui={pause:()=>paused++,status:(s,k)=>states.push([s,k]),loading:()=>{},gate:()=>{},blocked:m=>blocked.push(m),recovery:()=>{},redirectUrl:()=> 'https://user.github.io/game/',
    restore:(s,u)=>{if(s)Progress.normalize(s);loaded.push([s,u.id]);payload=s||sample(1);},snapshot:()=>payload,started:()=>startCount++,signedOut:()=>{payload=sample(1);}};
  const account=create(config,{createClient:()=>client},ui);
  return {account,rows,calls,states,loaded,blocked,get startCount(){return startCount;},setPayload:p=>payload=p,emit:(e,s)=>callback(e,s),get paused(){return paused;}};
}
test('missing backend configuration blocks entry without a guest fallback',async()=>{
 let gate,started=false;const a=create({},null,{pause(){},status(){},gate:m=>gate=m,started:()=>started=true});
 await a.start();assert.match(gate,/config.js/);assert.equal(started,false);assert.equal(a.ready,false);assert.equal(await a.save(),false);
});
test('existing session loads correct account before starting; does not reset on token refresh',async()=>{
 const a=harness({session:{user:{id:'A'}},rows:{A:{revision:5,state:sample(8)}}});await a.account.start();
 assert.equal(a.loaded[0][0].progress.lv,8);assert.equal(a.account.revision,5);assert.equal(a.startCount,1);
 a.emit('SIGNED_IN',{user:{id:'A'}});a.emit('TOKEN_REFRESHED',{user:{id:'A'}});await tick();assert.equal(a.startCount,1);
});
test('save failures on load never create or overwrite a character',async()=>{
 const a=harness({session:{user:{id:'A'}},loadError:{code:'42P01'}});await a.account.start();
 assert.equal(a.account.ready,false);assert.equal(a.calls.length,0);assert.equal(a.startCount,0);assert.equal(a.blocked.length,1);
});
test('new account is persisted and simultaneous save requests are serialized',async()=>{
 const a=harness({session:{user:{id:'A'}}});await a.account.start();assert.equal(a.account.revision,1);
 const one=a.account.save();const two=a.account.save();await Promise.all([one,two]);assert.equal(a.account.revision,3);
 assert.deepEqual(a.calls.map(c=>c.args.p_expected_revision),[0,1,2]);
});
test('accounts A and B never restore each other; logout flushes first',async()=>{
 const a=harness({session:{user:{id:'A'}},rows:{A:{revision:1,state:sample(9)},B:{revision:4,state:sample(2)}}});await a.account.start();
 a.setPayload(sample(10));await a.account.logout();assert.equal(a.rows.A.state.progress.lv,10);
 await a.account.login('B','password');assert.equal(a.loaded.at(-1)[1],'B');assert.equal(a.loaded.at(-1)[0].progress.lv,2);
 assert.equal(a.account.revision,4);
});
test('concurrent device stale revision is rejected, freezes gameplay and does not overwrite',async()=>{
 const rows={A:{revision:1,state:sample(3)}};
 const a=harness({session:{user:{id:'A'}},rows});await a.account.start();rows.A={revision:2,state:sample(5)};
 a.setPayload(sample(20));assert.equal(await a.account.save(),false);assert.equal(a.account.ready,false);assert.equal(rows.A.state.progress.lv,5);
 assert.match(a.blocked[0],/다른 창/);
});
test('network save failure remains visible and does not report success',async()=>{
 const a=harness({session:{user:{id:'A'}},rows:{A:{revision:1,state:sample()}},rpcError:{message:'offline'}});await a.account.start();
 assert.equal(await a.account.save(),false);assert.match(a.states.at(-1)[0],/저장 실패/);assert.equal(a.account.revision,1);
});
test('unknown save version blocks automatic loading and cannot be overwritten',async()=>{
 const a=harness({session:{user:{id:'A'}},rows:{A:{revision:1,state:{version:99,progress:{}}}}});await a.account.start();
 assert.equal(a.account.ready,false);assert.equal(a.calls.length,0);assert.match(a.blocked[0],/지원하지 않는 저장 버전/);
});
test('format excludes runtime mobs, functions and tokens; sanitizes and restores cooldown by wall time',()=>{
 const normalized=Progress.normalize(sample());assert.equal(normalized.progress.wl[0].enh,4);assert.equal(normalized.settings.sound,false);
 const S={P:{z:0},cps:[{id:0,x:2079,y:1330}],t:0};
 Progress.restore(S,sample(),{now:100000,positionOk:()=>false,checkpoint:()=>({id:1,x:10,y:20})});
 assert.equal(S.P.x,2079);assert.equal(S.bossCooldowns[1],3);assert.equal(S.cps.length,2);assert.equal(S.P.ld,null);assert.deepEqual(S.q,[]);
 const packed=Progress.pack(S,{nickname:'예찬'},100000);assert.doesNotThrow(()=>JSON.stringify(packed));assert.equal('mobs' in packed.progress,false);
 assert.equal(packed.progress.cooldownUntil[1],103000);assert.equal(packed.progress.pots.hp[1],6);
 assert.throws(()=>Progress.normalize({version:2,progress:{}}));
});

test('password recovery link opens reset form before any save load or gameplay',async()=>{
 let recovery=0,started=0;
 const client={auth:{onAuthStateChange:()=>({data:{subscription:{}}}),getSession:async()=>({data:{session:{user:{id:'A'}}}})},from:()=>{throw new Error('must not load during recovery');}};
 const account=create(config,{createClient:()=>client},{pause(){},status(){},isRecovery:()=>true,recovery:()=>recovery++,started:()=>started++});
 await account.start();assert.equal(recovery,1);assert.equal(started,0);assert.equal(account.ready,false);
});
