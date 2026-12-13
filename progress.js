/* CODE SURVIVOR account save format v1. No tokens, passwords or scene objects. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.GameProgress=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const MATERIALS=['int','list','map','for','while','if','True','False','None','def','return','lambda','class','import','try','yield','with','raise'];
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const number=(v,d=0,min=0,max=1e9)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
  const integer=(v,d=0,min=0,max=1e9)=>Math.floor(number(v,d,min,max));
  const text=(v,n=20)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,n):'';
  const record=(v,keys,max=1e9)=>Object.fromEntries(keys.map(k=>[k,integer(object(v)?v[k]:0,0,0,max)]));
  const names=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string').map(x=>text(x)).filter(Boolean))].slice(0,100):[];
  function normalize(raw){
    if(!object(raw)||raw.version!==1||!object(raw.progress))throw new Error('save_version_unsupported');
    const p=raw.progress,pp=object(p.player)?p.player:{};
    const weapons=Array.isArray(p.wl)?p.wl.filter(w=>object(w)&&Number.isInteger(w.k)&&w.k>=0&&w.k<12).slice(0,200).map(w=>({k:w.k,enh:integer(w.enh,0,0,10)})):[];
    if(!weapons.length)weapons.push({k:0,enh:0});
    const pots=Object.fromEntries(['xp','hp','atk'].map(k=>[k,Array.isArray(p.pots?.[k])?p.pots[k].slice(0,2000).map(v=>integer(v,1,1,6)):[]]));
    const settings=object(raw.settings)?raw.settings:{};
    const social=object(raw.social)?raw.social:{};
    return {version:1,progress:{
      ...record(p,['coin','xp','pts','ab','pr','ax','rl']),
      lv:integer(p.lv,1,1,10000),sx:record(p.sx,['s','a','h'],10000),
      bn:record(p.bn,['i','p','r','c'],10000),wl:weapons,inv:record(p.inv,MATERIALS),pots,
      player:{x:number(pp.x,2079,-10000,10000),y:number(pp.y,1330,-10000,10000),hp:number(pp.hp,20,0,50020),wp:integer(pp.wp,0,0,weapons.length-1)},
      checkpoints:Array.isArray(p.checkpoints)?[...new Set(p.checkpoints.filter(x=>x===0||x===1))]:[0],
      regionKills:record(p.regionKills,['1','2','3','4','5','6']),
      cooldownUntil:Object.fromEntries(['1','2','3','4','5','6'].map(k=>[k,number(p.cooldownUntil?.[k],0,0,8640000000000000)]))
    },profile:{nickname:text(raw.profile?.nickname,12)},settings:{
      mouseSensitivity:number(settings.mouseSensitivity,.004,.001,.012),
      sound:typeof settings.sound==='boolean'?settings.sound:true,
      screenShake:typeof settings.screenShake==='boolean'?settings.screenShake:true
    },social:{friends:names(social.friends),blocked:names(social.blocked)}};
  }
  function pack(S,meta={},now=Date.now()){
    return normalize({version:1,progress:{
      coin:S.coin,lv:S.lv,xp:S.xp,pts:S.pts,sx:S.sx,wl:S.wl,inv:S.inv,pots:S.pots,
      bn:S.bn,ab:S.ab,pr:S.pr,ax:S.ax,rl:S.rl,
      player:{x:S.P.x,y:S.P.y,hp:S.P.hp,wp:S.P.wp},
      checkpoints:S.cps.map(c=>c.id),regionKills:S.regionKills,
      cooldownUntil:Object.fromEntries(Object.entries(S.bossCooldowns).map(([id,t])=>[id,t>S.t?now+(t-S.t)*1000:0]))
    },profile:{nickname:meta.nickname},settings:meta.settings,social:meta.social});
  }
  function restore(S,raw,options={}){
    const save=normalize(raw),p=save.progress;
    for(const k of ['coin','lv','xp','pts','sx','wl','inv','pots','bn','ab','pr','ax','rl','regionKills'])S[k]=p[k];
    const spawn={x:2079,y:1330},position=p.player;
    const dead=position.hp<=0;
    if(!dead&&(!options.positionOk||options.positionOk(position.x,position.y))){S.P.x=position.x;S.P.y=position.y;}
    else {S.P.x=spawn.x;S.P.y=spawn.y;}
    S.P.hp=dead?20+5*S.sx.h:Math.min(20+5*S.sx.h,position.hp);
    S.P.wp=position.wp;S.P.ld=null;S.P.z=0;S.P.vz=0;
    S.cps=S.cps.filter(c=>c.id===0);
    for(const id of p.checkpoints)if(id!==0&&options.checkpoint){const cp=options.checkpoint(id);if(cp)S.cps.push(cp);}
    const now=options.now??Date.now();
    S.bossCooldowns=Object.fromEntries(Object.entries(p.cooldownUntil).map(([id,t])=>[id,S.t+Math.min(300,Math.max(0,(t-now)/1000))]));
    S.reg=null;S.boss=null;S.bosses={};S.mobs=[];S.regionMobs={};S.bul=[];S.q=[];S.fx=[];S.over=null;
    return save;
  }
  return {normalize,pack,restore};
});
