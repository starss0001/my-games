'use strict';
function accountPause(){
  if(S)S.hold=1;
  for(const k in keys)keys[k]=0;
  releaseGameLock();
}
function accountCard(body){
  accountPause();
  $('mn').style.display='none';$('mn').className='';
  const overlay=$('ov');overlay.style.display='flex';overlay.innerHTML='<section class="auth-card">'+body+'</section>';
}
function accountMessage(message){const element=$('authMessage');if(element)element.textContent=message||'';}
function accountLoading(message){accountCard('<h1>CODE SURVIVOR</h1><p role="status">'+escapeHTML(message)+'</p>');}
function startGuest(nickname){
  const name=String(nickname||'').trim().replace(/[\u0000-\u001f]/g,'').slice(0,12);
  if(!name)return accountMessage('닉네임을 입력해주세요.');
  reset();S.hold=0;NAME=name;friendData={friends:[],blocked:[]};mouseSensitivity=.004;gameSettings={sound:true,screenShake:true};
  $('accountName').textContent='게스트 · '+NAME;$('cloudStatus').textContent='게스트 플레이 · 저장 안 됨';$('cloudStatus').className='';
  $('saveNow').disabled=true;$('logoutNow').disabled=false;$('mn').style.display='none';$('ov').style.display='none';
  NET_PEERS={};LP.h='';
}
function guestForm(){return `<form id="guestForm" class="guest-form"><label>게스트 닉네임<input id="guestNickname" type="text" maxlength="12" required autocomplete="nickname" placeholder="1~12자"></label><button class="primary" type="submit">게스트로 플레이</button><p class="auth-help">게스트 진행은 저장되지 않습니다. 닉네임만 게임 안에 표시됩니다.</p></form>`}
function accountGate(message='',mode='login'){
  if(mode==='setup'){
    accountCard('<h1>CODE SURVIVOR</h1><p>계정 서버 연결 설정이 필요합니다.</p><div class="auth-message" id="authMessage"></div><p>계정 플레이는 서버 설정 후 사용할 수 있습니다.</p>'+guestForm()+'<button id="retrySetup">계정 서버 다시 확인</button>');
    accountMessage(message);$('guestForm').onsubmit=e=>{e.preventDefault();startGuest($('guestNickname').value)};$('retrySetup').onclick=()=>location.reload();return;
  }
  const signup=mode==='signup';
  accountCard(`<h1>CODE SURVIVOR</h1><p>&gt;_ 내 계정으로 이어서 플레이</p>
    <div class="auth-tabs"><button type="button" id="tabLogin" class="${signup?'':'on'}">로그인</button><button type="button" id="tabSignup" class="${signup?'on':''}">회원가입</button></div>
    <form id="authForm">
      ${signup?'<label>닉네임<input id="accountNickname" type="text" maxlength="12" required autocomplete="nickname" placeholder="1~12자"></label>':''}
      <label>이메일<input id="accountEmail" type="email" required autocomplete="email" placeholder="name@example.com"></label>
      <label>비밀번호<input id="accountPassword" type="password" minlength="${signup?'10':'1'}" required autocomplete="${signup?'new-password':'current-password'}" placeholder="${signup?'10자 이상':'비밀번호'}"></label>
      <div id="authMessage" class="auth-message" role="status" aria-live="polite"></div>
      <button class="primary" id="authSubmit" type="submit">${signup?'계정 만들기':'로그인하고 플레이'}</button>
    </form>
    ${signup?'':'<button id="forgotPassword" class="subtle" type="button">비밀번호 재설정 메일 받기</button>'+guestForm()}
    <p class="auth-help">로그인 상태가 유지되면 다음 접속 때 자동으로 시작합니다. 공용 기기에서는 로그아웃해주세요. 계정과 저장 데이터는 이 게임 운영자의 Supabase 프로젝트에서 처리됩니다.</p>`);
  accountMessage(message);
  $('tabLogin').onclick=()=>accountGate('','login');$('tabSignup').onclick=()=>accountGate('','signup');
  const guest=$('guestForm');if(guest)guest.onsubmit=event=>{event.preventDefault();startGuest($('guestNickname').value)};
  $('authForm').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget,button=$('authSubmit'),email=$('accountEmail').value,password=$('accountPassword').value,nickname=$('accountNickname')?.value||'';
    button.disabled=true;form.setAttribute('aria-busy','true');accountMessage('계정 확인 중…');
    try{if(signup)await ACCOUNT.signup(email,password,nickname);else await ACCOUNT.login(email,password);}
    catch(error){accountMessage(error.message||'로그인하지 못했어요. 다시 시도해주세요.');}
    finally{button.disabled=false;form.removeAttribute('aria-busy');}
  };
  const forgot=$('forgotPassword');
  if(forgot)forgot.onclick=async()=>{
    forgot.disabled=true;
    try{accountMessage(await ACCOUNT.resetPassword($('accountEmail').value));}
    catch(error){accountMessage(error.message);}
    finally{forgot.disabled=false;}
  };
}
function accountRecovery(){
  accountCard('<h1>비밀번호 재설정</h1><form id="recoveryForm"><label>새 비밀번호<input id="newPassword" type="password" minlength="10" required autocomplete="new-password" placeholder="10자 이상"></label><div id="authMessage" class="auth-message" role="status"></div><button id="updatePassword" class="primary" type="submit">변경하고 플레이</button></form>');
  $('recoveryForm').onsubmit=async event=>{
    event.preventDefault();const button=$('updatePassword');button.disabled=true;
    try{await ACCOUNT.updatePassword($('newPassword').value);}
    catch(error){accountMessage(error.message);}
    finally{button.disabled=false;}
  };
}
function accountBlocked(message){
  accountCard('<h1>데이터 보호를 위해 멈췄어요</h1><div id="authMessage" class="auth-message" role="alert"></div><button id="retrySave" class="primary">저장 다시 시도</button><button id="reloadCloud" class="subtle">서버 데이터 다시 불러오기</button><p>다시 불러오면 이 창의 미저장 변경 대신 서버의 최신 데이터를 사용합니다.</p><button id="blockedLogout" class="subtle">로그아웃</button>');
  accountMessage(message);
  $('retrySave').disabled=!ACCOUNT?.ready;
  $('retrySave').onclick=async()=>{
    const button=$('retrySave');button.disabled=true;
    if(await ACCOUNT.save()){S.hold=0;S.menu=0;$('ov').style.display='none';if(S.over)showOv();}
    else {button.disabled=false;accountMessage('저장하지 못했어요. 연결을 확인하거나 서버 데이터를 다시 불러오세요.');}
  };
  $('reloadCloud').onclick=()=>ACCOUNT.reload();$('blockedLogout').onclick=()=>ACCOUNT.logout();
}
function showAccountHome(){
  if(!ACCOUNT?.ready){accountGate('로그인이 필요합니다.');return;}
  accountCard('<h1>CODE SURVIVOR</h1><p class="auth-details">'+escapeHTML(NAME)+' · Lv.'+S.lv+' · '+S.coin+'코인</p><p>게임 진행은 로그인한 계정에 저장됩니다.</p><button id="continueGame" class="primary">이어서 플레이</button><button id="homeSave" class="subtle">지금 저장</button><button id="homeLogout" class="subtle">로그아웃</button><p class="auth-help">WASD 이동 · 마우스 시점 · 클릭 input() → print()<br>Space 대시 · G 건물 · M 지도 · B 가방 · C 스텟<br>Shift 마우스 고정 · Esc 설정</p>');
  $('continueGame').onclick=()=>{if(S.over){showOv();return;}S.hold=0;S.menu=0;$('ov').style.display='none';};
  $('homeSave').onclick=async()=>{const button=$('homeSave');button.disabled=true;const success=await ACCOUNT.save();button.disabled=false;button.textContent=success?'저장 완료':'저장 실패 · 다시 시도';};
  $('homeLogout').onclick=()=>ACCOUNT.logout();
}
ACCOUNT=createCloudAccount(window.CODE_SURVIVOR_CONFIG,window.supabase,{
  pause:accountPause,loading:accountLoading,gate:accountGate,blocked:accountBlocked,recovery:accountRecovery,
  redirectUrl:()=>location.origin+location.pathname,
  isRecovery:()=>new URLSearchParams(location.hash.slice(1)).get('type')==='recovery',
  status:(message,kind)=>{$('cloudStatus').textContent=message;$('cloudStatus').className=kind||'';},
  restore:(raw,user)=>{
    // Validate first. A corrupt/newer save must never be replaced by a fresh character.
    const normalized=raw?GameProgress.normalize(raw):null;
    reset();S.hold=1;
    if(normalized){
      GameProgress.restore(S,normalized,{positionOk:ok,checkpoint:id=>{
        const coordinates=CPS[id];if(!coordinates)return null;
        return {id,x:coordinates[0]*K,y:coordinates[1]*K,nm:REG.find(r=>r.id===id)?.nm||'리스폰'};
      }});
      friendData=normalized.social;mouseSensitivity=normalized.settings.mouseSensitivity;
      gameSettings={sound:normalized.settings.sound,screenShake:normalized.settings.screenShake};
    }else {friendData={friends:[],blocked:[]};mouseSensitivity=.004;gameSettings={sound:true,screenShake:true};}
    NAME=normalized?.profile.nickname||String(user.user_metadata?.nickname||'플레이어').replace(/[\u0000-\u001f]/g,'').slice(0,12)||'플레이어';
    LP.h='';$('bm').style.display='none';NET_PEERS={};
  },
  snapshot:()=>GameProgress.pack(S,{nickname:NAME,settings:{...gameSettings,mouseSensitivity},social:friendData}),
  started:()=>{
    $('accountName').textContent=NAME;$('saveNow').disabled=false;$('logoutNow').disabled=false;
    $('mn').style.display='none';$('ov').style.display='none';S.hold=0;
  },
  signedOut:()=>{
    reset();S.hold=1;NAME='플레이어';friendData={friends:[],blocked:[]};LP.h='';
    NET_PEERS={};if(NET){NET.close();NET=null;}
    $('accountName').textContent='계정 연결';$('saveNow').disabled=true;$('logoutNow').disabled=true;
  }
});
$('saveNow').onclick=async()=>{const button=$('saveNow');button.disabled=true;await ACCOUNT.save();button.disabled=!ACCOUNT.ready;};
$('logoutNow').onclick=()=>{if(!ACCOUNT.ready){reset();S.hold=1;NAME='플레이어';$('accountName').textContent='계정 연결';$('logoutNow').disabled=true;accountGate('게스트 플레이를 종료했습니다.');}else ACCOUNT.logout();};
const autosaveSeconds=Math.max(10,Math.min(120,Number(window.CODE_SURVIVOR_CONFIG?.autosaveSeconds)||15));
setInterval(()=>{if(ACCOUNT.ready)ACCOUNT.save();},autosaveSeconds*1000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&ACCOUNT.ready){ACCOUNT.save();accountPause();}
  else if(!document.hidden&&ACCOUNT.ready&&S.hold&&!S.over)showAccountHome();
});
window.addEventListener('pagehide',()=>{if(ACCOUNT.ready)ACCOUNT.save();});
window.addEventListener('beforeunload',event=>{if(ACCOUNT.saving||ACCOUNT.dirty){event.preventDefault();event.returnValue='';}});
window.addEventListener('offline',()=>{
  if(!ACCOUNT.ready)return;
  accountPause();accountBlocked('인터넷이 끊겼습니다. 마지막 서버 저장 이후 변경은 아직 저장되지 않았어요. 재연결 후 저장 다시 시도를 눌러주세요.');
  $('cloudStatus').textContent='오프라인 · 미저장';$('cloudStatus').className='error';
});
window.addEventListener('online',()=>{if(ACCOUNT.ready){$('cloudStatus').textContent='재연결됨 · 저장 다시 시도를 눌러주세요.';}});
ACCOUNT.start().catch(()=>accountGate('계정 연결에 실패했습니다. 새로고침 후 다시 시도해주세요.'));
