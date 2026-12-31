"use strict";
/*ART*/
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const paths={
  dash:'<rect x="3" y="3" width="8" height="10" rx="1.6"/><rect x="15" y="3" width="6" height="5" rx="1.5"/><rect x="3" y="17" width="8" height="4" rx="1.5"/><rect x="15" y="12" width="6" height="9" rx="1.5"/>',
  smart:'<path d="m10 4 2.6 6.4L19 13l-6.4 2.6L10 22l-2.6-6.4L1 13l6.4-2.6zM19 2v6m-3-3h6"/>',
  sync:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2M2 4l3-2M19 2l3 2"/>',
  edit:'<path d="M3 21l1-5L17 3l4 4L8 20zM14 6l4 4"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  bell:'<path d="M18.5 9a6.5 6.5 0 0 0-13 0c0 5-2.5 6.5-2.5 8h18c0-1.5-2.5-3-2.5-8ZM10 20a2.5 2.5 0 0 0 4 0M12 1v1.5"/>',
  scores:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M12 5v14M6 9h2v6M16 9h2v6h-2"/>',
  eye:'<path d="M2 12S5 5 12 5s10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  hiddenScore:'<path d="m3 3 18 18M10 5a11 11 0 0 1 12 7l-3 4M6 6l-4 6q4 9 15 6M9 10a3 3 0 0 0 5 4"/>',
  leaf:'<path d="M20 3c-4 3-8 1-13 4a7 7 0 0 0 8 12c5-3 6-9 5-16ZM3 21l12-11"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  mixer:'<path d="M5 3v5m0 5v8m7-18v10m0 5v3m7-18v3m0 5v10"/><circle cx="5" cy="10.5" r="2.4"/><circle cx="12" cy="15.5" r="2.4"/><circle cx="19" cy="8.5" r="2.4"/>',
  restore:'<path d="M3 5v5h5M3.5 10a9 9 0 1 1 1.6 7M12 7v5l3 2"/>',
  star:'<path d="M12 2.5l2.9 6 6.6 1-4.8 4.6 1.2 6.6-5.9-3.1-5.9 3.1 1.2-6.6-4.8-4.6 6.6-1z" fill="currentColor"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.2 2.4Q12 12 12 14M12 17h.01"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 010 8M19 5a10 10 0 010 14"/>',
  full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  exit:'<path d="M9 4v5H4m16 0h-5V4M9 20v-5H4m16 0h-5v5"/>',
  panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  refresh:'<path d="M4 10A8 8 0 0118 7l2 2m0-5v5h-5M20 14A8 8 0 016 17l-2-2m0 5v-5h5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.7"/><path d="m16 16 5 5"/>',
  play:'<path d="M6 4v16l14-8z" fill="currentColor" stroke-width="1.7"/>',
  link:'<path d="M10 7 13 4a5 5 0 017 7l-3 3m-3 3-3 3a5 5 0 01-7-7l3-3M8 16l8-8"/>',
  save:'<path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z"/>',
  focus:'<path d="M13 4h7v7M4 13v7h7M20 4l-7 7m-2 2-7 7"/>',
  page:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-15-2.5h.01m3 0h.01"/>',
  screen:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
  pick:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4M9 9l3 8 1-4 4-1z"/>',
  football:'<circle cx="12" cy="12" r="10"/><path d="M12 7.3 16.4 11 14.7 16H9.3l-1.7-5z" fill="currentColor"/><path d="M12 3v5M3 9l5 2m13-2-5 2m-7 5-3 4m9-4 3 4"/>',
  basket:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2v20M5 5q8 7 0 14M19 5q-8 7 0 14"/>',
  hockey:'<path d="M5 3l10 17h6v-4h-8M19 3 9 20H3v-4h8"/>',
  pool:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="9.5" r="2.7"/><circle cx="12" cy="15" r="3"/>',
  sport:'<path d="M8 3h8v6a4 4 0 01-8 0zM8 5H3q0 7 6 7m7-7h5q0 7-6 7m-3 2v5m-4 1h8"/>',
  swap:'<path d="M4 8h16l-4-4M20 16H4l4 4"/>',
  2:'<rect x="2" y="4" width="8.5" height="16" rx="1.6"/><rect x="13.5" y="4" width="8.5" height="16" rx="1.6"/>',
  3:'<rect x="2" y="4" width="10.5" height="16" rx="1.4"/><rect x="15" y="4" width="7" height="6.8" rx="1"/><rect x="15" y="13.2" width="7" height="6.8" rx="1"/>',
  4:[2,13.5].map(x=>[4,13.2].map(y=>'<rect x="'+x+'" y="'+y+'" width="8.5" height="6.8" rx="1.2"/>').join('')).join('')
};
$('#sprites').innerHTML=Object.entries(paths).map(([k,d])=>'<symbol id="i-'+k+'" viewBox="0 0 24 24">'+d+'</symbol>').join('');
const icon=k=>'<svg class="ico" aria-hidden="true"><use href="#i-'+k+'"/></svg>';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// Screen numbers change with the layout. Each WebView stays in its own native slot.
const slots=[0,1,2,3];
let nextLoad=0, muted=false, refreshing=true;
const stale=new Set();
let bookmarkBackup=null;
function send(type,extra={}){
  const message={type,...extra};
  if(message.id>=0)message.id=slots[message.id];
  if(message.boxes)message.boxes=slots.map((_,slot)=>extra.boxes[slots.indexOf(slot)]);
  chrome.webview.postMessage(message);
}
const btn=(act,sym,label,cls='',txt='')=>'<button class="'+cls+'" data-act="'+act+'" aria-label="'+label+'" title="'+label+'">'+(sym?icon(sym):'')+(txt?'<span>'+txt+'</span>':'')+'</button>';
$$('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const presets=[
 {title:'LALIGA FC Futures',league:'La Liga',sport:'Football',url:'https://vipbox.gd/la-liga/stream/laliga-fc-futures'},
 {title:'Ultimate Pool Taom Pro Cup',league:'Welsh Open',sport:'Snooker',url:'https://vipbox.gd/welsh-open/stream/ultimate-pool-taom-pro-cup'}
];
const make=g=>({g,state:g?'ready':'empty',mode:'auto',status:'',error:'',load:0,links:[],volume:75,on:false,retries:[],tried:[],recovering:false,switching:false,capped:false,timing:'',health:""});
let seats=Array.from({length:4},()=>make()), saved=[...presets], data={live:null,all:null}, tab='live';
let count=2, audio=-1, lastAudio=0, focus=-1, target=-1, guide=true, full=false, reveal=false, previousGuide=true, modal=false, pending=null;
const playing=p=>['loading','playing'].includes(p.state);
const current=()=>seats.slice(0,count);
const active=()=>current().some(playing);
const visible=()=>focus<0?current().map((_,i)=>i):[focus];
const gameUrl=g=>g.url.replace(/\/stream\/\d{1,3}\//,'/stream/');
const same=(a,b)=>a&&b&&gameUrl(a)===gameUrl(b);
const parse=raw=>{
  try {
    const u=new URL(raw.trim());
    if(u.protocol!=='https:'||!/^((www)\.)?vipbox\.gd$/.test(u.hostname)||u.port||u.username||u.password||u.href.length>1600||!/^\/(?:[\w.%~-]+\/)*stream\/(?:\d{1,3}\/)?[\w.%~-]+\/?$/.test(u.pathname))return;
    const path=u.pathname.replace(/\/$/,'');
    const words=s=>decodeURIComponent(s).replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
    const url='https://vipbox.gd'+path;
    return [...(data.live||[]),...(data.all||[]),...saved,...presets].find(g=>g.url===url) ||
      {url,title:words(path.split('/').pop()).slice(0,130),league:words(path.split('/stream/')[0].split('/').pop())||'VIP Box',sport:''};
  }catch{}
};
function sport(g){
  const x=[g.sport,g.league,g.title].join(' ');
  return /pool|snooker|billiard/i.test(x)?'pool':/basket|nba|wnba/i.test(x)?'basket':/hockey|nhl/i.test(x)?'hockey':/american football|nfl/i.test(x)?'sport':/football|soccer|liga|premier league|uefa/i.test(x)?'football':'sport';
}
let toastTimer;
function notice(s){
  $('#toast').textContent=s;$('#toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,2700);
}
function guideList(){
  const cache=[tab,scoreRevision,sportFilter,refreshing,data.live,data.all,saved,$('#query').value,teams.join('|'),[...stale].join('|'),
    ...current().map(p=>(p.g?.url||'')+playing(p))];
  if(guideList.last?.length===cache.length && cache.every((x,i)=>x===guideList.last[i]))return;
  guideList.last=cache;
  if(!active())paintHome();
  renderTeams();
  $$('#tabs button').forEach(b=>{
    const k=b.dataset.tab;
    b.classList.toggle('on',tab===k);
    b.innerHTML=({live:'Live',all:'Schedule',teams:'Teams',scores:'Scores',saved:'Saved'})[k];
  });
  const ok=data.live?.length||data.all?.length;
  $('#indicator').className=ok?'ok':'';
  $('#source').textContent=refreshing?(ok?'Refreshing…':'Connecting…'):stale.size?'Last listings':ok?'VIP Box':'Guide offline';
  $('#refresh svg').classList.toggle('loading',refreshing);
  $('#refresh').disabled=refreshing;
  const search=tab==='teams'?'':$('#query').value.trim(),q=search.toLowerCase();
  const isUrl=/^https?:/i.test(search);
  $('#browseTools').hidden=tab==='teams'||isUrl;
  const result=$('#results');
  if(tab==='scores'&&!isUrl){scoreRail(result,q);return;}
  const link=isUrl?parse(search):null;
  let list=isUrl?(link?[link]:[]):tab==='saved'?saved:tab==='teams'?favoriteGames():data[tab];
  let content='';
  if(tab==='teams'){
    content=teams.length?'<div class="eyebrow">Matching games</div>':'<div class="teamInfo">Add a team to see its live and upcoming games here.</div>';
    if(teams.length&&!list.length)content+='<div class="smallnote">'+(refreshing?'Checking the guide…':'No current matches for your teams.')+'</div>';
    if(stale.size)content+='<div class="smallnote">Some listings may be out of date.</div>';
  }else if(isUrl && !link){
    content='<div class="blank">'+icon('link')+'<strong>Use an event link</strong>Paste an HTTPS link to a VIP Box game with /stream/ in the address.</div>';
  } else if(!list){
    content='<div class="blank">'+icon('refresh')+'<strong>Getting the guide…</strong>Saved games are available now.</div>';
  } else if(!list.length && tab!=='saved'){
    content='<div class="smallnote">No listings came through. Refresh the guide or paste an event link.</div>';
    list=[];
  }
  if(!isUrl&&tab!=='teams'){
    const sports=[...new Set((list||[]).map(g=>g.sport||'Other'))].sort();
    if(sportFilter&&!sports.includes(sportFilter))sportFilter='';
    $('#sportPick').innerHTML=options([['','All sports'],...sports.map(x=>[x,x])],sportFilter);
    if(sportFilter)list=list?.filter(g=>(g.sport||'Other')===sportFilter);
    if(list?.length && q)list=list.filter(g=>[g.title,g.league,g.sport].join(' ').toLowerCase().includes(q));
    $('#countGames').textContent=(list?.length||0)+' '+(list?.length===1?'event':'events');
  }
  if(list && !list.length && !content)content='<div class="blank">'+icon(q?'search':'save')+'<strong>'+(q?'No matching games':'No saved games')+'</strong>'+(q?'Try a team or league name.':'Use the bookmark beside a game to save it here.')+'</div>';
  if(list?.length&&!isUrl)list=sortGuide(list);
  const quick=!active()&&!isUrl&&tab==='saved'&&list?.length>1;
  if(quick){
    const n=Math.min(count,list.length);
    content+='<button id="savedBatch" class="primary">'+icon('play')+(n===2&&list.length===2?'Play both':'Play first '+n)+'</button>';
  }
  const liveUrls=new Set((data.live||[]).map(gameUrl));
  let section='';
  for(const [i,g] of (list||[]).entries()){
    const group=groupName(g);
    if(!isUrl&&section!==group){
      section=group;
      content+='<div class="category">'+esc(group)+'</div>';
    }
    content+=guideRow(g,i,!isUrl&&!stale.has('live')&&liveUrls.has(gameUrl(g)));
  }
  if(stale.has(tab)&&!isUrl)content='<div class="smallnote">Refresh failed. Showing the previous listings.</div>'+content;
  if(tab==='teams')content+=suggested();
  result.innerHTML=content;
  result.onclick=e=>{
    if(quick&&e.target.closest('#savedBatch')&&!active()){
      current().forEach((_,i)=>{seats[i]=make(list[i]);});
      playReady();return;
    }
    const suggestion=e.target.closest('[data-follow]');
    if(suggestion)return followTeam(suggestion.dataset.follow);
    const row=e.target.closest('[data-row]');if(!row)return;
    const g=list[+row.dataset.row];
    if(e.target.closest('.pin')){
      if(bookmarkBackup!==null)return;
      const remove=saved.some(x=>same(x,g));
      if(!remove && saved.length>=150)return notice('Remove a saved game before adding another.');
      bookmarkBackup=saved;
      saved=remove?saved.filter(x=>!same(x,g)):[...saved,g];
      send('save',{data:JSON.stringify(saved)});guideList();
    } else choose(g);
  };
  $('#filter').onsubmit=e=>{e.preventDefault();if(list?.length)choose(list[0]);};
}
function choose(g){
  const idx=current().findIndex(p=>same(p.g,g));
  if(idx>=0){
    if(focus>=0)focus=idx;
    if(g.url!==seats[idx].g.url&&/\/stream\/\d+\//.test(g.url))install(idx,g);
    else if(playing(seats[idx]))sound(idx);
    else {start(idx);if(focus===idx&&audio!==idx)sound(idx,false);}
  } else {
    let i=target>=0?target:current().findIndex(p=>!p.g);
    if(i<0)i=current().findIndex(p=>!playing(p));
    if(i<0){pending=g;openDialog('replace');return;}
    install(i,g);
  }
  finishChoice();
}
function finishChoice(){
  target=-1;
  if(/^https?:/i.test($('#query').value.trim()))$('#query').value='';
  $('#query').blur();draw();
}
function install(i,g){
  if(focus>=0&&focus!==i)focus=-1;
  const old=seats[i];seats[i]=make(g);
  if(same(old.g,g)){seats[i].links=old.links;seats[i].attempts=old.attempts;}
  if(playing(old)||same(old.g,g)){seats[i].on=old.on;seats[i].volume=old.volume;}
  start(i);
}
function sound(i,user=true){
  if(user)muted=i<0;
  if(!user && muted && i>=0){lastAudio=i;return;}
  audio=i;
  if(i>=0){
    lastAudio=i;
    current().forEach((p,j)=>p.on=i===j);
    if(seats[i].volume===0 && user)seats[i].volume=75;
  }
  applyMix();
}
function start(i,keep=false,delay=0){
  const p=seats[i];
  if(!p.g || playing(p))return;
  if(!keep){
    p.retries=[];p.tried=[];p.recovering=false;p.switching=false;p.capped=false;
    if(audio<0 && !active()){
      if(muted){p.on=true;lastAudio=i;}
      else sound(i,false);
    }
  }
  p.state='loading';p.mode='auto';p.error='';p.status='';p.health='';
  p.startUntil=0;
  // A manual source change starts a new retry budget, but avoid cycling
  // back to the same failed URLs while alternatives are still available.
  const cutoff=Date.now()-300000;
  p.attempts=(p.attempts||[]).filter(a=>a.at>cutoff&&a.url!==p.g.url);
  p.attempts.push({url:p.g.url,at:Date.now()});
  p.timing='';p.pulse='';p.moved=0;p.verified=false;p.redirected=false;p.load=++nextLoad;
  applyMix();
  const load=p.load;
  const open=()=>{
    const seat=current().indexOf(p);
    if(seat>=0&&p.load===load&&p.state==='loading')send('open',{id:seat,url:p.g.url,load});
  };
  if(delay)setTimeout(open,delay);else open();
}
function drop(i){
  send('close',{id:i});
  seats[i]=make();if(focus===i)focus=-1;
  if(audio===i)pickRemaining();
}
function pickRemaining(){
  const keep=current().findIndex(p=>playing(p)&&p.on);
  if(keep>=0){lastAudio=keep;audio=muted?-1:keep;}
  else sound(current().findIndex(playing),false);
}
function swapPositions(i,j){
  if(i===j)return;
  [seats[i],seats[j]]=[seats[j],seats[i]];
  [slots[i],slots[j]]=[slots[j],slots[i]];
  const move=x=>x===i?j:x===j?i:x;
  audio=move(audio);lastAudio=move(lastAudio);focus=move(focus);target=move(target);
}
function layout(n){
  if(smartLead>=0)setSmart(false);
  if(n<count && current().filter(playing).length>n){
    pending=n;openDialog('reduce');return;
  }
  changeCount(n);
}
function changeCount(n){
  // Keep all running games that will fit, even if the first screen is empty.
  if(n<count){
    const priority=p=>playing(p)?2:p.g?1:0;
    for(let rank=2;rank>0;rank--){
      for(let j=n;j<count;j++){
        if(priority(seats[j])!==rank)continue;
        let dest=current().findIndex((p,i)=>i<n&&priority(p)===0);
        if(dest<0)dest=current().findIndex((p,i)=>i<n&&priority(p)<rank);
        if(dest>=0)swapPositions(dest,j);
      }
    }
    for(let i=n;i<count;i++)drop(i);
  }
  count=n;focus=-1;target=-1;draw();
}
function playReady(){
  current().forEach((p,i)=>{if(p.state==='ready')start(i);});
  guide=false;target=-1;focus=-1;draw();
}
function toggleMute(){
  const i=playing(seats[lastAudio])?lastAudio:current().findIndex(playing);
  if(i<0)return;
  if(!muted)sound(-1);
  else{
    muted=false;
    const included=current().findIndex(p=>p.on&&playing(p));
    if(included<0)sound(i);else audio=seats[i].on?i:included;
  }
  draw();
}
function toggleGuide(){
  if(full){theater(false);guide=true;}else guide=!guide;target=-1;refreshGuideIfDue();draw();
}
function theater(on){
  if(full===on)return;
  if(on){previousGuide=guide;guide=false;}else guide=previousGuide;
  full=on;reveal=false;send('full',{enabled:on});draw();
}
function activate(i){
  const p=seats[i];if(!p||i>=count)return;
  if(!p.g){
    if(full)theater(false);
    showGrid=true;guide=true;target=i;focus=-1;draw();$(tab==='teams'?'#teamName':'#query').focus();
  } else if(!playing(p)){
    if(focus>=0)focus=i;
    start(i);if(audio!==i)sound(i,false);draw();
  }
  else {if(focus>=0)focus=i;sound(i);draw();}
}
function showSources(id,links){
  const p=seats[id];
  if(!p || (!playing(p)&&p.state!=='error') || modal)return;
  links=p.links=sourcesFor(p,links);
  if(full)theater(false);
  modal=true;$('main').inert=true;$('header').inert=true;$('#shade').hidden=false;
  $('#dtitle').textContent='Stream sources';
  const detail=$('#details');
  detail.innerHTML='<p>'+esc(p.g.title)+'</p>'+links.map((x,i)=>'<button class="wide" data-src="'+i+'">'+icon('screen')+'<span>'+esc(x.label||'Source '+(i+1))+'</span></button>').join('')+
    (links.length?'':'<p>No numbered links found. Open the page to select a source.</p>')+
    '<button class="wide" data-src="page">'+icon('page')+'Open original page</button>';
  detail.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    closeDialog();
    if(seats[id]!==p)return;
    if(b.dataset.src==='page'){
      if(!playing(p)){p.g={...p.g,url:gameUrl(p.g)};start(id);}
      else {p.mode='page';send('mode',{id,mode:'page'});}
    }
    else {
      const s=links[Number(b.dataset.src)];
      if(!s||!parse(s.url))return;
      p.g={...p.g,url:s.url};p.state='ready';start(id);
    }
    draw();
  };
  $('#dismiss').focus();arrange();
}
function openDialog(kind){
  if(full)theater(false);
  modal=true;$('main').inert=true;$('header').inert=true;$('#shade').hidden=false;
  const details=$('#details');
  const title=s=>$('#dtitle').textContent=s;
  if(kind==='browserGrid'){
    title('Watch games from your browser');
    details.innerHTML='<p>Use this if the game plays in Chrome or Edge. Splitcast opens a local page with your game links. No video is recorded or uploaded.</p><p>1. Open each game in a separate tab and start playback there.</p><p>2. Return to the grid and choose Add tab. Pick only the game tab and enable tab audio.</p><p>3. Choose Crop and drag around the picture. Keep the game tab open.</p><p class="retryInfo">The selected tab is visible here until you stop sharing, including any ads or pages it opens in that tab. Never install a player from a stream prompt.</p><button class="wide" id="openBrowser">Open browser grid</button>';
    details.onclick=e=>{
      if(!e.target.closest('#openBrowser'))return;
      const games=current().map(p=>p.g?{url:p.g.url,title:p.g.title}:null);
      closeDialog();
      send('browserGrid',{data:JSON.stringify(games)});
    };
    $('#dismiss').focus();arrange();return;
  }else if(kind==='dashboards'){
    title('Dashboards');dashboardDialog();arrange();return;
  }else if(kind==='alerts'){
    title('Game alerts');alertsDialog(details);
  }else if(kind==='views'){
    title('Screen layout');
    details.innerHTML=layoutChoices();
  }else if(kind==='replace'){
    title('Choose a screen');
    details.innerHTML='<p>Where should '+esc(pending.title)+' play?</p>'+current().map((p,i)=>'<button class="wide" data-replace="'+i+'"><span class="num">'+(i+1)+'</span><span>'+esc(p.g.title)+'</span></button>').join('')+(count<4?'<button class="wide" data-replace="'+count+'">'+icon('plus')+'Add a screen</button>':'');
  } else if(kind==='swap'){
    title('Swap screens');
    details.innerHTML='<p id="pickSwap">Choose the first screen.</p>'+current().map((p,i)=>
      '<button class="wide" data-move="'+i+'"><span class="num">'+(i+1)+'</span><span>'+esc(p.g?.title||'Empty screen')+'</span></button>').join('');
  } else if(kind==='reduce'||kind==='reset'){
    title(kind==='reset'?'Clear the multiview?':'Close extra screens?');
    details.innerHTML='<p>'+(kind==='reset'?'This will stop all games. Saved games stay in your guide.':'Switching layouts will stop '+current().filter(playing).slice(pending).map(p=>'<b>'+esc(p.g.title)+'</b>').join(' and ')+'.')+'</p><button class="primary" data-confirm="'+kind+'">Continue</button>';
  } else {
    title('Watching in Splitcast');
    details.innerHTML='<p>Use Dashboards to save a layout or a lineup. Smart enlarges a close game near the end without changing audio. Sync lets you delay faster streams.</p><p>Never install software from a stream. Use the two arrows to change sources if a prompt appears.</p><p>Pick a game in the guide or paste a VIP Box event link. Click Play inside a stream if it doesn’t start automatically.</p><p>Drag a screen number or title to swap games. Use the arrow next to the layouts to choose a different arrangement. In theater, move to the top or bottom edge to show controls.</p>'+
      '<button class="wide" id="testFour">'+icon('4')+'Test 4 live games</button><p id="testHelp" class="retryInfo"></p>'+
      '<label class="auto"><input id="autoRetry" type="checkbox" '+(autoRetry?'checked':'')+'>Recover stalled streams automatically</label><p class="retryInfo">Retry after 16 seconds without progress. Limit of two attempts per game in five minutes.</p>'+
      '<label class="auto"><input id="autoSwitch" type="checkbox" '+(autoSwitch?'checked':'')+' '+(autoRetry?'':'disabled')+'>Try another source for the same event</label><p class="retryInfo">Switch if a source fails or freezes again. The two arrows let you choose manually.</p>'+
      '<label class="auto"><input id="efficient" type="checkbox" '+(efficient?'checked':'')+'>Efficiency mode</label><p class="retryInfo">Request less memory and check players less often. Status changes can take a few extra seconds.</p>'+
      [['Open scoreboard','S'],['Listen to one game','1 – 4'],['Enlarge or return to grid','Shift + 1 – 4'],['Mute all or restore sound','M'],['Show or hide the guide','G'],['Theater mode','F / F11'],['Leave theater or return to the grid','Esc']].map(([label,key])=>'<div class="shortcut">'+label+'<kbd>'+key+'</kbd></div>').join('');
  }
  if($('#testFour'))configureTest();
  if($('#autoRetry')){
    $('#autoRetry').onchange=e=>{autoRetry=e.target.checked;$('#autoSwitch').disabled=!autoRetry;persist();};
    $('#autoSwitch').onchange=e=>{autoSwitch=e.target.checked;persist();};
    $('#efficient').onchange=e=>setEfficiency(e.target.checked);
  }
  details.onclick=e=>{
    const b=e.target.closest('button');if(!b||b.id==='testFour')return;
    if(validShape(count,b.dataset.shape)){
      if(smartLead>=0)setSmart(false);patterns[count]=b.dataset.shape;if(!active())showGrid=true;
      closeDialog();focus=target=-1;draw();persist();return;
    }
    if(b.hasAttribute('data-move')){
      const i=+b.dataset.move;
      if(pending===null || pending===i){
        pending=pending===null?i:null;
        $('#pickSwap').textContent=pending===null?'Choose the first screen.':'Choose a screen to swap with screen '+(i+1)+'.';
        $$('[data-move]').forEach(x=>x.classList.toggle('chosen',+x.dataset.move===pending));
        return;
      }
      swapPositions(i,pending);closeDialog();draw();return;
    }
    const choice=pending;closeDialog();
    if(b.hasAttribute('data-replace')){
      const i=+b.dataset.replace;
      if(i===count)count++;
      focus=-1;install(i,choice);finishChoice();
    }else if(b.dataset.confirm==='reduce')changeCount(choice);
    else if(b.dataset.confirm==='reset'){current().forEach((_,i)=>drop(i));guide=true;target=-1;showGrid=false;draw();}
  };
  $('#dismiss').focus();arrange();
}
function closeDialog(){
  settingsOpen=false;$('#details').onchange=null;$('#details').onsubmit=null;$('#dialog').classList.remove('library');
  modal=false;pending=null;$('#shade').hidden=true;
  $('main').inert=false;$('header').inert=false;
  $('#details').replaceChildren();
  arrange();
}
function draw(){
  if(drag)endMove();
  updateStudio();
  document.body.classList.toggle('no-guide',!guide);
  document.body.classList.toggle('theater',full&&!reveal);
  $('#layouts').innerHTML=[2,3,4].map(n=>'<button data-count="'+n+'" class="'+(n===count&&focus<0?'on':'')+'" aria-pressed="'+(n===count&&focus<0)+'">'+shapeIcon(n,patterns[n])+'<span>'+n+'<span class="words"> games</span></span></button>').join('')+
    '<button id="variants" title="Choose screen layout" aria-label="Choose screen layout">'+icon('down')+'</button>';
  applyMix();updateMixer();remember();
  $('#full').innerHTML=icon(full?'exit':'full')+'<span>'+(full?'Exit theater':'Theater')+'</span>';
  $('#full').title='Toggle theater  (F)';
  $('#stageTitle').innerHTML=focus>=0?'<button class="wide" id="back">'+icon(count)+'Back to grid</button>':target>=0?'Choose a game for screen '+(target+1):'Multiview <span>'+current().filter(p=>p.g).length+' of '+count+' screens</span>';
  if($('#back'))$('#back').onclick=()=>{focus=-1;draw();};
  $('#reset').hidden=!current().some(p=>p.g);
  $('#swap').hidden=focus>=0 || $('#reset').hidden;
  $('#board').classList.toggle('single',focus>=0);
  $('#board').innerHTML=visible().map(i=>{
    const p=seats[i], g=p.g, a=playing(p), isPage=p.mode==='page', picking=p.mode==='pick';
    const title=g?esc(g.title):'Screen '+(i+1);
    let inside='';
    if(!g)inside='<button class="empty" data-act="add"><span>'+icon('plus')+'</span>Add a game</button>';
    else if(p.state==='ready')inside='<button class="poster" data-act="play" aria-label="Play '+title+'">'+cover(sport(g),i)+'<span class="playdisc">'+icon('play')+'</span><small>'+esc(g.league)+'</small><strong>'+title+'</strong></button>';
    else if(p.error)inside='<div class="message"><strong>'+esc(p.error)+'</strong><div class="retry">'+btn('reload','refresh','Try again','wide','Try again')+
      (p.links.length?btn('sources','swap','Choose another source','wide','Sources'):gameUrl(g)!==g.url?btn('original','page','Return to event','wide','Event'):btn('newGame','panel','Choose another game','wide','Guide'))+'</div></div>';
    else if(p.state==='loading')inside='<div class="message"><span class="loading">'+icon('refresh')+'</span>'+(p.recovering?(p.switching?'Changing source…':'Reconnecting…'):'Opening game…')+'</div>';
    else if(p.state==='playing'&&p.mode==='auto')inside='<div class="message waitingVideo"><strong>Checking for video…</strong><div class="retry">'+
      btn('startMedia','play','Start the selected player','wide kick','Play')+btn('sources','swap','Check available sources','wide','Sources')+btn('newGame','panel','Pick a different game','wide','Guide')+'</div></div>';
    let controls='';
    if(a)controls=btn('sound',isAudible(i)?'sound':'mute',isAudible(i)?'Mute this game':'Listen to this game','speaker')+
      btn('sources','swap','Choose a stream source')+
      btn('mode',isPage?'screen':'page',isPage?'Fit the player':'Show the page to change sources',isPage?'active':'',isPage?'Player':'Page')+
      btn('pick','pick',picking?'Cancel frame selection':'Pick a player manually',picking?'active':'')+
      btn('reload','refresh','Reload this game')+'<span class="line"></span>';
    if(g)controls+=btn('focus',focus===i?'exit':'focus',(focus===i?'Back to grid':'Enlarge this game')+'  (Shift + '+(i+1)+')')+btn('close','close','Remove game');
    return '<section class="tile'+(isAudible(i)?' sound':'')+(target===i?' target':'')+'" data-seat="'+i+'"><div class="picture">'+inside+'</div><div class="bar"><span class="num">'+(i+1)+'</span><div class="game"><span>'+title+'</span><small class="health" hidden></small></div>'+controls+'</div></section>';
  }).join('');
  visible().forEach(updateHealth);
  renderHint();
  paintHome();paintBars();guideList();arrange();
}
function renderHint(){
  const ready=current().filter(p=>p.state==='ready').length;
  $('#both').hidden=!ready;
  $('#both').innerHTML=icon('play')+(ready===2?'Play both':ready===1?'Play game':'Play all')+'<kbd>Enter</kbd>';
  const failed=current().filter(p=>p.state==='error'&&p.g).length;
  $('#retryAll').hidden=failed<2;
  $('#retryAll').textContent='Retry '+failed+' screens';
  const hint=$('#hint');
  hint.hidden=!!ready;
  if(!ready){
    if(current().some(p=>p.capped))hint.textContent='Automatic retries paused. Retry a screen or choose another source.';
    else if(current().some(p=>p.mode==='pick'))hint.textContent='Click the video frame, or press the crosshair again to cancel.';
    else if(current().some(p=>p.mode==='page'))hint.textContent='Choose a source, then click Player to fit the game.';
    else if(current().some(p=>p.status==='search'))hint.textContent='Choose a source on the page or use the crosshair to pick a player.';
    else if(active())hint.innerHTML=icon('sound')+'<kbd>1 – '+count+'</kbd> Switch audio &nbsp; <kbd>M</kbd> Mute <span class="extra">&nbsp; <kbd>F</kbd> Theater</span>';
    else if(current().some(p=>p.error))hint.textContent=failed>1?'Multiple games are offline.':'Choose another game or try again.';
    else hint.textContent='Select a game in the guide or paste a VIP Box event link.';
  }
}
function arrange(){
  const board=$('#board'),w=board.clientWidth,h=board.clientHeight;
  const clean=full&&!reveal;
  const gap=clean?2:h<245?4:Math.min(16,Math.round(w*.016));
  const ids=visible();
  const promote=smartLead>=0&&focus<0&&ids.includes(smartLead);
  if(promote)ids.unshift(...ids.splice(ids.indexOf(smartLead),1));
  function bar(width){return clean?0:width<156?23:width<410?39:matchMedia('(max-height:650px),(max-width:980px)').matches?40:48;}
  const rects=gridRects(w,h,gap,ids,bar,promote);
  const boxes=[null,null,null,null];
  for(const [j,x,y,width,height] of rects){
    const id=ids[j], tile=$('[data-seat="'+id+'"]');
    if(!tile)continue;
    tile.classList.toggle('featured',promote&&id===smartLead);tile.classList.toggle('nano',width<90);tile.classList.toggle('mini',width<156);tile.classList.toggle('hasGame',!!seats[id].g);
    Object.assign(tile.style,{left:x+'px',top:y+'px',width:Math.max(0,width)+'px',height:Math.max(0,height)+'px'});
    tile.classList.toggle('narrow',width<410);tile.classList.toggle('tiny',width<267&&playing(seats[id]));tile.classList.toggle('micro',width<205);
    const b=tile.querySelector('.picture').getBoundingClientRect();
    if(!modal && !drag?.moving && playing(seats[id]))boxes[id]=[b.left,b.top,b.right,b.bottom];
  }
  const shape={boxes,width:innerWidth,height:innerHeight};
  const signature=JSON.stringify([slots,shape]);
  if(signature!==lastBounds){lastBounds=signature;send('bounds',shape);}
}
$('#board').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const i=+b.closest('[data-seat]').dataset.seat,p=seats[i];
  switch(b.dataset.act){
    case 'add': case 'play':activate(i);return;
    case 'sound':
      if(isAudible(i))changeChannel(i,false);else{sound(i);draw();}
      return;
    case 'newGame':
      if(full)theater(false);
      guide=true;focus=-1;target=i;tab='live';sportFilter='';$('#query').value='';
      refreshGuideIfDue();draw();$('#query').focus();return;
    case 'original':p.g={...p.g,url:gameUrl(p.g)};start(i);break;
    case 'startMedia':{
      if(p.mode!=='auto'||p.verified||p.state!=='playing'||p.startUntil>Date.now())return;
      const load=p.load;
      p.startUntil=Date.now()+6500;
      send('startMedia',{id:i,load});updateHealth(i);
      setTimeout(()=>{
        const seat=current().indexOf(p);
        if(seat<0||p.load!==load||p.state!=='playing'||p.verified)return;
        updateHealth(seat);reviewProblem(p,load);
      },6600);
      return;
    }
    case 'sources':
      if(p.state==='error')showSources(i,p.links);
      else if(p.state==='loading')notice('Waiting for the event page.');
      else send('sources',{id:i});
      return;
    case 'mode':case 'pick':
      p.mode=b.dataset.act==='mode'?(p.mode==='page'?'auto':'page'):(p.mode==='pick'?'auto':'pick');
      send('mode',{id:i,mode:p.mode});break;
    case 'reload':p.state='ready';start(i);break;
    case 'focus':zoom(i);return;
    case 'close':drop(i);break;
  }
  draw();
};
$('#layouts').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='variants')openDialog('views');else{if(!active())showGrid=true;layout(+b.dataset.count);}};
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(b){sportFilter='';tab=b.dataset.tab;$('#results').scrollTop=0;guideList();}};
$('#query').oninput=guideList;
$('#clear').onclick=()=>{$('#query').value='';$('#query').focus();guideList();};
$('#addLink').onclick=()=>{if(tab==='teams'){tab='live';guideList();}$('#query').focus();$('#query').select();notice('Paste the game link, then press Enter.');};
$('#refresh').onclick=()=>{if(refreshing)return;refreshing=true;refreshScores(true);guideList();send('refresh');};
$('#both').onclick=playReady;
$('#retryAll').onclick=()=>{
  const failed=current().map((p,i)=>p.state==='error'&&p.g?i:-1).filter(i=>i>=0);
  if(!failed.length)return;
  failed.forEach(i=>start(i));draw();
};
$('#hide').onclick=$('#show').onclick=toggleGuide;
$('#mute').onclick=toggleMute;
$('#full').onclick=()=>theater(!full);
$('#help').onclick=()=>openDialog('help');
$('#browserGrid').onclick=()=>openDialog('browserGrid');
$('#swap').onclick=()=>{
  if(smartLead>=0)setSmart(false);
  target=-1;
  if(count===2){swapPositions(0,1);draw();}
  else openDialog('swap');
};
$('#reset').onclick=()=>openDialog('reset');
$('#dismiss').onclick=closeDialog;
$('#shade').onclick=e=>{if(e.target===$('#shade'))closeDialog();};
function key(k){
  if(drag){if(k==='escape')endMove();return;}
  if(k==='reveal'||k==='conceal'){
    if(full){reveal=k==='reveal';draw();}return;
  }
  if(k==='escape'){
    if(modal)closeDialog();
    else if(full)theater(false);
    else if(document.activeElement===$('#query')){$('#query').blur();$('#query').value='';guideList();}
    else{focus=-1;target=-1;draw();}
    return;
  }
  if(modal)return;
  if(/^zoom[1-4]$/.test(k))return zoom(Number(k.at(-1))-1);
  if(k==='s'){showScores();return;}
  if(k==='f')theater(!full);
  if(k==='m')toggleMute();
  if(k==='g')toggleGuide();
  if(k==='?')openDialog('help');
  if(/^[1-4]$/.test(k))activate(+k-1);
  if(k==='enter'&&!$('#both').hidden)playReady();
}
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('select,input:not([type="range"])')||(e.key==='Enter'&&e.target.closest?.('button')))return;
  if(e.shiftKey&&/^Digit[1-4]$/.test(e.code)){e.preventDefault();key('zoom'+e.code.at(-1));}
  else key(e.key.toLowerCase());
});
window.onresize=arrange;
chrome.webview.addEventListener('message',e=>{
  const m=e.data;
  if(m.id>=0)m.id=slots.indexOf(m.id);
  const p=seats[m.id];
  if(m.type==='init'){
    readSettings(m.preferences);readDashboards(m.dashboards);
    try{if(m.saved)saved=JSON.parse(m.saved).filter(g=>g && typeof g.url==='string' && parse(g.url) && typeof g.title==='string');}catch{}
    refreshScores();draw();
  } else if(m.type==='scores')receiveScores(m);
  else if(m.type==='dashboards')dashboardSaved(m.ok);
  else if(m.type==='inbox'){if(!modal)openDialog('alerts');}
  else if(m.type==='preferences'){
    if(!m.ok){lastPreferences='';notice('Your preferences could not be saved.');}
  } else if(m.type==='bookmarks'){
    if(!m.ok && bookmarkBackup!==null){
      saved=bookmarkBackup;
      notice('Could not save that bookmark. Your previous list is unchanged.');
      guideList();
    }
    bookmarkBackup=null;
  } else if(m.type==='guide'){
    const rows=(Array.isArray(m.items)?m.items:[]).filter(g=>g&&parse(g.url));
    if(!rows.length && data[m.tab]?.length)stale.add(m.tab);
    else{data[m.tab]=rows;stale.delete(m.tab);}
    guideList();
  } else if(m.type==='refreshed'){
    refreshing=false;guideFinished=Date.now();
    refreshScores();checkGuideStarts();paintScores();
  } else if(m.type==='notice')notice(m.text);
  else if(m.type==='key')key(m.key);
  else if(!p||!playing(p)||p.load!==m.load)return;
  else if(m.type==='loaded'){
    setTimeout(()=>reviewRecovery(p,m.load),22000);
    p.state='playing';p.recovering=false;p.mode='auto';draw();
  }
  else if(m.type==='catalog'){
    p.links=sourcesFor(p,m.links);
    if(needsReview(p.status))reviewProblem(p,m.load);
  }
  else if(m.type==='sources')showSources(m.id,m.links);
  else if(m.type==='error'){
    if(recover(m.id,m.redirected?'redirect':'error'))return;
    p.state='error';p.redirected=m.redirected===true;p.error=m.reason;p.mode='auto';p.status='';
    if(audio===m.id)pickRemaining();
    if(full&&!active())theater(false);
    if(focus===m.id)focus=-1;
    if(!active())guide=true;
    draw();
  }else if(m.type==='status')onHealth(m.id,m);
});
/*ROOM*/
/*VIEWS*/
/*SCORES*/
/*STUDIO*/
draw();send('init');
