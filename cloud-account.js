/* Supabase-backed account saves for a static GitHub Pages game. */
(function(root,factory){
  const create=factory();
  if(typeof module==='object'&&module.exports)module.exports=create;
  else root.createCloudAccount=create;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  return function createCloudAccount(config,sdk,ui){
    let client=null,user=null,revision=0,ready=false,loading=null,loadingId=null;
    let generation=0,saveJob=null,saveAgain=false,debounce=null,lastSnapshot='';
    let authBusy=false,recovering=!!ui.isRecovery?.(),loggingOut=false,subscription=null;
    function status(message,kind=''){ui.status(message,kind);}
    function configured(){
      return typeof config?.supabaseUrl==='string'&&/^https:\/\/[a-zA-Z0-9.-]+(?::\d+)?\/?$/.test(config.supabaseUrl)&&
        typeof config?.supabasePublishableKey==='string'&&/^sb_publishable_[a-zA-Z0-9_-]+$/.test(config.supabasePublishableKey);
    }
    function resetIdentity(){generation++;ready=false;user=null;revision=0;lastSnapshot='';clearTimeout(debounce);ui.pause();ui.signedOut();}
    function friendly(error){
      if(error?.code==='40001'||String(error?.message).includes('save_conflict'))return '다른 창이나 기기에서 더 최근에 저장했어요. 덮어쓰지 않았습니다. 다시 불러오세요.';
      if(error?.code==='42P01'||error?.code==='PGRST202')return '저장 DB 설정이 필요해요. 운영자가 database/setup.sql을 먼저 실행해야 합니다.';
      if(error?.status===401||error?.code==='PGRST301')return '로그인 세션을 확인할 수 없어요. 다시 로그인해주세요.';
      if(error?.code==='save_version_unsupported'||error?.message==='save_version_unsupported')return '지원하지 않는 저장 버전입니다. 기존 데이터를 덮어쓰지 않았어요.';
      return '연결 또는 저장에 실패했어요. 인터넷 연결과 서버 설정을 확인하고 다시 시도해주세요.';
    }
    async function activate(session){
      if(!session?.user)return;
      if(ready&&user?.id===session.user.id)return;
      if(loading&&loadingId===session.user.id)return loading;
      const ticket=++generation;ready=false;ui.pause();ui.loading('계정과 저장 데이터를 확인하는 중…');
      loadingId=session.user.id;
      const task=(async()=>{
        try{
          const verified=await client.auth.getUser();
          if(verified.error||!verified.data?.user)throw verified.error||new Error('invalid_session');
          if(ticket!==generation)return;
          const identity=verified.data.user;
          if(identity.id!==session.user.id||identity.is_anonymous)throw new Error('invalid_session');
          const result=await client.from('game_saves').select('revision,state,updated_at').eq('user_id',identity.id).maybeSingle();
          if(result.error)throw result.error;
          if(ticket!==generation)return;
          // Never enable saving until the remote read and format validation both succeed.
          user=identity;revision=result.data?.revision||0;
          ui.restore(result.data?.state||null,identity);
          ready=true;lastSnapshot=JSON.stringify(ui.snapshot());
          status(result.data?'계정 데이터 불러옴 · 자동 저장 켜짐':'새 계정 · 첫 저장 중…');
          ui.started(identity);
          if(!result.data)await save();
        }catch(error){
          if(ticket!==generation)return;
          ready=false;status('불러오기 실패','error');
          ui.blocked(friendly(error));
        }
      })();
      loading=task;
      try{await task;}finally{if(loading===task){loading=null;loadingId=null;}}
    }
    async function start(){
      ui.pause();
      if(!configured()){
        status('백엔드 미설정','error');
        ui.gate('운영자가 config.js에 Supabase URL과 Publishable Key를 설정해야 합니다. 게스트 플레이는 지원하지 않습니다.','setup');
        return;
      }
      if(!sdk?.createClient){ui.gate('계정 라이브러리를 불러오지 못했어요. vendor 폴더를 함께 올렸는지 확인해주세요.','setup');return;}
      client=sdk.createClient(config.supabaseUrl,config.supabasePublishableKey,{
        auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'code-survivor-auth-'+new URL(config.supabaseUrl).hostname}
      });
      subscription=client.auth.onAuthStateChange((event,session)=>{
        // Keep auth event callbacks synchronous; do database work on the next task.
        if(event==='PASSWORD_RECOVERY'){
          recovering=true;generation++;ready=false;ui.pause();setTimeout(()=>ui.recovery(),0);return;
        }
        if(event==='SIGNED_OUT'){if(!loggingOut){resetIdentity();ui.gate('로그아웃되었습니다.');}return;}
        if(event==='SIGNED_IN'&&session&&!authBusy&&!recovering)setTimeout(()=>activate(session),0);
      });
      try{
        const result=await client.auth.getSession();
        if(result.error)throw result.error;
        // Recovery callback may be processed while getSession is resolving.
        if(recovering){ui.recovery();return;}
        if(result.data?.session)await activate(result.data.session);
        else {status('로그인 필요');ui.gate();}
      }catch(error){ui.gate('로그인 정보를 확인하지 못했어요. 다시 시도해주세요.');}
    }
    async function login(email,password){
      if(!client)throw new Error('운영자가 백엔드 설정을 완료해야 합니다.');
      authBusy=true;
      try{
        const result=await client.auth.signInWithPassword({email:email.trim(),password});
        if(result.error)throw new Error('이메일·비밀번호 또는 이메일 인증 여부를 확인해주세요.');
        await activate(result.data.session);
      }finally{authBusy=false;}
    }
    async function signup(email,password,nickname){
      if(!client)throw new Error('운영자가 백엔드 설정을 완료해야 합니다.');
      if(password.length<10)throw new Error('비밀번호는 10자 이상으로 입력해주세요.');
      if(!nickname.trim()||nickname.trim().length>12)throw new Error('닉네임은 1~12자로 입력해주세요.');
      authBusy=true;
      try{
        const result=await client.auth.signUp({email:email.trim(),password,options:{data:{nickname:nickname.trim()},emailRedirectTo:ui.redirectUrl()}});
        if(result.error)throw new Error('가입 요청을 처리하지 못했어요. 입력값과 잠시 후 다시 시도 여부를 확인해주세요.');
        if(result.data.session){await activate(result.data.session);return true;}
        ui.gate('가입 가능한 주소라면 확인 메일이 발송됩니다. 메일 인증 후 로그인해주세요.');
        return false;
      }finally{authBusy=false;}
    }
    async function resetPassword(email){
      if(!client)throw new Error('먼저 서버 설정이 필요합니다.');
      if(!email.trim())throw new Error('이메일을 먼저 입력해주세요.');
      const result=await client.auth.resetPasswordForEmail(email.trim(),{redirectTo:ui.redirectUrl()});
      if(result.error)throw new Error('재설정 메일을 보내지 못했어요. 잠시 후 다시 시도해주세요.');
      return '가입된 주소라면 재설정 메일이 발송됩니다. 메일을 확인해주세요.';
    }
    async function updatePassword(password){
      if(password.length<10)throw new Error('비밀번호는 10자 이상으로 입력해주세요.');
      const result=await client.auth.updateUser({password});
      if(result.error)throw new Error('비밀번호를 바꾸지 못했어요. 재설정 링크를 다시 요청해주세요.');
      recovering=false;
      const current=await client.auth.getSession();
      await activate(current.data?.session);
    }
    async function reload(){
      if(!client)return start();
      if(saveJob)await saveJob;
      ready=false;
      const result=await client.auth.getSession();
      if(result.error||!result.data?.session){resetIdentity();ui.gate('다시 로그인해주세요.');return;}
      return activate(result.data.session);
    }
    async function performSave(){
      let success=true;
      do{
        saveAgain=false;
        if(!client||!user||!ready)return false;
        const ticket=generation,identity=user.id;
        const snapshot=ui.snapshot();
        const serialized=JSON.stringify(snapshot);
        status('서버에 저장 중…');
        try{
          const result=await client.rpc('save_game',{p_state:snapshot,p_expected_revision:revision});
          if(result.error)throw result.error;
          if(ticket!==generation||identity!==user?.id)return false;
          if(!Number.isSafeInteger(result.data?.revision)||result.data.revision<=revision)throw new Error('invalid_save_response');
          revision=result.data.revision;lastSnapshot=serialized;
          status('서버 저장 완료 · '+new Date(result.data.updated_at||Date.now()).toLocaleTimeString('ko-KR'));
        }catch(error){
          if(ticket!==generation||identity!==user?.id)return false;
          success=false;
          status('저장 실패 · 재시도 필요','error');
          if(error?.code==='40001'||String(error?.message).includes('save_conflict')){
            ready=false;ui.pause();ui.blocked(friendly(error));
          }
          break;
        }
      }while(saveAgain&&ready);
      return success;
    }
    function save(){
      if(!ready||!user)return Promise.resolve(false);
      if(saveJob){saveAgain=true;return saveJob;}
      saveJob=performSave().finally(()=>{saveJob=null;});
      return saveJob;
    }
    function requestSave(){clearTimeout(debounce);if(ready)debounce=setTimeout(()=>save(),700);}
    async function logout(){
      if(!client)return;
      ui.pause();
      if(ready&&!(await save())){ui.blocked('저장이 실패해서 로그아웃하지 않았어요. 저장 재시도 후 다시 로그아웃해주세요.');return;}
      loggingOut=true;
      try{
        const result=await client.auth.signOut();
        if(result.error)throw result.error;
        resetIdentity();ui.gate('로그아웃되었습니다.');status('로그인 필요');
      }catch(error){ui.blocked('로그아웃하지 못했어요. 연결을 확인하고 다시 시도해주세요.');}
      finally{loggingOut=false;}
    }
    return {
      start,login,signup,save,reload,logout,requestSave,resetPassword,updatePassword,
      get user(){return user;},get ready(){return ready;},get configured(){return configured();},
      get dirty(){return ready&&JSON.stringify(ui.snapshot())!==lastSnapshot;},
      get saving(){return !!saveJob;},get revision(){return revision;}
    };
  };
});
