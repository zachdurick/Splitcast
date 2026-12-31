// Local preferences and lineup recall. Keep the previous bookmark format unchanged.
let teams=[], autoRetry=true, remembered=null, mixerOpen=false, preferencesReady=false;
let lastPreferences='', lastMix='', restoring=false;
const normalizeTeam=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const teamMatch=g=>{
  const title=' '+normalizeTeam(g.title)+' ';
  const mapped=byStream.get(gameUrl(g));
  return !!(mapped&&favoriteMatch(mapped))||teams.some(name=>title.includes(' '+normalizeTeam(name)+' '));
};
function knownGame(item){
  if(!item?.url || typeof item.url!=='string')return null;
  const clean=parse(item.url);
  if(!clean)return null;
  const text=(v,len)=>typeof v==='string'?v.slice(0,len):'';
  return {url:clean.url,title:text(item.title,130)||clean.title,league:text(item.league,52)||clean.league,sport:text(item.sport,30)};
}
function readSettings(raw){
  let cfg={};
  try{cfg=JSON.parse(raw||'{}')||{};}catch{notice('Could not read previous preferences.');}
  smartOn=cfg.smart===true;autoRetry=cfg.autoRetry!==false;autoSwitch=cfg.autoSwitch!==false;
  for(const n of [2,3,4])if(validShape(n,cfg.patterns?.[n]))patterns[n]=cfg.patterns[n];
  setEfficiency(cfg.efficient===true,false);
  teams=Array.isArray(cfg.teams)?cfg.teams.filter(x=>typeof x==='string'&&x.length<=65&&normalizeTeam(x)).slice(0,50):[];
  const l=cfg.lineup;
  remembered=null;
  if(Array.isArray(l?.games) && l.games.length>=2 && l.games.length<=4){
    const games=l.games.map(entry=>{
      const g=knownGame(entry?.g);
      return g?{g,volume:Number.isInteger(entry.volume)?Math.max(0,Math.min(100,entry.volume)):75,on:!!entry.on}:null;
    });
    if(games.some(Boolean))remembered={games,muted:!!l.muted,shape:validShape(games.length,l.shape)?l.shape:patterns[games.length]};
  }
  restoreAlerts(cfg);
  preferencesReady=true;lastPreferences=settingsJSON();
}
function settingsJSON(){return JSON.stringify({version:4,smart:smartOn,teams,autoRetry,autoSwitch,efficient,patterns,lineup:remembered,alerts:pref,watches,inbox,delivered});}
function persist(){
  if(!preferencesReady||restoring)return;
  const data=settingsJSON();
  if(data===lastPreferences)return;
  lastPreferences=data;
  send('preferences',{data});
}
function remember(){
  if(restoring||!preferencesReady)return;
  if(active()&&!trial?.auto){
    const games=current().map(p=>p.g&&p.load?{g:knownGame(p.g),volume:p.volume,on:p.on}:null);
    if(games.some(Boolean))remembered={games,muted,shape:patterns[count]};
    persist();
  }
  $('#resumeBox').hidden=active()||!remembered;
  if(remembered){
    const text=remembered.games.filter(Boolean).map(x=>x.g.title).join('  ·  ');
    $('#resumeNames').textContent=text;$('#resume').title='Restore '+text;
  }
}
function restoreLineup(){
  if(!remembered||active())return;
  const l=remembered;
  restoring=true;
  current().forEach((_,i)=>drop(i));
  count=l.games.length;focus=target=-1;audio=-1;lastAudio=0;
  muted=l.muted;
  if(validShape(count,l.shape))patterns[count]=l.shape;
  seats=Array.from({length:4},(_,i)=>{
    const x=l.games[i];
    return x?{...make(x.g),volume:x.volume,on:x.on}:make();
  });
  lastAudio=Math.max(0,seats.findIndex(p=>p.on));
  if(!muted)audio=seats.findIndex(p=>p.on);
  current().forEach((p,i)=>{if(p.g)start(i,true);});
  restoring=false;guide=false;draw();
}
$('#resume').onclick=restoreLineup;
$('#forget').onclick=()=>{remembered=null;remember();persist();};
function favoriteGames(){
  const seen=new Set(), list=[];
  for(const g of [...(data.live||[]),...(data.all||[])]){
    if(!teamMatch(g)||seen.has(gameUrl(g)))continue;
    seen.add(gameUrl(g));list.push(g);
  }
  return list;
}
function followTeam(raw){
  const name=raw.trim().replace(/\s+/g,' ').slice(0,65);
  if(!normalizeTeam(name))return notice('Enter a team name.');
  if(teams.some(t=>normalizeTeam(t)===normalizeTeam(name)))return notice('That team is already on your list.');
  if(teams.length>=50)return notice('Remove a team before adding another.');
  teams.push(name);$('#teamName').value='';$('#query').value='';
  persist();guideList();
}
function renderTeams(){
  const show=tab==='teams';
  $('#teamTools').hidden=!show;
  $('#filter').hidden=show;
  if(!show)return;
  $('#teamList').innerHTML=teams.map((name,i)=>'<button data-unfollow="'+i+'" title="Remove '+esc(name)+'" aria-label="Remove '+esc(name)+'"><span>'+esc(name)+'</span>'+icon('close')+'</button>').join('');
}
function suggested(){
  const names=new Map();
  for(const g of [...(data.live||[]),...(data.all||[])]){
    const sides=g.title.split(/\s+(?:vs?\.?|versus|@|at|–)\s+/i);
    if(sides.length!==2)continue;
    for(const side of sides){
      const name=side.trim(),norm=normalizeTeam(name);
      if(norm && name.length<55&&!teams.some(x=>normalizeTeam(x)===norm))names.set(norm,name);
    }
    if(names.size>=6)break;
  }
  if(!names.size)return '';
  return '<div class="eyebrow">From the guide</div>'+[...names.values()].slice(0,6).map(name=>'<button class="recommend" data-follow="'+esc(name)+'">'+icon('plus')+'<span>'+esc(name)+'</span></button>').join('');
}
$('#followForm').onsubmit=e=>{e.preventDefault();followTeam($('#teamName').value);};
$('#teamList').onclick=e=>{
  const b=e.target.closest('[data-unfollow]');if(!b)return;
  teams.splice(+b.dataset.unfollow,1);persist();guideList();
};
function zoom(i){
  if(i<0||i>=count||!seats[i]?.g)return;
  focus=focus===i?-1:i;target=-1;
  if(focus>=0&&playing(seats[i])&&current().filter(p=>p.on&&playing(p)).length<2)sound(i,false);
  draw();
}
// A channel belongs to its game. Remap to native slots after every swap.
function applyMix(){
  const native=slots.map((_,i)=>seats[slots.indexOf(i)]);
  const levels={volumes:native.map(p=>p.volume),channels:native.map(p=>!muted&&p.on&&playing(p))};
  const key=JSON.stringify(levels);
  if(key!==lastMix){lastMix=key;send('mix',levels);}
}
function isAudible(i){const p=seats[i];return p.on&&!muted&&p.volume>0&&playing(p);}
function updateMixer(){
  $('#mixer').disabled=!active();
  if(!active())mixerOpen=false;
  $('#mixer').setAttribute('aria-pressed',String(mixerOpen));
  $('#mixPanel').hidden=!mixerOpen;
  $('#mute').innerHTML=icon(muted||!active()?'mute':'sound');
  $('#mute').disabled=!active();
  $('#mute').setAttribute('aria-pressed',String(muted));
  $('#mixPanel').classList.toggle('silent',muted);
  $('#mute').title=muted?'Restore sound  (M)':'Mute all  (M)';
  if(!mixerOpen)return;
  const body=$('#strips');
  body.style.setProperty('--channels',count);
  const id=current().map((p,i)=>[i,p.load,p.g?.title,playing(p),slots[i]]);
  if(body.dataset.contents!==JSON.stringify(id)){
    body.dataset.contents=JSON.stringify(id);
    body.innerHTML=current().map((p,i)=>{
      const name=p.g?.title||'Empty screen',off=!playing(p)?' disabled':'';
      return '<div class="strip" data-strip="'+i+'"><div class="stripHead"><span class="num">'+(i+1)+'</span><strong title="'+esc(name)+'">'+esc(name)+'</strong><output></output></div>'+
        '<div class="stripLine"><button data-channel="'+i+'"'+off+'></button><input type="range" aria-label="Screen '+(i+1)+' volume" min="0" max="100" step="1" value="'+p.volume+'"'+off+'></div></div>';
    }).join('');
  }
  current().forEach((p,i)=>{
    const strip=$('[data-strip="'+i+'"]');
    const slider=strip.querySelector('input'), button=strip.querySelector('button');
    const included=p.on&&playing(p);
    strip.classList.toggle('included',included);
    strip.classList.toggle('idle',!playing(p));
    button.innerHTML=icon(included&&!muted?'sound':'mute');
    button.title=(included?'Remove screen ':'Add screen ')+(i+1)+(included?' from mix':' to mix');
    if(muted&&current().some(q=>q.on&&playing(q)))button.title+=' · All sound muted (M to restore)';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed',String(included));
    slider.value=p.volume;slider.style.setProperty('--level',p.volume+'%');
    strip.querySelector('output').textContent=p.volume+'%';
  });
}
function changeChannel(i,on){
  const p=seats[i];if(!playing(p))return;
  p.on=on;
  if(on){
    if(p.volume===0)p.volume=75;
    lastAudio=i;
  }
  const next=current().findIndex(q=>q.on&&playing(q));
  if(next<0)muted=true;
  audio=muted?-1:on?i:next;
  draw();
}
$('#mixer').onclick=()=>{
  if(full)theater(false);
  syncOpen=false;mixerOpen=!mixerOpen;updateMixer();updateSync();arrange();
};
$('#strips').onclick=e=>{
  const b=e.target.closest('[data-channel]');if(!b)return;
  const i=+b.dataset.channel;
  if(muted && !current().some(x=>x.on&&playing(x)))muted=false;
  changeChannel(i,!seats[i].on);
};
$('#strips').oninput=e=>{
  const slider=e.target.closest('input');if(!slider)return;
  const i=+slider.closest('[data-strip]').dataset.strip,p=seats[i];
  p.volume=+slider.value;
  slider.style.setProperty('--level',p.volume+'%');
  slider.closest('.strip').querySelector('output').textContent=p.volume+'%';
  applyMix();
};
$('#strips').onchange=()=>{draw();};
