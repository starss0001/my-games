import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.TEST_URL||'http://127.0.0.1:8765/';
const executablePath=process.env.CHROMIUM_EXECUTABLE_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
const page=await browser.newPage({viewport:{width:1280,height:900}});
page.on('pageerror',error=>errors.push(error.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
let configured=false;
await page.route(/\/config\.js(?:\?.*)?$/,route=>route.fulfill({contentType:'text/javascript',body:configured?"window.CODE_SURVIVOR_CONFIG={supabaseUrl:'https://example.supabase.co',supabasePublishableKey:'sb_publishable_test',autosaveSeconds:15};":"window.CODE_SURVIVOR_CONFIG={supabaseUrl:'',supabasePublishableKey:'',autosaveSeconds:15};"}));
await page.goto(base);await page.getByText('계정 서버 연결 설정이 필요합니다.').waitFor();
assert.equal(await page.getByRole('button',{name:'게스트로 플레이'}).count(),1);
assert.equal(await page.evaluate(()=>S.hold),1);
await page.screenshot({path:'tests/setup-desktop.png'});
await page.getByLabel('게스트 닉네임',{exact:true}).fill('게스트테스터');
await page.getByRole('button',{name:'게스트로 플레이'}).click();
await page.waitForFunction(()=>S.hold===0&&NAME==='게스트테스터');
assert.equal(await page.evaluate(()=>ACCOUNT.ready),false);
assert.equal(await page.getByRole('button',{name:'지금 저장',exact:true}).isDisabled(),true);
await page.getByRole('button',{name:'로그아웃',exact:true}).click();
await page.getByRole('button',{name:'게스트로 플레이'}).waitFor();
const mock=`
window.supabase={createClient:()=>{
 const read=k=>JSON.parse(sessionStorage.getItem(k)||'null');
 let current=read('TEST_SESSION'),listener=()=>{};
 const store=(k,v)=>sessionStorage.setItem(k,JSON.stringify(v));
 return {auth:{
  onAuthStateChange(cb){listener=cb;return {data:{subscription:{unsubscribe(){}}}}},
  async getSession(){return {data:{session:current}}},
  async getUser(){return {data:{user:current?.user}}},
  async signInWithPassword({email,password}){if(password!=='valid-test-pass')return {error:{message:'bad'}};current={user:{id:email,user_metadata:{nickname:'테스트유저'}}};store('TEST_SESSION',current);listener('SIGNED_IN',current);return {data:{session:current}}},
  async signUp(){return {data:{session:null,user:{id:'new-user'}}}},
  async signOut(){current=null;store('TEST_SESSION',null);listener('SIGNED_OUT',null);return {error:null}},
  async resetPasswordForEmail(){return {error:null}},async updateUser(){return {error:null}}
 },
 from(){return {select(){return {eq(_,id){return {async maybeSingle(){return {data:read('TEST_SAVE_'+id)}}}}}}}},
 async rpc(name,args){
  const key='TEST_SAVE_'+current.user.id,row=read(key);
  if((row?.revision||0)!==args.p_expected_revision)return {error:{code:'40001',message:'save_conflict'}};
  const next={revision:args.p_expected_revision+1,state:args.p_state,updated_at:new Date().toISOString()};store(key,next);return {data:next};
 }
 };
}};
`;
await page.route('**/config.js',route=>route.fulfill({contentType:'text/javascript',body:"window.CODE_SURVIVOR_CONFIG={supabaseUrl:'https://example.supabase.co',supabasePublishableKey:'sb_publishable_test',autosaveSeconds:15};"}));
await page.route('**/vendor/supabase-2.49.1.min.js',route=>route.fulfill({contentType:'text/javascript',body:mock}));
configured=true;
await page.reload();await page.getByRole('button',{name:'로그인하고 플레이'}).waitFor();
await page.getByRole('button',{name:'회원가입',exact:true}).click();
await page.getByLabel('닉네임',{exact:true}).fill('테스터');await page.getByLabel('이메일',{exact:true}).fill('a@example.com');
await page.getByLabel('비밀번호',{exact:true}).fill('valid-test-pass');await page.getByRole('button',{name:'계정 만들기'}).click();
await page.getByText('가입 가능한 주소라면 확인 메일이 발송됩니다. 메일 인증 후 로그인해주세요.').waitFor();
await page.getByLabel('이메일',{exact:true}).fill('a@example.com');await page.getByLabel('비밀번호',{exact:true}).fill('wrong-password');
await page.getByRole('button',{name:'로그인하고 플레이'}).click();await page.getByText('이메일·비밀번호 또는 이메일 인증 여부를 확인해주세요.').waitFor();
await page.getByLabel('비밀번호',{exact:true}).fill('valid-test-pass');await page.getByRole('button',{name:'로그인하고 플레이'}).click();
await page.waitForFunction(()=>ACCOUNT.ready&&S.hold===0&&ACCOUNT.revision>=1);
await page.waitForTimeout(400);
const before=await page.evaluate(()=>({x:S.P.x,y:S.P.y}));
await page.keyboard.down('w');await page.waitForTimeout(300);await page.keyboard.up('w');
const after=await page.evaluate(()=>({x:S.P.x,y:S.P.y}));assert.ok(Math.hypot(after.x-before.x,after.y-before.y)>0,'game movement works');
await page.evaluate(()=>{S.coin=1234;S.lv=7;S.inv.int=18;S.wl=[{k:0,enh:3},{k:10,enh:2}];});
await page.getByRole('button',{name:'지금 저장',exact:true}).click();
await page.waitForFunction(()=>!ACCOUNT.saving&&ACCOUNT.revision>=2);
// Reload the same account: boot should go straight into restored gameplay.
page.on('dialog',dialog=>dialog.accept());await page.reload();
await page.waitForFunction(()=>ACCOUNT.ready&&S.hold===0);
assert.deepEqual(await page.evaluate(()=>[S.coin,S.lv,S.inv.int,S.wl[1].enh]),[1234,7,18,2]);
assert.equal(await page.getByRole('button',{name:'로그인하고 플레이'}).count(),0);
await page.screenshot({path:'tests/restored-game.png'});
await page.getByRole('button',{name:'로그아웃',exact:true}).click();await page.getByRole('button',{name:'로그인하고 플레이'}).waitFor();
await page.getByLabel('이메일',{exact:true}).fill('b@example.com');await page.getByLabel('비밀번호',{exact:true}).fill('valid-test-pass');
await page.getByRole('button',{name:'로그인하고 플레이'}).click();await page.waitForFunction(()=>ACCOUNT.ready&&S.hold===0);
assert.equal(await page.evaluate(()=>S.coin),0,'new account does not inherit A save');
await page.getByRole('button',{name:'로그아웃',exact:true}).click();await page.getByRole('button',{name:'로그인하고 플레이'}).waitFor();
await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tests/login-mobile.png'});
const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth,card:document.querySelector('.auth-card').getBoundingClientRect().width}));
assert.ok(dims.card<=dims.width);assert.equal(errors.length,0,errors.join('\n'));
fs.writeFileSync('tests/browser-result.json',JSON.stringify({passed:true,checks:['missing-config gate','no guest entry','email signup confirmation UI','invalid credentials rejected','login to live Three.js game','WASD movement','manual cloud save mock','refresh automatic restore','second account isolation','logout','mobile login layout'],note:'Supabase SDK mocked only inside test browser. Not a live hosted Auth/DB acceptance test.',errors},null,2)+'\n');
console.log('Browser checks passed; no page or console errors.');
await browser.close();
