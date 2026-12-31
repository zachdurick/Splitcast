// All feeds are fixed on the host. Only the two matched opponents can create a Watch action.
const leagues={
  nba:'NBA',nfl:'NFL',nhl:'NHL',mlb:'MLB',wnba:'WNBA',epl:'Premier League',laliga:'La Liga',ucl:'Champions League',
  ncaam:'College basketball · M',ncaaw:'College basketball · W',cfb:'College football',mls:'MLS',seriea:'Serie A',
  bundesliga:'Bundesliga',ligue1:'Ligue 1',portugal:'Primeira Liga'
};
const feed=new Map(),queue=new Set(),byStream=new Map(),streams=new Map();
let scoreRows=[],sportFilter='',scoreFilter='',boardMode='all',scoreRevision=0,scorePaint,showGrid=false;
let pref={hide:false,start:true,close:true,final:false,desktop:false},watches={},inbox=[],delivered={};
let liveBaseline=null,settingsOpen=false,guideFinished=0;
const waitingListings=new Map();
const interrupted=m=>/CANCEL|POSTPON|ABANDON|SUSPEND|DELAY/.test(m.code||'');
const hasStarted=m=>m.state==='in'&&!interrupted(m);
const liveScore=m=>hasStarted(m)&&!isStale(m);
const soccerKeys=['epl','laliga','ucl','mls','seriea','bundesliga','ligue1','portugal'];
const getLeague=g=>{
  const l=normalizeTeam(g.league||g.url?.split('/stream/')[0].split('/').at(-1));
  if(!l)return '';
  if(/\b(nba|wnba|mlb|nfl|nhl|mls)\b/.test(l)&&!/g league|summer league|network|news|tv/.test(l))return l.match(/\b(nba|wnba|mlb|nfl|nhl|mls)\b/)[1];
  if(/ncaa|college|ncaab|ncaaf|^cfb$/.test(l))return /ncaaf|cfb|football/.test(l+' '+normalizeTeam(g.sport))?'cfb':/basket|ncaab/.test(l+' '+normalizeTeam(g.sport))?(/women|ncaaw/.test(l)?'ncaaw':'ncaam'):'';
  if(/^(england |english |eng |barclays )?(premier league|epl)$/.test(l))return 'epl';
  if(/^(spain |spanish )?(la liga|laliga|primera division)( ea sports)?$/.test(l))return 'laliga';
  if(/^(uefa )?(champions league|ucl)$/.test(l))return 'ucl';
  if(/^(italy |italian )?serie a$/.test(l))return 'seriea';
  if(/^(german |germany |1 )?bundesliga$/.test(l))return 'bundesliga';
  if(/^(france |french )?ligue 1$/.test(l))return 'ligue1';
  if(/^(portugal |portuguese )?(primera|primeira) liga$/.test(l))return 'portugal';
  if(l==='major league soccer')return 'mls';
  return '';
};
const fullDate=d=>new Date(d).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});
const clockTime=d=>new Date(d).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
const localTime=d=>(new Date(d).toDateString()===new Date().toDateString()?'':new Date(d).toLocaleDateString(undefined,{weekday:'short'})+' ')+clockTime(d);
function normalized(s){
  return normalizeTeam(s).replace(/\b(fc|cf|afc|sc)\b/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^la /,'los angeles ').replace(/^ny /,'new york ').replace(/\butd\b/g,'united').replace(/^man (city|united)$/,'manchester $1');
}
function aliases(t){
  return [...new Set([t.name,t.shortName,t.nick,t.city,t.abbr].filter(Boolean).map(normalized).filter(x=>x.length>=2))];
}
function opponentNames(g){
  const parts=g.title.split(/\s+(?:vs?\.?|versus|@|at|–|—|-)\s+/i);
  if(parts.length!==2)return null;
  return parts.map(s=>normalized(s.replace(/\s*\((?:game \d+|hd|live)\)\s*$/i,'')));
}
function identify(g,pool,listedLive=false){
  const sides=opponentNames(g),key=getLeague(g);
  if(!key||!sides||!sides[0]||sides[0]===sides[1])return null;
  const matches=(pool||feed.get(key)?.games||[]).filter(m=>{
    if(m.key!==key)return false;
    const home=aliases(m.home),away=aliases(m.away);
    return home.includes(sides[0])&&away.includes(sides[1])||home.includes(sides[1])&&away.includes(sides[0]);
  });
  // The same pair may occur twice in the feed. Only the live guide
  // can resolve a rematch without a trustworthy kickoff time.
  if(listedLive){
    const now=matches.filter(hasStarted);
    if(now.length===1)return now[0];
    if(now.length>1)return null;
    if(matches.some(m=>m.state==='post'))return null;
  }
  return matches.length===1?matches[0]:null;
}
function isFollowed(t){return teams.some(s=>aliases(t).includes(normalized(s)));}
function favoriteMatch(m){return isFollowed(m.home)||isFollowed(m.away);}
function isStale(m){const f=feed.get(m.key);return !f||f.failed||Date.now()-f.updated>(m.state==='in'?180000:950000);}
function rebuildIndex(){
  scoreRows=[...feed.values()].flatMap(f=>f.games).filter(m=>Math.abs(Date.now()-m.date)<(m.state==='pre'?40:26)*3600000||m.state==='in'&&Math.abs(Date.now()-m.date)<86400000);
  scoreRows.sort((a,b)=>({in:0,pre:1,post:2}[a.state]-{in:0,pre:1,post:2}[b.state])||a.date-b.date);
  byStream.clear();streams.clear();
  const pools=new Map();
  for(const m of scoreRows){
    if(!pools.has(m.key))pools.set(m.key,[]);
    pools.get(m.key).push(m);
  }
  function index(g,link,listedLive=false){
    const games=pools.get(getLeague(g));if(!games)return;
    const found=byStream.get(gameUrl(g))||identify(g,games,listedLive);if(!found)return;
    byStream.set(gameUrl(g),found);
    if(link&&found.state!=='post'&&!interrupted(found)&&!streams.has(found.uid))streams.set(found.uid,g);
  }
  for(const g of data.live||[])index(g,!stale.has('live'),!stale.has('live'));
  for(const g of data.all||[])index(g,!stale.has('all'));
  for(const g of [...saved,...current().map(p=>p.g).filter(Boolean)])if(!byStream.has(gameUrl(g)))index(g,false);
  scoreRevision++;
}
function lookup(g){return g&&(byStream.get(gameUrl(g))||identify(g,scoreRows));}
function restoreAlerts(cfg){
  for(const k of Object.keys(pref))if(typeof cfg.alerts?.[k]==='boolean')pref[k]=cfg.alerts[k];
  const valid=id=>/^[a-z0-9]+-\d{1,22}$/.test(id)&&Object.hasOwn(leagues,id.split('-')[0]);
  const recent=o=>Object.fromEntries(Object.entries(o||{}).filter(([id,date])=>valid(id.split(':')[0])&&Number.isFinite(date)&&Math.abs(date-Date.now())<172800000).slice(-120));
  watches=recent(cfg.watches);delivered=recent(cfg.delivered);
  inbox=Array.isArray(cfg.inbox)?cfg.inbox.filter(x=>x&&typeof x.message==='string'&&x.message.length<300&&Number.isFinite(x.at)).slice(0,30):[];
  send('desktop',{enabled:pref.desktop});bellState();
}
const listenFor=m=>!!watches[m.uid]||favoriteMatch(m);
function closeFinish(m){
  if(!hasStarted(m)||m.home.score==null||m.away.score==null)return false;
  const margin=Math.abs(m.home.score-m.away.score);
  if(soccerKeys.includes(m.key))return m.seconds>=4800&&margin<=1;
  if(m.key==='mlb')return m.period>=8&&margin<=2;
  const period=m.key==='nhl'?3:m.key==='ncaam'?2:4;
  return m.period>=period&&m.seconds!=null&&m.seconds>=0&&m.seconds<=300&&margin<=
    (m.key==='nhl'?1:['nfl','cfb'].includes(m.key)?8:6);
}
function bellState(){
  const unread=inbox.filter(x=>!x.seen).length;
  $('#bell').dataset.count=unread?String(Math.min(99,unread)):'';
  $('#bell').title=unread?unread+' new game alerts':'Game alerts and settings';
}
function notificationText(item){
  return !pref.hide&&typeof item.result==='string'&&item.result?item.message+' · '+item.result:item.message;
}
function emitAlert(id,kind,message,uid,result=''){
  if(delivered[id])return;
  delivered[id]=Date.now();delivered=Object.fromEntries(Object.entries(delivered).slice(-120));
  inbox.unshift({at:Date.now(),kind,uid,result,message:message.slice(0,270),seen:settingsOpen});inbox.length=Math.min(30,inbox.length);
  bellState();persist();
  const text=notificationText(inbox[0]);
  if(!settingsOpen)notice(text);
  if(pref.desktop)send('alert',{data:text});
  if(settingsOpen)paintHistory();
}
function notifyScores(previous,games){
  if(!previous)return; // Establish the baseline silently at launch.
  const before=new Map(previous.games.map(m=>[m.uid,m]));
  for(const m of games){
    if(!listenFor(m))continue;
    const was=before.get(m.uid),pair=m.away.name+' vs '+m.home.name;
    if(!was||interrupted(m))continue;
    const points=m.away.score!=null&&m.home.score!=null?m.away.score+' – '+m.home.score:'';
    if(pref.final&&m.state==='post'&&was.state==='in'){
      emitAlert(m.uid+':final','Final','Final · '+pair,m.uid,points);
    }else if(pref.close&&closeFinish(m)&&!closeFinish(was)){
      emitAlert(m.uid+':close','Close game','Close finish · '+pair,m.uid,points);
    }else if(pref.start&&hasStarted(m)&&was.state==='pre'){
      emitAlert(m.uid+':start','Game started',pair+' is live',m.uid);
    }
  }
}
function receiveScores({league:key,events}){
  if(!Object.hasOwn(leagues,key))return;
  queue.delete(key);
  const old=feed.get(key),now=Date.now();
  // Keep the most recent transition for a missing event briefly. A partial
  // provider response must not erase the pregame baseline or look current.
  const retained=new Map((old?.history||[]).filter(([,x])=>now-x.at<1800000));
  for(const m of old?.games||[])if(now-old.updated<1800000)retained.set(m.uid,{m,at:old.updated});
  const gap=events?.length===0&&old?.games.some(m=>hasStarted(m)||m.state==='pre'&&Math.abs(m.date-now)<1800000)&&now-old.updated<900000;
  if(Array.isArray(events)&&!gap){
    const games=events.map(m=>({...m,key,uid:key+'-'+m.id}));
    notifyScores(retained.size?{games:[...retained.values()].map(x=>x.m)}:null,games);
    games.forEach(m=>retained.delete(m.uid));
    feed.set(key,{games,updated:now,checked:now,failed:false,history:[...retained]});
  }else{
    feed.set(key,{games:old?.games||[],updated:old?.updated||0,checked:now,failed:true,history:[...retained]});
  }
  clearTimeout(scorePaint);scorePaint=setTimeout(paintScores,queue.size?180:0);
}
function requestFeed(k,force=false){
  if(queue.has(k)||!Object.hasOwn(leagues,k))return;
  const f=feed.get(k),now=Date.now();
  const busy=f?.games.some(m=>m.state==='in'||m.state==='pre'&&Math.abs(now-m.date)<900000);
  const interval=force?12000:busy?(efficient?90000:45000):f?.failed?120000:600000;
  if(f&&now-f.checked<interval)return;
  queue.add(k);send('scores',{data:k});
}
function refreshScores(force=false){
  if(!preferencesReady)return;
  const keys=new Set([scoreFilter,...Object.keys(leagues)]);
  for(const k of keys)requestFeed(k,force);
}
function paintScores(){
  rebuildIndex();settleListings();guideList();paintBars();refreshSmart();
}
function checkGuideStarts(){
  if(stale.has('live')||!data.live)return;
  if(liveBaseline&&pref.start){
    for(const g of data.live){
      const url=gameUrl(g);
      if(!liveBaseline.has(url)&&teamMatch(g))waitingListings.set(url,g);
    }
  }
  liveBaseline=new Set(data.live.map(gameUrl));
}
function settleListings(){
  for(const [url,g] of waitingListings){
    if(queue.has(getLeague(g)))continue;
    waitingListings.delete(url);
    if(!pref.start||!liveBaseline?.has(url)||stale.has('live')||!teamMatch(g)||byStream.has(url))continue;
    emitAlert('listing:'+url,'Game listed',g.title+' is now in Live','');
  }
}
function refreshGuideIfDue(){
  if(!refreshing&&!modal&&!drag&&guideFinished&&Date.now()-guideFinished>=240000&&(teams.length||guide||!active())){
    refreshing=true;guideList();send('refresh');
  }
}
setInterval(()=>{refreshScores();refreshGuideIfDue();},15000);

function logo(t){
  const short=(t.abbr||t.shortName||t.name).slice(0,3).toUpperCase();
  const valid=/^https:\/\/a\.espncdn\.com\/i\/teamlogos\/[a-zA-Z0-9_/-]{1,140}\.png$/.test(t.logo);
  return '<span class="emblem" aria-hidden="true"><i>'+esc(short)+'</i>'+(valid?'<img loading="lazy" referrerpolicy="no-referrer" alt="" src="'+esc(t.logo)+'">':'')+'</span>';
}
document.addEventListener('error',e=>{
  const img=e.target;if(!img.matches?.('.emblem img'))return;
  if(img.src.includes('/500/scoreboard/'))img.src=img.src.replace('/500/scoreboard/','/500/');
  else img.remove();
},true);
document.addEventListener('load',e=>{if(e.target.matches?.('.emblem img'))e.target.parentNode?.classList.add('loaded');},true);
function statusText(m){
  if(isStale(m))return 'Last update '+clockTime(feed.get(m.key)?.updated);
  if(interrupted(m))return m.detail||'Unavailable';
  if(m.state==='pre')return localTime(m.date);
  if(m.state==='post')return m.detail||'Final';
  return m.detail||m.clock||'Live';
}
const badge=(m)=>'<span class="matchClock '+(isStale(m)||interrupted(m)?'old':m.state)+'">'+(liveScore(m)?'<i></i>':'')+esc(statusText(m))+'</span>';
function teamLine(t,m,star=false){
  const show=m.state!=='pre'&&!pref.hide&&Number.isFinite(t.score);
  const won=show&&m.state==='post'&&t.score===Math.max(m.home.score,m.away.score)&&m.home.score!==m.away.score;
  const fav=isFollowed(t);
  return '<span class="side">'+logo(t)+'<span class="sideName" title="'+esc(t.name)+'">'+esc(t.name)+'</span>'+
    (star?'<button class="markTeam'+(fav?' followed':'')+'" data-team="'+esc(t.name)+'" aria-pressed="'+fav+'" title="'+(fav?'Unfollow ':'Follow ')+esc(t.name)+'">'+icon('star')+'</button>':'')+
    '<b class="points'+(won?' win':'')+'">'+(show?t.score:'')+'</b></span>';
}
function watchBtn(m){
  const game=streams.get(m.uid),set=!!watches[m.uid];
  const selected=game&&current().findIndex(p=>playing(p)&&same(p.g,game));
  const follow=m.state!=='post'?'<button class="notifyGame'+(set?' set':'')+'" data-notify="'+m.uid+'" aria-pressed="'+set+'" title="'+(set?'Stop game alerts':'Alert me for this game')+'">'+icon('bell')+'</button>':'';
  return '<div class="matchActions">'+(game?'<button class="tuneNow" data-watch="'+m.uid+'">'+icon(selected>=0?'sound':'play')+(selected>=0?'Screen '+(selected+1):m.state==='pre'?'Open event':'Watch')+'</button>':'<span>Scores only</span>')+follow+'</div>';
}
function scoreCard(m){
  return '<article class="scoreCard" data-game="'+m.uid+'"><div class="matchHeading"><span>'+esc(leagues[m.key])+'</span>'+badge(m)+'</div>'+
      teamLine(m.away,m,true)+teamLine(m.home,m,true)+watchBtn(m)+'</article>';
}
function filterMatches(){
  let list=scoreRows.filter(m=>(!scoreFilter||m.key===scoreFilter)&&
    (boardMode==='all'||boardMode==='live'&&liveScore(m)||boardMode==='following'&&listenFor(m)));
  return list.sort((a,b)=>Number(listenFor(b))-Number(listenFor(a)));
}
function boardMessage(filter=scoreFilter,scope=boardMode){
  if(filter?queue.has(filter):queue.size)return '<div class="boardBlank">'+icon('refresh')+' Checking scores…</div>';
  const unavailable=filter?feed.get(filter)?.failed:![...feed.values()].some(x=>x.updated&&!x.failed);
  const text=unavailable?'Scores are unavailable. Try refreshing in a moment.':scope==='following'?'Follow a team with the star or turn on a game alert.':scope==='live'?'No live scores in this view.':'No recent or upcoming games in this view.';
  return '<div class="boardBlank">'+icon('scores')+'<span>'+text+'</span></div>';
}
function options(entries,value){return entries.map(([k,v])=>'<option value="'+esc(k)+'"'+(value===k?' selected':'')+'>'+esc(v)+'</option>').join('');}
function paintHome(){
  const show=!active()&&!showGrid&&!current().some(p=>p.error||p.g)&&focus===-1;
  document.body.classList.toggle('scoreHome',show);
  $('#scoresHome').hidden=!show;
  $('#gridView').hidden=!show&&!(!active()&&!current().some(p=>p.g));
  $('#gridView').innerHTML=icon(show?'4':'scores')+(show?'Multiview':'Scores');
  if(!show)return;
  $('#stageTitle').textContent='Scoreboard';
  const visibleFeeds=scoreFilter?[feed.get(scoreFilter)].filter(Boolean):[...feed.values()];
  const staleCount=visibleFeeds.filter(x=>x.failed).length;
  const live=scoreRows.filter(m=>(!scoreFilter||m.key===scoreFilter)&&liveScore(m)).length;
  const updated=Math.max(0,...visibleFeeds.filter(x=>!x.failed).map(x=>x.updated));
  $('#boardDate').textContent=fullDate(Date.now());
  $('#boardSync').textContent=(scoreFilter?queue.has(scoreFilter):queue.size)?'Updating…':!updated?'Scores offline':(staleCount?'Partial coverage · ':'')+'Updated '+clockTime(updated);
  $('#boardSync').title='Scores from ESPN · Start times shown in your local time';
  if(!$('#leaguePick').options.length)$('#leaguePick').innerHTML=options([['','All leagues'],...Object.entries(leagues)],scoreFilter);
  $('#leaguePick').value=scoreFilter;
  $('#scoreModes').innerHTML=[['all','All games'],['live','Live'+(live?' '+live:'')],['following','Following']].map(([k,n])=>'<button data-scope="'+k+'" class="'+(boardMode===k?'on':'')+'">'+n+'</button>').join('');
  $('#spoilers').innerHTML=icon(pref.hide?'hiddenScore':'eye')+'<span>'+(pref.hide?'Show scores':'Hide scores')+'</span>';
  $('#spoilers').title=pref.hide?'Show scores':'Hide scores';
  const list=filterMatches();
  let cards=list.map(scoreCard).join('');
  if(!list.length){
    cards=boardMessage();
    const events=(data.live||[]).slice(0,6);
    if(!scoreFilter&&boardMode==='all'&&events.length&&!stale.has('live')){
      cards+='<h3>Live in the guide</h3>'+events.map((g,i)=>'<button class="browseLive" data-browse="'+i+'"><span class="ball '+sport(g)+'">'+icon(sport(g))+'</span><span><small>'+esc(g.league)+'</small><strong>'+esc(g.title)+'</strong></span>'+icon('play')+'</button>').join('');
    }
  }
  const root=$('#scoreCards');
  if(root._markup!==cards){
    const currentFocus=root.contains(document.activeElement)?document.activeElement:null;
    const uid=currentFocus?.closest('[data-game]')?.dataset.game;
    const buttons=uid?[...currentFocus.closest('[data-game]').querySelectorAll('button')]:[];
    const idx=buttons.indexOf(currentFocus);
    root.innerHTML=cards;root._markup=cards;
    if(uid&&idx>=0)root.querySelector('[data-game="'+uid+'"]')?.querySelectorAll('button')[idx]?.focus({preventScroll:true});
  }
}
function paintBars(){
  for(const tile of $$('#board .tile')){
    const p=seats[+tile.dataset.seat],label=tile.querySelector('.game>span');
    if(!label||!playing(p))continue;
    const m=lookup(p.g);
    if(!m||pref.hide||m.state==='pre'||isStale(m)||m.away.score==null||m.home.score==null){
      label.textContent=p.g.title;label.classList.remove('miniScore');continue;
    }
    label.classList.add('miniScore');
    label.innerHTML=esc(m.away.abbr||m.away.shortName)+' <b>'+m.away.score+'</b> · '+esc(m.home.abbr||m.home.shortName)+' <b>'+m.home.score+'</b> <i>'+esc(statusText(m))+'</i>';
  }
}
function eventAction(e){
  const b=e.target.closest('button');if(!b)return false;
  if(b.dataset.browse!==undefined){const g=data.live[+b.dataset.browse];if(g)choose(g);return true;}
  if(b.dataset.team){
    const team=b.dataset.team,side=scoreRows.flatMap(m=>[m.home,m.away]).find(s=>s.name===team);
    if(side&&isFollowed(side)){teams=teams.filter(s=>!aliases(side).includes(normalized(s)));persist();guideList();}
    else{followTeam(team);if(teams.includes(team))notice('Following '+team);}
    return true;
  }
  if(b.dataset.watch){
    const g=streams.get(b.dataset.watch);if(g)choose(g);return true;
  }
  if(b.dataset.notify){
    const id=b.dataset.notify;
    if(watches[id]){delete watches[id];notice('Game alert removed');}
    else{
      const game=scoreRows.find(x=>x.uid===id);if(!game)return true;
      watches[id]=game.date;
      notice('Game alerts on · Manage with the bell');
    }
    persist();scoreRevision++;guideList();return true;
  }
  return false;
}
function paintHistory(){
  if(!$('#history'))return;
  $('#history').innerHTML=inbox.length?inbox.map(n=>'<div class="historyItem"><small>'+esc(n.kind||'Alert')+' · '+esc(localTime(n.at))+'</small><div>'+esc(notificationText(n))+'</div></div>').join(''):'<p class="historyEmpty">Your alerts will appear here.</p>';
}
function alertsDialog(details){
  settingsOpen=true;$('#toast').hidden=true;
  for(const x of inbox)x.seen=true;
  bellState();persist();
  details.innerHTML='<p>Star a team or tap the bell on a game. Alerts run while Splitcast is open.</p>'+
    [['start','Game starts'],['close','Close finishes'],['final','Final results'],['desktop','Windows notifications'],['hide','Hide scores everywhere']].map(([id,title])=>'<label class="alertOpt">'+title+'<input type="checkbox" data-pref="'+id+'" '+(pref[id]?'checked':'')+'></label>').join('')+
    '<p class="sourceNote">Scores and team logos from ESPN where available. Updates can lag behind play. Windows can silence desktop alerts.</p>'+
    '<div class="alertTitle"><strong>Recent alerts</strong><button id="clearHistory">Clear</button></div><div id="history"></div>';
  details.onchange=e=>{
    const k=e.target.dataset.pref;if(!Object.hasOwn(pref,k))return;
    pref[k]=e.target.checked;persist();
    if(k==='desktop')send('desktop',{enabled:pref.desktop});
    if(k==='hide'){paintScores();paintHistory();}
  };
  $('#clearHistory').onclick=e=>{e.stopPropagation();inbox=[];paintHistory();persist();bellState();};
  paintHistory();
}
$('#bell').onclick=()=>openDialog('alerts');
$('#gridView').onclick=()=>{showGrid=!showGrid;target=-1;draw();};
$('#scoreCards').onclick=eventAction;
$('#scoreModes').onclick=e=>{const b=e.target.closest('[data-scope]');if(b){boardMode=b.dataset.scope;paintHome();$('#scoreCards').scrollTop=0;}};
$('#leaguePick').onchange=e=>{scoreFilter=e.target.value;requestFeed(scoreFilter);scoreRevision++;guideList();$('#scoreCards').scrollTop=0;};
$('#spoilers').onclick=()=>{$('#toast').hidden=true;pref.hide=!pref.hide;persist();paintScores();};
$('#updateScores').onclick=()=>{refreshScores(true);paintHome();if(!queue.size)notice('Just checked for scores. Try again shortly.');};
$('#sportPick').onchange=e=>{sportFilter=e.target.value;guideList();$('#results').scrollTop=0;};

function showScores(){
  if(full)theater(false);
  if(active()||current().some(p=>p.g)){
    tab='scores';sportFilter='';guide=true;$('#query').value='';$('#results').scrollTop=0;
  }else showGrid=false;
  refreshGuideIfDue();draw();
}
function scoreRail(result,q){
  const filters=[['','All leagues'],...Object.entries(leagues)];
  $('#sportPick').innerHTML=options(filters,sportFilter);
  if(sportFilter)requestFeed(sportFilter);
  const games=scoreRows.filter(m=>(!sportFilter||sportFilter===m.key)&&(!q||[m.home.name,m.away.name,m.home.abbr,m.away.abbr,leagues[m.key]].join(' ').toLowerCase().includes(q)))
    .sort((a,b)=>Number(listenFor(b))-Number(listenFor(a)));
  $('#countGames').textContent=games.length+' '+(games.length===1?'game':'games');
  result.innerHTML='<div class="scoreSource">ESPN · Local times <button id="railHide">'+(pref.hide?'Show scores':'Hide scores')+'</button></div>'+
    (games.length?games.map(scoreCard).join(''):q?'<div class="smallnote">No matching games.</div>':boardMessage(sportFilter,'all'));
  result.onclick=e=>{
    if(e.target.closest('#railHide')){$('#toast').hidden=true;pref.hide=!pref.hide;persist();paintScores();return;}
    eventAction(e);
  };
  $('#filter').onsubmit=e=>{e.preventDefault();if(games.length===1&&streams.has(games[0].uid))choose(streams.get(games[0].uid));};
}
function groupName(g){
  if(teamMatch(g))return 'Following';
  return g.sport||g.league||'Other events';
}
function sortGuide(list){
  const groups=new Map();
  for(const g of list){
    const key=groupName(g);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(g);
  }
  return [...groups.entries()].sort(([a],[b])=>Number(b==='Following')-Number(a==='Following')).flatMap(x=>x[1]);
}
function guideRow(g,i,live){
  const selected=current().findIndex(p=>same(p.g,g)),pinned=saved.some(x=>same(x,g));
  const s=sport(g),m=byStream.get(gameUrl(g)),watching=selected>=0&&playing(seats[selected]);
  const action=selected>=0?(watching?'Switch audio':'Play game'):'Add to multiview';
  const label=g.league||g.sport||'VIP Box';
  const when=m?badge(m):live?'<span class="matchClock in"><i></i>Live</span>':g.time?'<span class="matchClock">'+esc(g.time)+'</span>':'';
  const favorite=teamMatch(g)||m&&favoriteMatch(m);
  const top='<span class="guideMeta">'+when+(favorite?icon('star'):'')+'<span>'+esc(label)+'</span></span>';
  const game=m?'<span class="matchPair">'+teamLine(m.away,m)+teamLine(m.home,m)+'</span>':'<span class="basicGame"><span class="ball '+s+'">'+icon(s)+'</span><strong>'+esc(g.title)+'</strong></span>';
  return '<div class="row fixture'+(watching?' watching':'')+'" data-row="'+i+'">'+
    '<button class="row-main" title="'+action+' · '+esc(g.title)+'">'+top+game+'</button><div class="event-actions">'+
    btn('pin','save',pinned?'Remove bookmark':'Save this game','pin'+(pinned?' selected':''))+
    btn('add',selected>=0?'':'plus',action,'add'+(selected>=0?' selected':''),selected>=0?String(selected+1):'')+'</div></div>';
}
