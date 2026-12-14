const $=i=>document.getElementById(i),R=Math.random,U=10,C=$('c');
const keys={};let NET=null,NET_ID=null,NET_HOST=false,NET_PEERS={},NET_LAST=0;let ACCOUNT=null;let NAME='플레이어',S=null,last=0,yaw=Math.PI,pitch=.55,drag=0,mouseSensitivity=.004,gameSettings={sound:true,screenShake:true};let friendData={friends:[],blocked:[]};
const ERR_STUN=.1;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cap=()=>10+2*Math.floor(S.ab/3)+2*S.bn.c,inN=()=>1+Math.floor(S.ab/8)+S.bn.i,bst=()=>1+Math.floor(S.pr/10)+S.bn.p,rng=()=>50+5*Math.floor(S.ax/3)+10*S.bn.r,lvl=()=>1+Math.floor((S.ab+S.pr+S.ax)/8)+S.bn.i+S.bn.p+S.bn.r+S.bn.c;
/* ---------- 월드맵 (2D 좌표 → 화면에서 /10 해서 3D 단위) ---------- */
const K=1.4,SC=5*K,mk=(id,nm,open,p)=>({id,nm,open,p:p.map(q=>[q[0]*SC,q[1]*SC])});
const REG=[mk(1,'1 지역',1,[[160,245],[205,228],[250,218],[325,218],[335,235],[333,285],[315,325],[280,345],[215,347],[175,330],[158,295],[157,265]]),
 mk(0,'스폰',1,[[268,175],[280,162],[308,160],[324,168],[325,218],[268,218]]),
 mk(2,'2 지역',0,[[150,190],[152,165],[162,148],[205,136],[255,133],[300,136],[322,148],[324,160],[308,160],[280,162],[268,175],[268,218],[250,218],[205,228],[160,245],[152,215]]),
 mk(3,'3 지역',0,[[52,12],[215,12],[240,50],[256,95],[255,133],[205,136],[162,148],[125,105],[80,70],[55,45]]),
 mk(4,'4 지역',0,[[265,133],[300,115],[350,100],[420,80],[470,72],[497,78],[498,100],[470,130],[463,160],[458,185],[440,188],[415,195],[395,180],[360,163],[322,148],[300,136]]),
 mk(5,'5 지역',0,[[415,195],[440,188],[458,185],[475,198],[492,225],[505,270],[510,300],[490,335],[455,342],[420,343],[395,330],[388,300],[395,265],[410,230]]),
 mk(6,'6 지역',0,[[245,450],[275,432],[320,422],[370,420],[430,428],[470,436],[493,450],[485,510],[430,520],[300,520],[250,500]]),
 mk(7,'다리',1,[[440,338],[470,338],[470,441],[440,441]])];
const R1=REG[0],SPW=REG[1];
const INFO={0:['스폰 마을',0],1:['리스트 평원',1],2:['튜플 협곡',5],3:['딕셔너리 고원',10],4:['셋 사막',15],5:['함수 늪',20],6:['클래스 성',25]};
// 지역별 잡몹 수치 범위 [min,max], 접촉 데미지, 보스 접촉 데미지
const MOB_VAL={1:[1,8],2:[10,25],3:[22,40],4:[35,55],5:[48,75],6:[60,95]};
const MOB_DMG={1:4,2:12,3:18,4:25,5:32,6:40};
const BOSS_DMG={1:8,2:15,3:22,4:30,5:38,6:45};
REG.forEach(r=>{r.open=1;if(INFO[r.id]){r.nm=INFO[r.id][0];r.lv=INFO[r.id][1];r.dmg=MOB_DMG[r.id]||0}});
const regDepth=(r,x,y)=>{if(!inP(r.p,x,y))return -Infinity;return Math.min(...r.p.map((a,i)=>segD([x,y],a,r.p[(i+1)%r.p.length])))};
// 지역 외곽선이 겹치는 입구에서는 배열 순서가 아니라 현재 위치가 더 깊은 지역을 선택한다.
const curReg=()=>{const cs=REG.filter(r=>r.id!=7&&inP(r.p,S.P.x,S.P.y));return cs.sort((a,b)=>regDepth(b,S.P.x,S.P.y)-regDepth(a,S.P.x,S.P.y))[0]||null};
const GATES=[{x:1025,y:1140,r:65,t:'→ 2지역',dx:.958,dy:-.287},{x:1485,y:1090,r:65,t:'→ 1지역',dx:1,dy:0},{x:1025,y:680,r:65,t:'→ 3지역',dx:.987,dy:-.159},{x:1555,y:710,r:55,t:'→ 4지역',dx:.878,dy:.479},{x:2200,y:940,r:65,t:'→ 5지역',dx:.974,dy:-.226},{x:2275,y:1705,r:60,t:'→ 6지역',dx:1,dy:0},{x:2275,y:2160,r:60,t:'→ 6지역',dx:.98,dy:.196}];
GATES.forEach(g=>{g.x*=K;g.y*=K;g.r*=K});
// 실제 통로 판정은 벽 두께와 플레이어 반지름을 고려해 시각적 게이트보다 조금 넓게 잡는다.
const gateClear=(x,y)=>GATES.some(g=>Math.hypot(x-g.x,y-g.y)<g.r+14);
const SEAL=REG.filter(r=>r.id!=7);
function segD(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)}
const wallR1=(x,y)=>{if(gateClear(x,y))return false;const p=[x,y];for(const q of SEAL.map(r=>r.p))for(let i=0;i<q.length;i++)if(segD(p,q[i],q[(i+1)%q.length])<10)return true;return false};
let sd=7;const rn=()=>(sd=sd*16807%2147483647)/2147483647;
const OBS=[];REG.forEach(r=>{if(r.id==0||r.id==7)return;const xs=r.p.map(q=>q[0]),ys=r.p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),want=Math.round((x1-x0)*(y1-y0)/5e5);let n=0,tr=0;
 while(n<want&&tr++<400){const x=x0+rn()*(x1-x0),y=y0+rn()*(y1-y0);
  if(![[0,0],[40,0],[-40,0],[0,40],[0,-40]].every(o=>inP(r.p,x+o[0],y+o[1])))continue;
  if(Math.hypot(x-1485*K,y-950*K)<350*K||Math.hypot(x-1300*K,y-1550*K)<260*K||Math.hypot(x-1000*K,y-1450*K)<260*K||GATES.some(g=>Math.hypot(x-g.x,y-g.y)<200*K))continue;
  if(OBS.some(o=>Math.hypot(o.x-x,o.y-y)<90))continue;OBS.push({x,y,r:rn()<.5?1:.8,h:rn()<.5?4:1});n++}});
function inP(p,x,y){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const inside=(x,y)=>REG.some(r=>r.open&&inP(r.p,x,y));
const BLD=[
 {id:'craft',nm:'제작소',x:1555*K,y:880*K,w:36},
 {id:'enhance',nm:'강화소',x:1485*K,y:880*K,w:36},
 {id:'shop',nm:'상점',regId:1,tier:1,x:1415*K,y:880*K,w:36},
 {id:'shop',nm:'상인 · 2지역',regId:2,tier:2,x:218.6*SC,y:179.8*SC,w:36},
 {id:'shop',nm:'상인 · 3지역',regId:3,tier:3,x:164.4*SC,y:69.8*SC,w:36},
 {id:'shop',nm:'상인 · 4지역',regId:4,tier:4,x:404.4*SC,y:128.5*SC,w:36},
 {id:'shop',nm:'상인 · 5지역',regId:5,tier:5,x:448.4*SC,y:271.4*SC,w:36},
 {id:'shop',nm:'상인 · 6지역',regId:6,tier:6,x:369*SC,y:472*SC,w:36}
];
const ok=(x,y)=>!wallR1(x,y)&&!BLD.some(b=>Math.abs(x-b.x)<b.w+4&&Math.abs(y-b.y)<b.w+4)&&!OBS.some(o=>(o.h>2||S.P.z<1)&&Math.hypot(x-o.x,y-o.y)<o.r*U+8)&&[[0,0],[8,0],[-8,0],[0,8],[0,-8]].every(o=>inside(x+o[0],y+o[1]));
const inR1=(x,y)=>[[0,0],[6,0],[-6,0],[0,6],[0,-6]].every(o=>inP(R1.p,x+o[0],y+o[1]));
const inRegM=(r,x,y)=>[[0,0],[6,0],[-6,0],[0,6],[0,-6]].every(o=>inP(r.p,x+o[0],y+o[1]));
/* ---------- 게임 로직 ---------- */
function reset(){S={P:{x:1485*K,y:950*K,z:0,vz:0,st:100,dash:0,stc:0,ddx:0,ddy:0,hp:20,stun:0,hit:0,cd:0,ld:null,wp:0},mobs:[],regionMobs:{},bul:[],fx:[],q:[],boss:null,bosses:{},bossCooldowns:{},regionKills:{},phase:'mob',kills:0,need:6,sp:0,ab:0,pr:0,ax:0,t:0,over:null,edit:0,cool:{p:0,x:0,a:0},log:[],coin:0,lv:1,xp:0,pts:0,sx:{s:0,a:0,h:0},wl:[{k:0,enh:0}],inv:{int:0,list:0,map:0,for:0,while:0,if:0,True:0,False:0,None:0,def:0,return:0,lambda:0,class:0,import:0,try:0,yield:0,with:0,raise:0},pots:{xp:[],hp:[],atk:[]},buffs:{atk:0,atkMul:1},bn:{i:0,p:0,r:0,c:0},rl:0,menu:0,reg:null,cps:[{id:0,x:1485*K,y:950*K,nm:'스폰 마을'}]};yaw=Math.PI;log('프롬프트가 켜졌다. 값들이 다가온다…')}
function log(m,c){S.log.unshift([m,c||'']);S.log.length=Math.min(S.log.length,5)}
let toastTimer=0;
function toast(m,kind=''){const el=$('toast');if(!el)return;clearTimeout(toastTimer);el.textContent=m;el.className=kind?'show '+kind:'show';toastTimer=setTimeout(()=>{el.className='';},850)}
function flashCrosshair(){const el=$('ch');if(!el)return;el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),120)}
function err(m){const P=S.P;P.stun=ERR_STUN;P.hp-=8;P.hit=.3;log('Traceback: '+m,'e');if(P.hp<=0)end('SystemExit: HP 0')}
function end(m,win){if(S.over)return;S.over={m,win};document.exitPointerLock&&document.exitPointerLock();ACCOUNT?.requestSave();showOv()}
function spawn(){const used=new Set(S.mobs.map(m=>m.n)),free='abcdefghijklmnopqrstuvwxyz'.split('').filter(c=>!used.has(c));if(!free.length)return;
 const rg=curReg();if(!rg||!rg.lv)return;const n=free[Math.floor(R()*free.length)];
 const vr=MOB_VAL[rg.id]||[1,8];const v=vr[0]+Math.floor(R()*(vr[1]-vr[0]+1));
 let x,y,tr=0;do{const a=R()*6.283,r=200+R()*220;x=S.P.x+Math.cos(a)*r;y=S.P.y+Math.sin(a)*r}while(!inRegM(rg,x,y)&&++tr<60);if(tr>=60)return;
 S.mobs.push({x,y,hx:x,hy:y,reg:rg,n,v,t:'i',hp:v})}
function dash(){const P=S.P;if(P.dash>0||P.st<25||P.stun>0)return;const ix=(keys.d?1:0)-(keys.a?1:0),iy=(keys.w?1:0)-(keys.s?1:0);let dx=-ix*Math.cos(yaw)+iy*Math.sin(yaw),dy=ix*Math.sin(yaw)+iy*Math.cos(yaw);if(!dx&&!dy){dx=Math.sin(yaw);dy=Math.cos(yaw)}const l=Math.hypot(dx,dy);P.ddx=dx/l;P.ddy=dy/l;P.dash=.18;P.st-=25;P.stc=.8}
function fire(v){const P=S.P,dm=typeof v.v=='number'&&v.v>0?Math.max(1,Math.round(v.v*(v.m||1)*atkMul()*(S.buffs.atk>0?S.buffs.atkMul:1))):0;S.pr++;flashCrosshair();
 S.bul.push({x:P.x,y:P.y,vx:Math.sin(yaw+(v.off||0))*190,vy:Math.cos(yaw+(v.off||0))*190,d:dm,o:'p',l:dm||"'"+v.v+"'"})}
function efire(v){const b=S.boss,P=S.P;if(!b||nearShop())return;const a=Math.atan2(P.y-b.y,P.x-b.x)+(R()-.5)*.3;
 S.bul.push({x:b.x,y:b.y,vx:Math.cos(a)*75,vy:Math.sin(a)*75,d:v,o:'e',l:v})}
function bossEdgePoint(r){
 const xs=r.p.map(q=>q[0]),ys=r.p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const cx=r.p.reduce((a,q)=>a+q[0],0)/r.p.length,cy=r.p.reduce((a,q)=>a+q[1],0)/r.p.length;
 // 스폰 지점과 각 지역 이동 통로를 접근 금지 기준점으로 취급한다.
 const spawnPoint={x:1485*K,y:950*K};
 const anchors=[spawnPoint,...GATES];
 const minAccessDist=(x,y)=>Math.min(...anchors.map(a=>Math.hypot(x-a.x,y-a.y)));
 let best=null,bestScore=-Infinity;
 // 우선 지역 가장자리 중 스폰 및 모든 지역 이동 통로에서 충분히 먼 곳을 찾는다.
 for(let y=y0+20*K;y<=y1-20*K;y+=8*K)for(let x=x0+20*K;x<=x1-20*K;x+=8*K){
  if(!inRegM(r,x,y))continue;
  const edge=Math.min(...r.p.map((a,i)=>segD([x,y],a,r.p[(i+1)%r.p.length])));
  if(edge<18*K||edge>105*K)continue;
  const accessDist=minAccessDist(x,y);
  if(accessDist<260*K)continue;
  // 출입 지점에서 멀수록 높은 점수. 가장자리 쪽이라는 조건도 유지한다.
  const score=accessDist+Math.hypot(x-cx,y-cy)*.12;
  if(score>bestScore){bestScore=score;best={x,y}}
 }
 if(best)return best;
 // 지역이 좁아 기준 거리를 만족하는 점이 없으면, 가장자리 후보 중 접근 지점에서
 // 가장 멀리 떨어진 곳을 선택한다. 스폰 좌표나 통로 한가운데로 되돌아가지 않는다.
 best=null;bestScore=-Infinity;
 for(let y=y0+12*K;y<=y1-12*K;y+=6*K)for(let x=x0+12*K;x<=x1-12*K;x+=6*K){
  if(!inRegM(r,x,y))continue;
  const edge=Math.min(...r.p.map((a,i)=>segD([x,y],a,r.p[(i+1)%r.p.length])));
  if(edge<10*K)continue;
  const score=minAccessDist(x,y)+Math.hypot(x-cx,y-cy)*.08;
  if(score>bestScore){bestScore=score;best={x,y}}
 }
 return best||{x:cx,y:cy};
}
const bossOk=(r,x,y)=>inRegM(r,x,y)&&!wallR1(x,y)&&!OBS.some(o=>o.h>2&&Math.hypot(x-o.x,y-o.y)<o.r*U+30);
function startBoss(n,r=curReg()){
 if(!r||!r.lv)return;
 const mid=n=='tup',pt=bossEdgePoint(r),hx=pt.x,hy=pt.y,scale=1+.35*(r.id-1);
 const names={1:'lst',2:'tup_pair',3:'dict_core',4:'set_chaos',5:'func_def',6:'class_king'};
 const texts={1:"lst = []",2:"t = (a, b)",3:"d = {'k': v}",4:"s = {1, 2, 3}",5:"def f(*a):",6:"class Boss:"};
 const disp=mid?'tup':(names[r.id]||'lst');
 const txt=mid?'tup = (3, 5)':(texts[r.id]||'lst = []');
 S.boss={n:disp,hp:Math.round((mid?60:120)*scale),max:Math.round((mid?60:120)*scale),x:hx,y:hy,hx,hy,reg:r,regId:r.id,cd:1.5,txt};
 S.bosses[r.id]=S.boss;S.phase=mid?'mid':'boss';
 log(mid?'중간보스 tup 출현!':`${r.nm} 보스 ${disp} 출현!`,'e')
}
function update(dt){if(S.over||S.edit||S.hold)return;const P=S.P;S.t+=dt;
 for(const k in S.cool)S.cool[k]-=dt;S.buffs.atk=Math.max(0,S.buffs.atk-dt);if(S.buffs.atk<=0)S.buffs.atkMul=1;P.hit-=dt;P.cd-=dt;if(inP(SPW.p,P.x,P.y))P.hp=Math.min(maxHp(),P.hp+3*dt);
 P.dash=Math.max(0,(P.dash||0)-dt);P.stc-=dt;if(P.dash>0){const nx=P.x+P.ddx*520*dt,ny=P.y+P.ddy*520*dt;if(ok(nx,ny)){P.x=nx;P.y=ny}else if(ok(nx,P.y))P.x=nx;else if(ok(P.x,ny))P.y=ny}else if(P.stc<=0)P.st=Math.min(100,P.st+22*dt);
 {const cr=curReg();if(cr&&cr!==S.reg){if(S.boss)S.bosses[S.boss.regId]=S.boss;if(S.reg)S.regionMobs[S.reg.id]=S.mobs;S.reg=cr;S.kills=S.regionKills[cr.id]||0;S.mobs=S.regionMobs[cr.id]||[];S.boss=S.bosses[cr.id]||null;banner(cr)}}
 if(!S.menu){
  if(keys.arrowleft)yaw+=2*dt;if(keys.arrowright)yaw-=2*dt;if(keys.arrowup)pitch=Math.min(1.2,pitch+dt);if(keys.arrowdown)pitch=Math.max(.4,pitch-dt);
  if(P.stun>0)P.stun-=dt;else{const ix=(keys.d?1:0)-(keys.a?1:0),iy=(keys.w?1:0)-(keys.s?1:0),dx=-ix*Math.cos(yaw)+iy*Math.sin(yaw),dy=ix*Math.sin(yaw)+iy*Math.cos(yaw);
   if(dx||dy){const l=Math.hypot(dx,dy),nx=P.x+dx/l*150*spdMul()*dt,ny=P.y+dy/l*150*spdMul()*dt;if(ok(nx,ny)){P.x=nx;P.y=ny}else if(ok(nx,P.y))P.x=nx;else if(ok(P.x,ny))P.y=ny}}
 }
 S.sp-=dt;const lim=S.phase=='mob'?5:3;if(S.sp<=0&&S.mobs.length<lim){spawn();S.sp=1.5}
 S.q.forEach(i=>i.t-=dt);S.q.filter(i=>i.t<=0).forEach(i=>i.f());S.q=S.q.filter(i=>i.t>0);
 const shopSafe=nearShop();
 for(const m of S.mobs){if(d(m,P)>900)continue;const ag=!shopSafe&&inRegM(m.reg,P.x,P.y)&&d(m,P)<500;let tx=P.x,ty=P.y,sp=18;
  if(!ag){m.w=(m.w||0)-dt;if(m.w<=0||m.tx==null){m.tx=m.hx+(R()-.5)*120;m.ty=m.hy+(R()-.5)*120;m.w=2+R()*2}tx=m.tx;ty=m.ty;sp=10}
  const a=Math.atan2(ty-m.y,tx-m.x),nx=m.x+Math.cos(a)*sp*dt,ny=m.y+Math.sin(a)*sp*dt;
  if(inRegM(m.reg,nx,ny)){m.x=nx;m.y=ny}else if(inRegM(m.reg,nx,m.y))m.x=nx;else if(inRegM(m.reg,m.x,ny))m.y=ny;
  if(!shopSafe&&d(m,P)<12&&!(P.dash>0)&&P.cd<=0){P.hp-=m.v;P.cd=.6;P.hit=.2}}
 const B=S.boss;
 if(B){
  // 보스 위치를 직접 덮어쓰지 않고, 목표 위치를 충돌 검사 후 적용한다.
  // 이전에는 사인파 위치가 지역 외곽을 넘어가도 그대로 이동해 벽을 뚫었다.
  const tx=B.hx+Math.sin(S.t*.8)*35,ty=B.hy+Math.sin(S.t*1.3)*20;
  if(bossOk(B.reg,tx,ty)){B.x=tx;B.y=ty}
  else if(bossOk(B.reg,tx,B.y)){B.x=tx}
  else if(bossOk(B.reg,B.x,ty)){B.y=ty}
  B.fl=(B.fl||0)-dt;B.cd-=dt;
  if(!shopSafe&&B.cd<=0&&d(B,P)<450&&inRegM(B.reg,P.x,P.y)){
   const vr=MOB_VAL[B.regId]||[1,8];
   const rv=()=>vr[0]+Math.floor(R()*(vr[1]-vr[0]+1));
   if(B.n=='tup'){B.cd=2;[rv(),rv()].forEach((v,i)=>S.q.push({t:i*.3,f:()=>efire(v)}))}
   else{B.cd=3.2;const a=Array.from({length:5+(R()<.5?1:0)},()=>rv());
    const txtMap={lst:'lst = ['+a.join(', ')+']',tup_pair:'t = ('+a.slice(0,2).join(', ')+')',dict_core:"d = {'k': "+a[0]+"}",set_chaos:'s = {'+a.join(', ')+'}',func_def:'def f('+a.map((_,i)=>'a'+i).join(',')+'):',class_king:'class B: x='+a[0]};
    B.txt=txtMap[B.n]||('lst = ['+a.join(', ')+']');
    a.forEach((v,i)=>S.q.push({t:i*.3,f:()=>efire(v)}))}}
  if(!shopSafe&&d(B,P)<(B.n=='tup'?34:40+4*(B.regId||1))&&P.cd<=0){P.hp-=(BOSS_DMG[B.regId]||10);P.cd=.6;P.hit=.2}}
 for(const b of S.bul){b.x+=b.vx*dt;b.y+=b.vy*dt}
 for(const b of S.bul){if(b.dead)continue;
  if(b.o=='p'){
   for(const e of S.bul)if(e.o=='e'&&!e.dead&&d(b,e)<7){b.dead=e.dead=1;S.fx.push({k:'x',x:b.x,y:b.y,t:.25});log('공격 상쇄!','d');break}
   if(b.dead)continue;
   for(const m of S.mobs)if(d(b,m)<9){b.dead=1;if(m.t=='i'){m.hp-=b.d;m.v=m.hp;if(m.hp<=0){m.dead=1;const reward=[0,1,5,10,15,20,30][m.reg.id]||1;S.coin+=reward;gainXp(4+4*m.reg.id);
     dropMats(m.reg.id);
     if(S.phase=='mob'&&m.reg===S.reg){S.kills++;S.regionKills[m.reg.id]=(S.regionKills[m.reg.id]||0)+1;}S.fx.push({k:'x',x:m.x,y:m.y,t:.3})}}break}
   if(!b.dead&&B&&d(b,B)<(B.n=='tup'?34:40+4*(B.regId||1))){b.dead=1;B.fl=.1;B.hp-=b.d;S.fx.push({k:'x',x:b.x,y:b.y,t:.15})}
  }else if(!nearShop()&&d(b,P)<7&&!(P.dash>0)){b.dead=1;P.hp-=b.d;P.hit=.2}
  if(d(b,P)>700||!inside(b.x,b.y)||wallR1(b.x,b.y)||OBS.some(o=>o.h>2&&d(b,o)<o.r*U))b.dead=1}
 S.bul=S.bul.filter(b=>!b.dead);S.mobs=S.mobs.filter(m=>!m.dead);S.fx.forEach(f=>f.t-=dt);S.fx=S.fx.filter(f=>f.t>0);
 const activeReg=curReg();
 // 보스는 잡몹 처치 수와 관계없이 지역에 진입하면 바로 등장한다.
 // 처치 후에는 해당 지역의 1~5분 재생성 대기시간을 적용한다.
 if(!S.boss&&activeReg&&activeReg.lv>0){
  const readyAt=S.bossCooldowns[activeReg.id]||0;
  if(S.t>=readyAt){S.bossCooldowns[activeReg.id]=0;startBoss(activeReg.id===1?'tup':'lst',activeReg)}
  else S.phase='mob';
 }
 if(B&&B.hp<=0){S.bul=S.bul.filter(b=>b.o=='p');if(B.n=='tup'){S.coin+=30;gainXp(60);log('중간보스 처치! +30코인','e');const br=B.reg;S.boss=null;startBoss('lst',br)}else{const br=B.reg,brId=B.regId;S.coin+=80;gainXp(150);S.boss=null;delete S.bosses[brId];S.phase='mob';S.kills=0;S.regionKills[brId]=0;S.bossCooldowns[brId]=S.t+60+R()*240;log(`${br.nm} 보스 처치! 1~5분 후 재생성`,'e');if(brId===1)addCp(1)}}
 if(P.hp<=0)end('SystemExit: HP 0')}

/* ---------- 건물 (상점/훈련/보상) ---------- */
const nearB=()=>BLD.filter(b=>Math.hypot(b.x-S.P.x,b.y-S.P.y)<85).sort((a,b)=>Math.hypot(a.x-S.P.x,a.y-S.P.y)-Math.hypot(b.x-S.P.x,b.y-S.P.y))[0];
// 상점 주변은 메뉴를 열어도 월드 시간이 흐르며, 몬스터가 공격하지 않는 안전 구역이다.
const nearShop=()=>BLD.some(b=>b.id==='shop'&&Math.hypot(b.x-S.P.x,b.y-S.P.y)<180);
function items(id){if(id=='shop'){
 const b=BLD.find(x=>x.id==='shop'&&x.regId===S.menuReg),tier=b?.tier||1,priceAdd=(tier-1)*5;
 return [
  {t:`경험치 물약 ${20*tier} XP`,c:10+priceAdd,f:()=>S.pots.xp.push(tier),kind:'xp'},
  {t:`체력 물약 HP +${10*tier}`,c:10+priceAdd,f:()=>S.pots.hp.push(tier),kind:'hp'},
  {t:`공격력 물약 ${20*tier}% · ${30+10*(tier-1)}초`,c:15+priceAdd,f:()=>S.pots.atk.push(tier),kind:'atk'}
 ]}
 if(id=='enhance')return enhItems();
 return WEAPONS.map((w,i)=>{const have=S.inv[w.mat]||0;return {t:`${w.nm}<br><span class="mat">${w.mat}()</span> ×${w.cost} · 보유 무기 ${S.wl.filter(x=>x.k==i).length}개 · <span class="mat-have">${w.mat} ${have}</span>`,c:0,ok:()=>have>=w.cost,no:`${w.mat}가 부족해 (필요 ${w.cost}개)`,f:()=>{S.inv[w.mat]=(S.inv[w.mat]||0)-w.cost;S.wl.push({k:i,enh:0});LP.h=''}}})}
function enhItems(){const out=[];
 WEAPONS.forEach((w,k)=>{const inst=S.wl.map((x,i)=>({x,i})).filter(o=>o.x.k==k);if(!inst.length)return;
  const tg=inst.reduce((a,b)=>b.x.enh>a.x.enh?b:a),e=tg.x.enh,nm=`${w.nm} +${e}`;
  if(e>=ENH_MAX){out.push({t:`${nm} — 최대 강화`,c:0,ok:()=>false,no:'이미 최대 강화야',f:()=>{}});return}
  const cost=enhCost(e),pr=ENH_P[e];
  out.push({t:`${nm} → +${e+1}<br><span class="mat">${w.mat}()</span> ×${cost} · <span class="mat-have">보유 ${S.inv[w.mat]||0}</span> · 성공 ${pr}%`,c:0,ok:()=>(S.inv[w.mat]||0)>=cost,no:`${w.mat}가 부족해 (필요 ${cost}개)`,f:()=>{S.inv[w.mat]=(S.inv[w.mat]||0)-cost;
   if(R()*100<pr){tg.x.enh++;MSG=`강화 성공! ${w.nm} +${tg.x.enh}`}else MSG='강화 실패… 재료만 사라졌어';log(MSG,'e');LP.h=''}});
  const others=inst.filter(o=>o!==tg);
  if(others.length){const sac=others.reduce((a,b)=>b.x.enh<a.x.enh?b:a),to=Math.min(ENH_MAX,e+1+(sac.x.enh>>1));
   out.push({t:`${nm} 합성 (동일 무기 +${sac.x.enh} 1개 소모) → +${to} · 성공 ${ENH_P[e]}%`,c:0,f:()=>{
    if(R()*100<ENH_P[e]){tg.x.enh=to;MSG=`합성 성공! ${w.nm} +${to}`}else MSG='합성 실패… 재료로 쓴 무기만 사라졌어';removeW(sac.x,tg.x);log(MSG,'e');LP.h=''}})}});
 if(!out.length)out.push({t:'강화할 무기가 없어',c:0,ok:()=>false,f:()=>{}});return out}
function removeW(o,into){const P=S.P,eq=S.wl[P.wp];S.wl.splice(S.wl.indexOf(o),1);let i=S.wl.indexOf(eq);if(i<0){i=S.wl.indexOf(into);P.ld=null}P.wp=Math.max(0,i)}
function drawMenu(){const b=BLD.find(x=>x.id==S.menu&&(!x.regId||x.regId===S.menuReg));$('mn').innerHTML=`<b>${b.nm}</b>  <span class="d">코인 ${S.coin}</span>`+(MSG?`<div class="e" style="margin:4px 0">${MSG}</div>`:'')+items(S.menu).map((x,i)=>`<button data-i="${i}">[${i+1}] ${x.t}${x.c?' — '+x.c+'코인':''}</button>`).join('')+`<button id="mx">닫기 (Esc)</button>`}
function requestGameLock(){if(!S||S.over||S.hold||S.menu)return;if(document.pointerLockElement!==C&&C.requestPointerLock){try{const r=C.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}catch(err){}}}
function releaseGameLock(){if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock()}
function openMenu(b){MSG='';$('mn').className='';S.menu=b.id;S.menuReg=b.regId||0;for(const k in keys)keys[k]=0;releaseGameLock();drawMenu();$('mn').style.display='block'}
function closeMenu(){S.menu=0;$('mn').style.display='none';$('mn').className='';requestGameLock()}
function buy(i){const it=items(S.menu)[i];if(!it)return;if(it.ok&&!it.ok())return log(it.no||'지금은 할 수 없어','d');if(S.coin<it.c)return log('코인이 부족해','e');S.coin-=it.c;it.f();log(it.t+' 완료');drawMenu()}
function usePotion(type){
 const stack=S.pots[type];if(!stack||!stack.length)return;
 const tier=stack.pop();
 if(type==='xp'){gainXp(20*tier);log(`경험치 물약 사용! +${20*tier} XP`,'e')}
 else if(type==='hp'){const heal=10*tier,old=S.P.hp;S.P.hp=Math.min(maxHp(),S.P.hp+heal);log(`체력 물약 사용! HP +${Math.ceil(S.P.hp-old)}`,'e')}
 else if(type==='atk'){const duration=30+10*(tier-1);S.buffs.atk=duration;S.buffs.atkMul=1+.2*tier;log(`공격력 물약 사용! 공격력 ${(tier*20)}% 증가 (${duration}초)`,'e')}
 LP.h='';drawLP()
}
$('mn').onclick=e=>{const i=e.target.dataset&&e.target.dataset.i;if(i!=null&&i!=='')buy(+i);else if(e.target.id=='mx')closeMenu()};
function banner(r){const b=$('bn');const vr=MOB_VAL[r.id];const rng=vr?`${vr[0]}~${vr[1]}`:'-';
 b.innerHTML=`<div>${r.nm}</div>`+(r.lv>0?`<div class="s">추천 레벨 Lv.${r.lv} · 몹 수치/접촉 ${rng}</div><div class="s">드롭: ${(DROPS[r.id]||[]).map(t=>t[0]).join(' · ')}</div>`:'<div class="s">안전 지대</div>');b.style.opacity=1;clearTimeout(banner.t);banner.t=setTimeout(()=>b.style.opacity=0,2600)}
/* ---------- 3D 렌더링 ---------- */
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,16/9,.1,300),rd=new THREE.WebGLRenderer({canvas:C});rd.setSize(640,360,false);
sc.background=new THREE.Color(0);sc.fog=new THREE.Fog(0,40,130);
sc.add(new THREE.AmbientLight(0xffffff,.7));const dl=new THREE.DirectionalLight(0xffffff,.8);dl.position.set(20,40,10);sc.add(dl);
const dot=document.createElement('canvas');dot.width=dot.height=16;{const x=dot.getContext('2d');x.fillStyle='#222';x.fillRect(0,0,16,16);x.fillStyle='#888';x.fillRect(7,7,2,2)}
const ft=new THREE.CanvasTexture(dot);ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(1/2.4,1/2.4);ft.magFilter=THREE.NearestFilter;
REG.forEach(r=>{const sh=new THREE.Shape(r.p.map(q=>new THREE.Vector2(q[0]/U,q[1]/U))),gm=new THREE.ExtrudeGeometry(sh,{depth:r.open?3:9,bevelEnabled:false});gm.rotateX(Math.PI/2);if(!r.open)gm.translate(0,6,0);
 sc.add(new THREE.Mesh(gm,new THREE.MeshLambertMaterial({color:r.open?0xffffff:0x0b0b0b,map:r.open?ft:null})));
 const pts=r.p.map(q=>new THREE.Vector3(q[0]/U,r.open?.06:6.06,q[1]/U));
 sc.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:r.open?0xffffff:0x666666})))});
const TX={};
function tex(t,c){const k=c+t;if(TX[k])return TX[k];const w=Math.max(128,t.length*14+8),cv=document.createElement('canvas');cv.width=w;cv.height=32;const x=cv.getContext('2d');x.font='bold 22px monospace';x.textAlign='center';x.fillStyle=c;x.shadowColor='#000';x.shadowBlur=4;x.fillText(t,w/2,24);const tt=new THREE.CanvasTexture(cv);tt.magFilter=THREE.NearestFilter;tt.w=w;return TX[k]=tt}
function lab(s){const sp=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthTest:false}));sp.userData.s=s;sp.renderOrder=5;return sp}
function setLab(sp,t,c){if(sp.userData.k==c+t)return;sp.userData.k=c+t;const tt=tex(t,c);sp.material.map=tt;sp.material.needsUpdate=true;sp.scale.set(sp.userData.s*tt.w/32,sp.userData.s,1)}
const BX=new THREE.BoxGeometry(1.2,1.2,1.2),SPH=new THREE.SphereGeometry(.25,8,6);
const pl=new THREE.Group(),pb=new THREE.Mesh(new THREE.SphereGeometry(.6,16,12),new THREE.MeshLambertMaterial({color:0xffffff})),pe=lab(.8);pl.add(pb);
[-.22,.22].forEach(x=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.1,8,6),new THREE.MeshBasicMaterial({color:0}));e.position.set(x,.12,.52);pl.add(e)});sc.add(pl);sc.add(pe);const pn=lab(.7);sc.add(pn);
const BM=BLD.map(b=>{const o=new THREE.Group(),M=(c,e)=>new THREE.MeshLambertMaterial({color:c,emissive:e||0}),wh=M(0xe6e6e6),gy=M(0x8a8a8a),dk=M(0x2a2a2a),or=M(0xffaa44,0x331a00),bk=new THREE.MeshBasicMaterial({color:0}),
 B=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);o.add(q);return q},
 S=(g,m,x,y,z)=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,z);o.add(q);return q};
 B(7,.4,6.4,gy,0,.2,0);
 if(b.id=='shop'){B(5.6,3.2,3.4,wh,0,2,-1.2);B(6.1,.35,4.4,dk,0,3.75,-.7);
  for(let i=0;i<6;i++){const q=B(.93,.14,1.8,i%2?or:wh,-2.35+i*.94,3.05,1.2);q.rotation.x=.4}
  B(4.6,.9,.9,dk,0,.85,1.9);B(.6,.5,.6,or,-1.4,1.55,1.9);B(.6,.5,.6,wh,0,1.55,1.9);B(.6,.5,.6,or,1.4,1.55,1.9);
  B(1.2,1.9,.12,bk,0,1.35,.52);S(new THREE.SphereGeometry(.25,8,6),or,-2.7,3.3,2);S(new THREE.SphereGeometry(.25,8,6),or,2.7,3.3,2)}
 else if(b.id=='craft'){B(5,2.8,4,wh,0,1.8,-.4);const rf=S(new THREE.ConeGeometry(3.9,1.6,4),dk,0,4.2,-.4);rf.rotation.y=Math.PI/4;
  B(.9,3,.9,gy,1.6,4.6,-1.2);B(.7,.15,.7,or,1.6,6.15,-1.2);
  B(1.3,2,.12,bk,0,1.4,1.62);B(1,.9,.1,or,-1.7,2.3,1.62);B(1,.9,.1,or,1.7,2.3,1.62);
  B(1.3,.5,.8,dk,-2.5,.95,2.4);B(.5,.5,.5,dk,-2.5,.45,2.4);B(1,.18,.45,gy,-3.1,1.3,2.4);
  S(new THREE.TorusGeometry(.8,.25,6,12),or,2.5,2.4,2.5);S(new THREE.CylinderGeometry(.3,.3,.4,6),gy,2.5,2.4,2.5).rotation.x=Math.PI/2}
 else{S(new THREE.CylinderGeometry(3.1,3.3,.5,24),gy,0,.45,0);S(new THREE.CylinderGeometry(2.4,2.6,.3,24),dk,0,.85,0);
  S(new THREE.CylinderGeometry(.9,1.1,1.6,10),wh,0,1.8,0);S(new THREE.CylinderGeometry(1.2,.9,.3,10),gy,0,2.75,0);
  const cr=S(new THREE.OctahedronGeometry(.9,0),or,0,4.1,0);o.userData.spin=cr;const rg=S(new THREE.TorusGeometry(1.6,.07,6,28),or,0,4.1,0);rg.rotation.x=Math.PI/2;
  [[-2.6,-2.2],[2.6,-2.2],[-2.6,2.2],[2.6,2.2]].forEach(q=>{B(.7,3.4,.7,wh,q[0],2.2,q[1]);B(1,.35,1,or,q[0],4.1,q[1])});
  for(let i=0;i<8;i++){const a=i/8*6.283;B(.35,.08,.9,or,Math.cos(a)*2,.72,Math.sin(a)*2).rotation.y=-a}}
 const sp=lab(1.2);sp.position.y=7.4;o.add(sp);setLab(sp,b.nm,'#fa4');const hn=lab(.9);hn.position.y=8.8;o.add(hn);o.userData.hn=hn;
 o.position.set(b.x/U,0,b.y/U);sc.add(o);return o});
{const wm=new THREE.MeshLambertMaterial({color:0xaaaaaa}),SEG=40;
 REG.forEach(r=>{for(let i=0;i<r.p.length;i++){const a=r.p[i],b=r.p[(i+1)%r.p.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/SEG));
  for(let k=0;k<n;k++){const x0=a[0]+(b[0]-a[0])*k/n,y0=a[1]+(b[1]-a[1])*k/n,x1=a[0]+(b[0]-a[0])*(k+1)/n,y1=a[1]+(b[1]-a[1])*(k+1)/n,mx=(x0+x1)/2,my=(y0+y1)/2,sl=len/n,nx=-(y1-y0)/sl*14,ny=(x1-x0)/sl*14;
   if(inside(mx+nx,my+ny)&&inside(mx-nx,my-ny)&&(r.id==7||gateClear(mx,my)))continue;
   const m=new THREE.Mesh(new THREE.BoxGeometry(sl/U+.2,4,.8),wm);m.position.set(mx/U,2,my/U);m.rotation.y=-Math.atan2(y1-y0,x1-x0);sc.add(m)}}})}
GATES.forEach(G=>{const a=-Math.atan2(G.dy,G.dx),w=2*G.r/U,gx=G.x/U,gz=G.y/U,st=new THREE.MeshLambertMaterial({color:0xb8b8b8}),or=new THREE.MeshLambertMaterial({color:0xffaa44,emissive:0x331a00});
 [-1,1].forEach(s=>{const p=new THREE.Group(),add=(w,h,d,m,y)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.y=y;p.add(q)};
  add(2.4,.6,2.4,st,.3);add(1.5,6,1.5,st,3.6);add(2.1,.5,2.1,or,6.85);
  p.position.set((G.x+s*G.dx*G.r)/U,0,(G.y+s*G.dy*G.r)/U);p.rotation.y=a;sc.add(p)});
 const lt=new THREE.Mesh(new THREE.BoxGeometry(w,.8,1.1),st);lt.position.set(gx,6.4,gz);lt.rotation.y=a;sc.add(lt);
 const ls=new THREE.Mesh(new THREE.BoxGeometry(w,.2,1.25),or);ls.position.set(gx,5.95,gz);ls.rotation.y=a;sc.add(ls);
 const gr=new THREE.Group(),mt=new THREE.Mesh(new THREE.PlaneGeometry(w,2.4),new THREE.MeshBasicMaterial({color:0xffaa44,transparent:true,opacity:.3,side:THREE.DoubleSide}));mt.rotation.x=-Math.PI/2;gr.add(mt);gr.position.set(gx,.09,gz);gr.rotation.y=a;sc.add(gr);
 const sg=lab(1.3);sg.material.depthTest=true;sg.renderOrder=0;sg.position.set(gx,8,gz);sc.add(sg);setLab(sg,G.t,'#fa4')});
const PG=new THREE.CylinderGeometry(1,1,1,8),RG=new THREE.BoxGeometry(1,1,1);
OBS.forEach(o=>{const t=o.h>2,m=new THREE.Mesh(t?PG:RG,new THREE.MeshLambertMaterial({color:t?0xbbbbbb:0x777777}));if(t)m.scale.set(o.r,o.h,o.r);else m.scale.set(o.r*2,o.h,o.r*2);m.position.set(o.x/U,o.h/2,o.y/U);sc.add(m)});
function syn(mp,list,mkf,up){const al=new Set(list);for(const [k,o] of mp)if(!al.has(k)){sc.remove(o);mp.delete(k)}for(const k of list){let o=mp.get(k);if(!o){o=mkf(k);sc.add(o);mp.set(k,o)}up(k,o)}}
const MM=new Map(),MB=new Map(),MX=new Map(),MO=new Map(),REMOTE=new Map();
function mkBoss(B){
 const rid=B.regId||1, mid=B.n=='tup';
 const palette={1:0xaa33ff,2:0x33ccaa,3:0xff8844,4:0xccaa33,5:0x66aaee,6:0xff5588};
 const c=mid?0x44aaff:(palette[rid]||0xaa33ff);
 const z=mid?3:(3.2+.35*Math.min(rid,5));
 const o=new THREE.Group(), mt=new THREE.MeshLambertMaterial({color:c}), or=new THREE.MeshBasicMaterial({color:0xffaa44});
 const add=(g,m,x,y,zpos,sx=1,sy=1,sz=1,ry=0)=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,zpos);q.scale.set(sx,sy,sz);if(ry)q.rotation.y=ry;o.add(q);return q};

 if(mid){
  // 1지역 중간보스 tup — 파란 큐브 + 뿔
  add(new THREE.BoxGeometry(z*2,z*2,z*2),mt,0,0,0);
  [-1,1].forEach(s=>{add(new THREE.BoxGeometry(z*.3,z*.3,.2),or,s*z*.45,z*.2,z+.1);add(new THREE.ConeGeometry(z*.2,z*.7,6),mt,s*z*.7,z+.3,0)});
  for(let i=0;i<5;i++)add(new THREE.BoxGeometry(z*.14,z*.25,.2),or,-z*.4+i*z*.2,-z*.35,z+.1);
 }else if(rid===1){
  // 1지역 보스 lst — 보라 큐브 (기존)
  add(new THREE.BoxGeometry(z*2,z*2,z*2),mt,0,0,0);
  [-1,1].forEach(s=>{add(new THREE.BoxGeometry(z*.3,z*.3,.2),or,s*z*.45,z*.2,z+.1);add(new THREE.ConeGeometry(z*.2,z*.7,6),mt,s*z*.7,z+.3,0)});
  for(let i=0;i<5;i++)add(new THREE.BoxGeometry(z*.14,z*.25,.2),or,-z*.4+i*z*.2,-z*.35,z+.1);
 }else if(rid===2){
  // 2지역 튜플 — 쌍을 이루는 두 몸체 + 연결부
  add(new THREE.SphereGeometry(z*.9,10,8),mt,-z*.85,0,0);
  add(new THREE.SphereGeometry(z*.9,10,8),mt,z*.85,0,0);
  add(new THREE.CylinderGeometry(z*.25,z*.25,z*1.4,8),mt,0,0,0,1,1,1,Math.PI/2);
  [-1,1].forEach(s=>{add(new THREE.BoxGeometry(z*.25,z*.25,.18),or,s*z*.7,z*.35,z*.7)});
  add(new THREE.ConeGeometry(z*.22,z*.6,5),mt,-z*.85,z*.95,0);
  add(new THREE.ConeGeometry(z*.22,z*.6,5),mt,z*.85,z*.95,0);
 }else if(rid===3){
  // 3지역 딕셔너리 — 넓은 본체 + 키 형태의 돌출
  add(new THREE.BoxGeometry(z*2.6,z*1.4,z*1.6),mt,0,0,0);
  add(new THREE.BoxGeometry(z*.5,z*.9,z*.35),or,-z*1.1,z*.2,z*.9);
  add(new THREE.BoxGeometry(z*.35,z*.35,z*.35),or,-z*1.1,z*.7,z*.9);
  for(let i=0;i<4;i++)add(new THREE.BoxGeometry(z*.35,z*.2,z*.25),or,-z*.9+i*z*.55,-z*.5,z*.85);
  [-1,1].forEach(s=>add(new THREE.ConeGeometry(z*.18,z*.5,5),mt,s*z*.9,z*.95,0));
 }else if(rid===4){
  // 4지역 셋 — 불규칙한 다면체 (정렬 안 된 느낌)
  add(new THREE.IcosahedronGeometry(z*1.15,0),mt,0,0,0);
  add(new THREE.TetrahedronGeometry(z*.7,0),mt,z*.7,z*.5,-z*.3);
  add(new THREE.TetrahedronGeometry(z*.55,0),mt,-z*.65,-z*.2,z*.5);
  add(new THREE.OctahedronGeometry(z*.45,0),or,0,z*.9,z*.6);
  for(let i=0;i<3;i++){const a=i*2.094;add(new THREE.SphereGeometry(z*.22,6,5),or,Math.cos(a)*z*.9,Math.sin(a)*.4,Math.sin(a)*z*.9)}
 }else if(rid===5){
  // 5지역 함수 — 원통형 몸체 + 머리(def 느낌)
  add(new THREE.CylinderGeometry(z*.95,z*1.15,z*2.1,10),mt,0,0,0);
  add(new THREE.CylinderGeometry(z*1.2,z*1.0,z*.45,10),mt,0,z*1.25,0);
  add(new THREE.SphereGeometry(z*.55,8,6),mt,0,z*1.7,0);
  [-1,1].forEach(s=>add(new THREE.BoxGeometry(z*.28,z*.2,.15),or,s*z*.4,z*1.75,z*.45));
  add(new THREE.CylinderGeometry(z*.2,z*.35,z*.7,6),or,0,-z*1.2,0);
 }else{
  // 6지역 클래스 — 다층 구조 + 기둥 (성/클래스 느낌)
  add(new THREE.BoxGeometry(z*2.2,z*.7,z*2.2),mt,0,-z*.6,0);
  add(new THREE.BoxGeometry(z*1.6,z*1.1,z*1.6),mt,0,z*.2,0);
  add(new THREE.BoxGeometry(z*1.0,z*.7,z*1.0),mt,0,z*1.1,0);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>{
   add(new THREE.CylinderGeometry(z*.22,z*.22,z*2.0,6),mt,sx*z*.95,z*.2,sz*z*.95);
   add(new THREE.ConeGeometry(z*.28,z*.4,5),or,sx*z*.95,z*1.35,sz*z*.95);
  });
  add(new THREE.OctahedronGeometry(z*.4,0),or,0,z*1.7,0);
 }

 const orb=[];
 const orbN=rid>=5?10:8;
 for(let i=0;i<orbN;i++){const m=new THREE.Mesh(SPH,i%2?or:mt);m.scale.setScalar(rid===4?1.3:1.6);o.add(m);orb.push(m)}
 const sp=lab(1.4);o.add(sp);
 o.userData={mt,c,z,orb,sp,mid,rid};
 return o
}
function render(){const P=S.P;pl.position.set(P.x/U,.6+P.z,P.y/U);pl.rotation.y=yaw;pb.material.color.set(P.hit>0&&Math.floor(S.t*30)%2?0x777777:0xffffff);
 const nb=nearB();BM.forEach((o,i)=>{if(o.userData.spin){o.userData.spin.rotation.y=S.t*1.5;o.userData.spin.position.y=4.1+Math.sin(S.t*2)*.2}const on=nb===BLD[i];o.userData.hn.visible=on;if(on)setLab(o.userData.hn,'[G] '+BLD[i].nm,'#fff')});
 pe.visible=P.stun>0;pe.position.set(P.x/U,2.7,P.y/U);setLab(pe,'ERROR','#fff');pn.position.set(P.x/U,1.9,P.y/U);setLab(pn,NAME,'#ddd');
 Object.entries(NET_PEERS).forEach(([id,v])=>{if(!v||v.reg!== (S.reg?.id||0))return;let o=REMOTE.get(id);if(!o){o=new THREE.Mesh(new THREE.CylinderGeometry(.32,.42,1.7,8),new THREE.MeshLambertMaterial({color:0x44ddff}));sc.add(o);REMOTE.set(id,o)}o.position.set(v.x/U,.9,v.y/U)});for(const [id,o] of REMOTE)if(!NET_PEERS[id]||NET_PEERS[id].reg!==(S.reg?.id||0)){sc.remove(o);REMOTE.delete(id)}
 const f=[Math.sin(yaw),Math.cos(yaw)],h=Math.sin(pitch)*9,dd=Math.cos(pitch)*9;
 cam.position.set(P.x/U-f[0]*dd,.6+h,P.y/U-f[1]*dd);cam.lookAt(P.x/U+f[0]*4,1,P.y/U+f[1]*4);
 syn(MM,S.mobs,m=>{const o=new THREE.Group();o.add(new THREE.Mesh(BX,new THREE.MeshLambertMaterial({color:0xffffff})));const sp=lab(.9);sp.position.y=1.4;o.add(sp);o.userData.sp=sp;return o},
  (m,o)=>{o.position.set(m.x/U,.6+Math.sin(S.t*3+m.x)*.1,m.y/U);o.children[0].material.color.set(m.t=='s'?0x888888:0xffffff);setLab(o.userData.sp,m.n+'='+(m.t=='s'?"'"+m.v+"'":m.v),m.t=='s'?'#bbb':'#fff')});
 syn(MB,S.bul,b=>{const o=new THREE.Group();o.add(new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:b.o=='p'?0xffffff:0xffaa44})));const sp=lab(.8);sp.position.y=.7;o.add(sp);o.userData.sp=sp;setLab(sp,String(b.l),b.o=='p'?'#fff':'#fa4');return o},
  (b,o)=>o.position.set(b.x/U,.7,b.y/U));
 syn(MX,S.fx,fx=>{let o;if(fx.k=='r'){o=new THREE.Mesh(new THREE.RingGeometry(fx.r/U-.2,fx.r/U,32),new THREE.MeshBasicMaterial({color:new THREE.Color(fx.c),side:THREE.DoubleSide,transparent:true}));o.rotation.x=-Math.PI/2}
   else if(fx.k=='l')o=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(P.x/U,.7,P.y/U),new THREE.Vector3(fx.x/U,.7,fx.y/U)]),new THREE.LineBasicMaterial({color:0xffffff}));
   else o=new THREE.Mesh(new THREE.SphereGeometry(.6,8,6),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true}));return o},
  (fx,o)=>{if(fx.k=='r')o.position.set(P.x/U,.1,P.y/U);else if(fx.k=='x'){o.position.set(fx.x/U,.7,fx.y/U);o.scale.setScalar(1+(.3-fx.t)*6);o.material.opacity=Math.max(0,fx.t*3)}});
 syn(MO,S.boss?[S.boss]:[],mkBoss,(B,o)=>{const u=o.userData;o.position.set(B.x/U,u.z+1+Math.sin(S.t*3)*.3,B.y/U);o.rotation.y=Math.atan2(P.x-B.x,P.y-B.y);u.mt.color.set(B.fl>0?0xffffff:u.c);
  const spd=u.mid?1.2:(u.rid===4?1.6:u.rid===6?.6:-.9);
  u.orb.forEach((m,i)=>{const a=S.t*spd+i*(6.283/u.orb.length),r=u.z+1.6+(u.rid===4?Math.sin(S.t*3+i)*.3:0);m.position.set(Math.cos(a)*r,Math.sin(S.t*2+i)*.3,Math.sin(a)*r)});
  const col=u.mid?'#4af':({1:'#a3f',2:'#3ca',3:'#f84',4:'#ca3',5:'#6ae',6:'#f58'}[u.rid]||'#a3f');
  u.sp.position.set(0,u.z+2.4,0);u.sp.rotation.y=0;setLab(u.sp,B.txt,col)});
 mini();drawBig();rd.render(sc,cam)}
function mini(){const c=$('mm').getContext('2d'),s=.045/K,P=S.P;c.fillStyle='#000';c.fillRect(0,0,114,128);c.strokeStyle='#999';c.lineWidth=1;c.strokeRect(.5,.5,113,127);
 const mp=(x,y)=>[4+(x-250*K)*s,4+(y-60*K)*s];
 REG.forEach(r=>{c.beginPath();r.p.forEach((p,i)=>{const q=mp(p[0],p[1]);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.closePath();c.strokeStyle=r.open?'#fff':'#555';c.stroke()});
 const q=mp(P.x,P.y);c.fillStyle='#fff';c.fillRect(q[0]-1.5,q[1]-1.5,3,3);
 if(S.boss){const b=mp(S.boss.x,S.boss.y);const cols={tup:'#4af',lst:'#a3f',tup_pair:'#3ca',dict_core:'#f84',set_chaos:'#ca3',func_def:'#6ae',class_king:'#f58'};c.fillStyle=cols[S.boss.n]||'#a3f';c.fillRect(b[0]-2.5,b[1]-2.5,5,5)}}
/* ---------- HUD / 입력 ---------- */
function hud(){const P=S.P,mh=maxHp(),need=xpNeed(),pc=Math.floor(S.xp/need*100);
 $('hpb').style.width=Math.max(0,P.hp)/mh*100+'%';$('spb').style.width=P.st+'%';
 $('hpt').textContent=Math.ceil(P.hp)+'/'+mh;$('spt').textContent=Math.floor(P.st)+'/100';
 $('lv').textContent='Lv.'+S.lv;$('xpb').style.width=pc+'%';$('xpt').textContent='XP '+pc+'%';
 $('st').textContent=`코인 ${S.coin}`+(S.pts?` | 스텟포인트 ${S.pts}`:'');
 // 퀵슬롯 포션 개수
 const qp={hp:S.pots.hp.length,atk:S.pots.atk.length,xp:S.pots.xp.length};
 ['hp','atk','xp'].forEach(k=>{const el=$('q'+k),slot=el.parentElement;el.textContent=qp[k];slot.classList.toggle('empty',qp[k]<=0)});
 {const r=S.reg;$('rn').textContent=r?r.nm+(r.lv>0?` (추천 Lv.${r.lv})`:''):''}
 $('ph').textContent=S.boss?('보스: '+S.boss.n):'보스 재생성 대기';
 $('vars').innerHTML=P.ld?`<span class="v" style="background:#fff;color:#000">${wname(P.wp)} — ${P.ld.n} = ${P.ld.v} 장전됨</span> <span class="d">클릭 → print(${P.ld.n})</span>`:`<span class="d">&gt;&gt;&gt; ${wname(P.wp)} — 클릭 → input()</span>`;
 $('wst').textContent=P.ld?`print(${P.ld.n})  [${P.ld.v}]`:'input()';
 // 로그는 내부 기록만 유지하고, 화면 프롬프트는 한 줄로 표시
 const B=S.boss,bb=$('bb');bb.style.display=B?'block':'none';if(B){const cols={tup:'#4af',lst:'#a3f',tup_pair:'#3ca',dict_core:'#f84',set_chaos:'#ca3',func_def:'#6ae',class_king:'#f58'};const col=cols[B.n]||'#a3f';bb.style.color=bb.style.borderColor=col;$('bbn').textContent=(B.n=='tup'?'MID BOSS  ':'BOSS  ')+B.n;$('bbf').style.width=Math.max(0,B.hp)/B.max*100+'%'}
 drawLP()}
function showOv(){const o=$('ov');o.style.display='flex';
 if(!S.over){showAccountHome();return;}
 o.innerHTML=`<div class="mmx"><b class="e">${escapeHTML(S.over.m)}</b><div class="d">부활 지점을 골라</div>${S.cps.map((c,i)=>`<button data-i="${i}">부활 · ${escapeHTML(c.nm)}</button>`).join('')}<button id="mh">계정 메인 화면</button></div>`;
 o.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{respawn(+b.dataset.i);ACCOUNT?.requestSave()});
 $('mh').onclick=()=>showAccountHome();
}
function pauseHome(){S.menu='pause';for(const k in keys)keys[k]=0;releaseGameLock();const el=$('mn');el.className='pause-ui';el.style.display='block';el.innerHTML=`<div class="pause-card"><div class="pause-title">PAUSE</div><div class="pause-actions"><button data-pause="settings">설정</button><button data-pause="friends">친구</button><button data-pause="exit">나가기</button></div><div class="pause-muted" style="margin-top:14px">ESC를 누르면 게임으로 돌아갑니다.</div></div>`}
function pauseSettings(){const el=$('mn');el.innerHTML=`<div class="pause-card"><div class="pause-title">설정</div><div class="pause-row"><span>마우스 감도</span><input id="sens" type="range" min="0.001" max="0.012" step="0.0005" value="${mouseSensitivity}"><b id="sensv">${(mouseSensitivity/.004).toFixed(2)}x</b></div><div class="pause-row"><span>소리</span><input id="sound" type="checkbox" ${gameSettings.sound?'checked':''}></div><div class="pause-row"><span>화면 흔들림</span><input id="shake" type="checkbox" ${gameSettings.screenShake?'checked':''}></div><div class="pause-muted">마우스 감도는 Shift로 커서를 고정했을 때의 시점 이동에 적용돼.</div><button class="pause-back" data-pause="home">뒤로</button></div>`;el.querySelector('#sens').oninput=e=>{mouseSensitivity=+e.target.value;ACCOUNT?.requestSave();el.querySelector('#sensv').textContent=(mouseSensitivity/.004).toFixed(2)+'x'};el.querySelector('#sound').onchange=e=>{gameSettings.sound=e.target.checked;ACCOUNT?.requestSave()};el.querySelector('#shake').onchange=e=>{gameSettings.screenShake=e.target.checked;ACCOUNT?.requestSave()}}
function saveFriends(){ACCOUNT?.requestSave();}
function pauseFriends(){const el=$('mn');const render=()=>{const friends=friendData.friends.map((n,i)=>`<div class="pause-person"><span>${escapeHTML(n)}</span><button data-friend="remove" data-index="${i}">삭제</button><button data-friend="report" data-index="${i}">신고</button><button data-friend="block" data-index="${i}">차단</button></div>`).join('')||'<div class="pause-muted">등록된 친구가 없어.</div>';const blocked=friendData.blocked.map((n,i)=>`<div class="pause-person"><span>${escapeHTML(n)}</span><button data-friend="unblock" data-index="${i}">차단 해제</button></div>`).join('')||'<div class="pause-muted">차단한 친구가 없어.</div>';el.querySelector('.friends-content').innerHTML=`<div class="pause-row"><input class="pause-input" id="friendName" maxlength="20" placeholder="친구 닉네임"><button data-friend="add">추가</button></div><h3>친구 목록</h3><div class="pause-list">${friends}</div><h3>차단 목록</h3><div class="pause-list">${blocked}</div><hr style="border-color:#333"><h3>계정 및 서버</h3><div class="pause-muted">로그인한 계정으로 성장 데이터와 이 목록을 저장합니다. 친구 초대·메시지·신고 전송은 아직 제공하지 않습니다.</div><div class="pause-row"><span>계정 연동</span><button data-friend="account">계정 정보</button></div><div class="pause-row"><span>서버 열기</span><button data-friend="server">저장 상태</button></div>`};el.innerHTML=`<div class="pause-card"><div class="pause-title">친구</div><div class="friends-content"></div><button class="pause-back" data-pause="home">뒤로</button></div>`;render();el.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pause){pauseAction(b.dataset.pause);return}const a=b.dataset.friend;if(!a)return;const i=+b.dataset.index;if(a==='add'){const input=el.querySelector('#friendName'),name=input.value.trim();if(!name)return;if(name===NAME)return alert('자기 자신은 추가할 수 없어.');if(friendData.friends.includes(name))return alert('이미 친구 목록에 있어.');if(friendData.blocked.includes(name))return alert('차단 목록에 있는 닉네임이야.');friendData.friends.push(name);saveFriends();render()}else if(a==='remove'||a==='block'||a==='report'||a==='unblock'){const list=a==='unblock'?friendData.blocked:friendData.friends;const name=list[i];if(!name)return;if(a==='remove')friendData.friends.splice(i,1);if(a==='block'){friendData.friends.splice(i,1);if(!friendData.blocked.includes(name))friendData.blocked.push(name)}if(a==='unblock')friendData.blocked.splice(i,1);if(a==='report')alert('신고 내용은 이 기기에 기록되지 않아. 실제 신고 전송은 서버 연결 후 가능해.');saveFriends();render()}else if(a==='account')alert(ACCOUNT?.user?'계정 로그인 완료 · '+NAME+'\n이 계정의 데이터만 불러오고 저장합니다.':'로그인이 필요합니다.');else if(a==='server')alert($('cloudStatus').textContent+'\n계정·저장은 Supabase, 게임 화면은 GitHub Pages에서 제공합니다. 공유 보스·멀티플레이 서버는 별도입니다.')}}
function escapeHTML(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function pauseAction(a){if(a==='settings')pauseSettings();else if(a==='friends')pauseFriends();else if(a==='home')pauseHome();else if(a==='exit'){S.menu=0;$('mn').style.display='none';S.hold=1;releaseGameLock();ACCOUNT?.save();showAccountHome()}}
$('mn').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pause)pauseAction(b.dataset.pause)});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();
 if(k==='escape'&&S&&!S.over){e.preventDefault();e.stopPropagation();if(S.menu==='pause'){S.menu=0;$('mn').style.display='none';$('mn').className='';requestGameLock()}else if(S.menu){closeMenu()}else if(!S.hold){pauseHome()}return}
 if(e.target.tagName=='INPUT')return;
 if(k==='shift'&&!e.repeat){e.preventDefault();if(!S||S.over||S.hold||S.menu)return;if(document.pointerLockElement===C)releaseGameLock();else requestGameLock();return}
 keys[k]=1;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
 if(!S||S.over||S.hold)return;if(S.menu){if(k=='g')closeMenu();else if(/^[1-9]$/.test(k))buy(+k-1);return}
 if(k=='m')toggleMap();else if(k=='b')lpTab('bag');else if(k=='c')lpTab('stat');else if(k=='t')lpTab('trade');
 if(S.P.stun>0)return;
 if(k=='g'){const b=nearB();if(b)openMenu(b)}else if(k=='k')useWeapon();else if(k==' ')dash();else if(k=='1'||k=='2'||k=='3')spend('sah'[+k-1]);
 else if(k=='4')usePotion('hp');else if(k=='5')usePotion('atk');else if(k=='6')usePotion('xp')});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);
C.addEventListener('mousedown',()=>{if(S&&!S.over&&!S.edit&&!S.menu&&!S.hold){useWeapon()}});
addEventListener('mousemove',e=>{if(S&&!S.edit&&!S.menu&&document.pointerLockElement===C){yaw-=e.movementX*mouseSensitivity;pitch=Math.max(.4,Math.min(1.2,pitch+e.movementY*mouseSensitivity))}});
/* ---------- 무기 / 레벨 / 스텟 / 리스폰 / 지도 / 왼쪽 창 ---------- */
const maxHp=()=>20+5*S.sx.h,atkMul=()=>1+.12*S.sx.a,spdMul=()=>1+.06*S.sx.s,xpNeed=()=>20+10*S.lv*S.lv;
const WEAPONS=[
 {nm:'int(input())/print()',d:'값 1개 흡수 → 단발',mat:'int',cost:5},
 {nm:'list(input().split())/print()',d:'값 여러 개 흡수 → 연발',mat:'list',cost:5},
 {nm:'map(int, input().split())/print()',d:'값 여러 개 흡수 → 부채꼴',mat:'map',cost:3},
 {nm:'for x in input():/print()',d:'값 4개 흡수 → 빠른 연발',mat:'for',cost:6},
 {nm:'while input():/print()',d:'값 3개 흡수 → 초고속 연발',mat:'while',cost:6},
 {nm:'if input():/print()',d:'큰 값 우선 1개 흡수 → 강화 단발',mat:'if',cost:5},
 {nm:'def f(input()):/return',d:'값 2개 흡수 → 합산 강력 발사',mat:'def',cost:7},
 {nm:'lambda: print()',d:'값 5개 흡수 → 넓은 부채꼴',mat:'lambda',cost:6},
 {nm:'class X:/print()',d:'값 3개 흡수 → 삼방향 동시발사',mat:'class',cost:8},
 {nm:'try: input()/except',d:'값 제한 무시 흡수 → 단발',mat:'try',cost:7},
 {nm:'yield input()/print()',d:'값 2개 흡수 → 관통 연발',mat:'yield',cost:8},
 {nm:'with input():/print()',d:'값 3개 흡수 → 느린 고화력',mat:'with',cost:7}];
const DROPS={1:[['int',70],['list',25],['map',5]],2:[['for',60],['while',30],['if',10]],3:[['True',45],['False',45],['None',10]],4:[['def',55],['return',35],['lambda',10]],5:[['class',60],['import',30],['try',10]],6:[['yield',50],['with',35],['raise',15]]};
function dropMats(id){const tb=DROPS[id]||DROPS[1],got={};let r=R()*100,main=tb[0][0];
 for(const [n,pc] of tb){if(r<pc){main=n;break}r-=pc}
 got[main]=1+Math.floor(R()*5);
 tb.forEach(([n,pc])=>{if(n!==main&&R()<Math.min(.4,pc/100))got[n]=1+Math.floor(R()*3)});
 for(const k in got)S.inv[k]=(S.inv[k]||0)+got[k];
 log(Object.entries(got).map(([k,n])=>`${k} ${n}개`).join(', ')+' 획득!','e');LP.h=''}
const ENH_MAX=10,enhCost=e=>3+2*e,ENH_P=[100,95,90,80,70,60,50,40,30,20];let MSG='';
const curW=()=>S.wl[S.P.wp]||S.wl[0],wMul=()=>1+.15*curW().enh;
const wname=i=>{const w=S.wl[i]||S.wl[0];return WEAPONS[w.k].nm+(w.enh?` +${w.enh}`:'')};
function gainXp(n){S.xp+=n;while(S.xp>=xpNeed()){S.xp-=xpNeed();S.lv++;S.pts++;S.P.hp=maxHp();log(`레벨 업! Lv.${S.lv} — 스텟포인트 +1 (C)`,'e')}}
function useWeapon(){const P=S.P;if(P.stun>0||S.over||S.hold||S.menu)return;
 const w=curW(),def=WEAPONS[w.k],k=w.k,en=w.enh;
 if(!P.ld){if(S.cool.a>0)return;S.cool.a=.25;S.fx.push({k:'r',r:70,t:.2,c:'#fff'});
  // 흡수 개수 / 필터
  let cnt=1, ignoreCap=false, preferHigh=false;
  if(k===1)cnt=3+Math.floor(en/2);
  else if(k===2)cnt=2+Math.floor(en/3);
  else if(k===3)cnt=4+Math.floor(en/3);          // for
  else if(k===4)cnt=3+Math.floor(en/3);          // while
  else if(k===5){cnt=1;preferHigh=true}          // if
  else if(k===6)cnt=2;                           // def
  else if(k===7)cnt=5+Math.floor(en/4);          // lambda
  else if(k===8)cnt=3;                           // class
  else if(k===9){cnt=1;ignoreCap=true}           // try
  else if(k===10)cnt=2+Math.floor(en/4);         // yield
  else if(k===11)cnt=3;                          // with
  let pool=S.mobs.filter(q=>d(q,P)<70&&(ignoreCap||q.v<=cap()));
  if(preferHigh)pool=pool.sort((a,b)=>b.v-a.v||d(a,P)-d(b,P));
  else pool=pool.sort((a,b)=>d(a,P)-d(b,P));
  const ms=pool.slice(0,cnt);
  if(!ms.length){toast('input() → 흡수할 값이 없어','warn');return log('input() → 주변에 값이 없거나 너무 커서 취소','d');}
  ms.forEach(m=>{S.mobs.splice(S.mobs.indexOf(m),1);S.fx.push({k:'l',x:m.x,y:m.y,t:.15})});S.ab+=ms.length;
  const vals=ms.map(m=>m.v),nm=ms.map(m=>m.n).join(',');
  P.ld={n:nm,v:vals.length>1?`[${vals.join(', ')}]`:vals[0],vals};toast(`input()  ${nm}  ⇢  ${P.ld.v}`,'absorb');log(`${def.nm.split('/')[0]} → ${nm} = ${P.ld.v}`)}
 else{if(S.cool.p>0)return;
  // 발사 쿨다운 (무기별)
  const cds=[.30,.28,.30,.18,.12,.35,.40,.32,.30,.30,.22,.45];
  S.cool.p=(cds[k]||.3)-.05*S.rl;
  const l=P.ld,m=wMul();P.ld=null;toast(`print(${l.n})  →  발사!`,'fire');log(`print(${l.n})`);
  if(k===0||k===9){ // int / try — 단발
   fire({v:l.vals[0],m});
  }else if(k===1||k===3){ // list / for — 연발
   const gap=k===3?.07:.12;
   l.vals.forEach((v,i)=>S.q.push({t:i*gap,f:()=>fire({v,m})}));
  }else if(k===4){ // while — 초고속 연발
   l.vals.forEach((v,i)=>S.q.push({t:i*.05,f:()=>fire({v,m})}));
  }else if(k===2||k===7){ // map / lambda — 부채꼴
   const n=l.vals.length,spread=k===7?.22:.14;
   l.vals.forEach((v,i)=>fire({v,m,off:(i-(n-1)/2)*spread}));
  }else if(k===5){ // if — 강화 단발
   fire({v:l.vals[0],m:m*1.4});
  }else if(k===6){ // def — 합산 강력
   const sum=l.vals.reduce((a,b)=>a+b,0);
   fire({v:sum,m:m*1.2});
  }else if(k===8){ // class — 삼방향
   l.vals.forEach((v,i)=>{const off=(i-1)*.28;fire({v,m,off})});
  }else if(k===10){ // yield — 빠른 연발 + 약간 강화
   l.vals.forEach((v,i)=>S.q.push({t:i*.08,f:()=>fire({v,m:m*1.15})}));
  }else if(k===11){ // with — 느린 고화력
   l.vals.forEach((v,i)=>S.q.push({t:i*.2,f:()=>fire({v,m:m*1.5})}));
  }else{
   fire({v:l.vals[0],m});
  }
 }}
const CPS={1:[1485,1170]};
function addCp(id){const c=CPS[id];if(!c||S.cps.some(q=>q.id==id))return;const nm=REG.find(r=>r.id==id).nm;S.cps.push({id,x:c[0]*K,y:c[1]*K,nm});log(`리스폰 지점 등록: ${nm}`,'e')}
function respawn(i){const P=S.P,c=S.cps[i]||S.cps[0];P.x=c.x;P.y=c.y;P.hp=maxHp();P.st=100;P.stun=0;P.dash=0;P.ld=null;S.bul=[];S.q=[];if(S.reg)S.regionMobs[S.reg.id]=S.mobs;S.over=null;S.reg=null;$('ov').style.display='none';log('부활했다 — '+c.nm)}
function spend(t){if(S.pts<1)return;S.pts--;S.sx[t]++;if(t=='h')S.P.hp+=5;LP.h=''}
const LP={t:'stat',h:''};
function lpTab(t){LP.t=t;LP.h=''}
function drawLP(){let h;
 if(LP.t=='stat'){h=`<div>Lv.${S.lv} · XP ${S.xp}/${xpNeed()}</div><div class="row"><b>스텟 포인트</b><b>${S.pts}</b></div>`+
  [['s','1 이동속도',`+${6*S.sx.s}%`],['a','2 공격력',`+${12*S.sx.a}%`],['h','3 체력',`최대 ${maxHp()}`]].map(r=>`<div class="row"><span>${r[1]} Lv${S.sx[r[0]]}<br><span class="d">${r[2]}</span></span><button data-st="${r[0]}" ${S.pts?'':'disabled'}>+</button></div>`).join('')+`<div class="d" style="margin-top:8px">레벨업마다 포인트 +1</div>`}
 else if(LP.t=='bag'){
   const drops=Object.keys(S.inv).filter(k=>S.inv[k]>0).map(k=>[k,k]);
   const potions=[['xp','경험치'],['hp','체력'],['atk','공격력']].filter(([k])=>S.pots[k].length>0);
   const weapons=S.wl.map((x,i)=>({w:WEAPONS[x.k],i,e:x.enh}));
   h=`<div class="row"><b>코인</b><b>${S.coin}</b></div>`;
   if(drops.length) h+=`<div style="margin-top:8px"><b>드롭 아이템</b></div>`+drops.map(([k,n])=>`<div class="row"><span class="mat">${n}</span><b class="mat-have">${S.inv[k]}개</b></div>`).join('');
   if(potions.length) h+=`<div style="margin-top:8px"><b>물약</b></div>`+potions.map(([k,n])=>`<div class="row"><span>${n} 물약 × ${S.pots[k].length}</span><button data-use="${k}">사용</button></div>`).join('');
   if(weapons.length) h+=`<div style="margin-top:8px"><b>무기</b></div>`+weapons.map(({w,i,e})=>`<div class="row"><span>${w.nm}${e?` +${e}`:''}<br><span class="d">${w.d}</span></span>${S.P.wp==i?'<span>장착중</span>':`<button data-eq="${i}">장착</button>`}</div>`).join('')+'<div class="d" style="margin-top:6px">새 무기는 제작소, 강화는 강화소에서</div>';
   if(!drops.length&&!potions.length&&!weapons.length) h+=`<div class="d" style="margin-top:10px">가방이 비어 있어.</div>`;
 }
 else h='<div><b>교환</b></div><div class="d">온라인 오픈 후 사용할 수 있어.</div><div style="margin-top:6px">'+'<span class="slot"></span>'.repeat(6)+'</div>';
 h=LP.t+h;if(h===LP.h)return;LP.h=h;$('lpc').innerHTML=h.slice(LP.t.length);document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t==LP.t))}
$('lp').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.t)lpTab(b.dataset.t);else if(b.dataset.st)spend(b.dataset.st);else if(b.dataset.eq!=null){S.P.wp=+b.dataset.eq;S.P.ld=null;LP.h=''}
 else if(b.dataset.use){usePotion(b.dataset.use)}};
$('qs').onclick=e=>{const slot=e.target.closest('.qslot');if(!slot||slot.classList.contains('empty')||!S||S.over||S.hold||S.menu)return;usePotion(slot.dataset.p)};
function toggleMap(){const b=$('bm');b.style.display=b.style.display=='block'?'none':'block'}
function drawBig(){if($('bm').style.display!='block')return;const c=$('bmc').getContext('2d'),s=.106,mp=(x,y)=>[10+(x-250*K)*s,10+(y-60*K)*s];c.fillStyle='#000';c.fillRect(0,0,360,390);c.lineWidth=1;
 REG.forEach(r=>{c.beginPath();r.p.forEach((p,i)=>{const q=mp(p[0],p[1]);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.closePath();c.fillStyle=r===S.reg?'#222':'#111';c.fill();c.strokeStyle='#fff';c.stroke();
  if(r.lv!=null){const cx=r.p.reduce((a,q)=>a+q[0],0)/r.p.length,cy=r.p.reduce((a,q)=>a+q[1],0)/r.p.length,q=mp(cx,cy);c.fillStyle='#bbb';c.font='11px monospace';c.textAlign='center';c.fillText(r.nm,q[0],q[1]);if(r.lv>0){c.fillStyle='#777';c.fillText('Lv.'+r.lv,q[0],q[1]+13)}}});
 GATES.forEach(g=>{const q=mp(g.x,g.y);c.fillStyle='#fa4';c.fillRect(q[0]-3,q[1]-1,6,3)});
 S.cps.forEach(k=>{const q=mp(k.x,k.y);c.fillStyle='#fa4';c.fillRect(q[0]-.5,q[1]-9,1.5,10);c.beginPath();c.moveTo(q[0],q[1]-9);c.lineTo(q[0]+7,q[1]-6);c.lineTo(q[0],q[1]-3);c.fill()});
 if(S.boss){const q=mp(S.boss.x,S.boss.y);const cols={tup:'#4af',lst:'#a3f',tup_pair:'#3ca',dict_core:'#f84',set_chaos:'#ca3',func_def:'#6ae',class_king:'#f58'};c.fillStyle=cols[S.boss.n]||'#a3f';c.fillRect(q[0]-3,q[1]-3,6,6)}
 const P=S.P,q=mp(P.x,P.y);c.fillStyle='#fff';c.beginPath();c.arc(q[0],q[1],3+Math.sin(S.t*6),0,6.3);c.fill();
 c.fillStyle='#fff';c.textAlign='left';c.font='12px monospace';c.fillText('MAP — M으로 닫기 · 주황 깃발 = 리스폰 지점',8,382)}
function connectOnline(){
 const url=new URL(location.href).searchParams.get('server');if(!url||!('WebSocket'in window))return;
 try{NET=new WebSocket(url);NET.onopen=()=>{NET.send(JSON.stringify({type:'hello',name:NAME}))};
 NET.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return};if(m.type==='welcome'){NET_ID=m.id;NET_HOST=m.host;NET_PEERS=m.players||{};log('온라인 서버 연결됨','e')}
 else if(m.type==='players')NET_PEERS=m.players||{};
 else if(m.type==='world'&&!NET_HOST&&m.state){const w=m.state;if(w.regionMobs)S.regionMobs=w.regionMobs;if(w.bosses)S.bosses=w.bosses;if(S.reg){S.mobs=S.regionMobs[S.reg.id]||[];S.boss=S.bosses[S.reg.id]||null}}
 };
 NET.onclose=()=>log('온라인 서버 연결 끊김','e');NET.onerror=()=>log('온라인 서버 연결 오류','e');
 }catch(e){log('온라인 연결 실패','e')}
}
function netTick(){if(!NET||NET.readyState!==1||!S)return;const reg=S.reg?.id||0;NET.send(JSON.stringify({type:'position',x:S.P.x,y:S.P.y,reg,name:NAME}));if(NET_HOST&&Date.now()-NET_LAST>500){NET_LAST=Date.now();NET.send(JSON.stringify({type:'world',state:{regionMobs:S.regionMobs,bosses:S.bosses}}))}}
function loop(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;update(dt);hud();render();requestAnimationFrame(loop)}
reset();S.hold=1;requestAnimationFrame(loop);

