// Smart multiview is a temporary geometry change. It never swaps native
// slots or audio, changes the saved layout, or takes over a manual zoom.
let smartOn=false, smartLead=-1, syncOpen=false;
function chooseLead(){
  if(!smartOn||pref.hide||focus>=0||current().filter(playing).length<2)return -1;
  const close=i=>{
    const p=seats[i];
    if(!p||p.mode!=='auto'||p.state!=='playing'||p.health!=='watching'||p.status!=='player')return false;
    const m=lookup(p.g);
    return !!(m&&liveScore(m)&&closeFinish(m));
  };
  if(smartLead>=0&&close(smartLead))return smartLead;
  return current().findIndex((_,i)=>close(i));
}
function paintSmart(){
  const b=$('#smart');
  b.setAttribute('aria-pressed',String(smartOn));
  b.lastElementChild.textContent=smartLead>=0?'Smart · '+(smartLead+1):'Smart';
  b.title=smartOn?(pref.hide?'Smart is paused while scores are hidden':smartLead>=0?'Enlarging screen '+(smartLead+1)+' · Click to stop':'Waiting for a close finish · Click to stop'):'Automatically enlarge a close game in its final minutes';
  b.setAttribute('aria-label',b.title);
}
function refreshSmart(){
  if(modal||drag)return;
  const next=chooseLead();
  if(next!==smartLead){smartLead=next;arrange();}
  paintSmart();
}
function setSmart(on){
  smartOn=on;smartLead=chooseLead();paintSmart();persist();arrange();
}
$('#smart').onclick=()=>{
  setSmart(!smartOn);
  notice(!smartOn?'Smart off · Original layout restored':pref.hide?'Smart paused while scores are hidden':'Smart on · Close finishes get the larger screen');
};
function updateStudio(){
  if(trial)refreshTrialControls(trial);
  $('#smart').hidden=$('#sync').hidden=!active();
  smartLead=chooseLead();paintSmart();updateSync();
}
setInterval(()=>{if(smartOn)refreshSmart();},5000);

function toggleSync(){
  if(full)theater(false);
  syncOpen=!syncOpen;mixerOpen=false;updateMixer();updateSync();arrange();
}
$('#sync').onclick=$('#syncClose').onclick=toggleSync;
function updateSync(){
  if(!active())syncOpen=false;
  $('#syncPanel').hidden=!syncOpen;
  $('#sync').setAttribute('aria-pressed',String(syncOpen));
  if(!syncOpen)return;
  const strip=$('#clocks');
  strip.style.setProperty('--channels',count);
  const stamp=JSON.stringify(current().map((p,i)=>[slots[i],p.load,p.state,p.g?.title]));
  if(strip.dataset.stamp!==stamp){
    strip.dataset.stamp=stamp;
    strip.innerHTML=current().map((p,i)=>'<div class="strip" data-clock="'+i+'"><div class="stripHead"><span class="num">'+(i+1)+'</span><strong title="'+esc(p.g?.title)+'">'+esc(p.g?.title||'Empty screen')+'</strong><output aria-live="polite"></output></div><div class="steps"></div></div>').join('');
  }
  current().forEach((p,i)=>{
    const row=strip.children[i], out=row.querySelector('output'),steps=row.lastElementChild;
    const [kind,value]=(p.mode==='auto'&&p.state==='playing'?p.timing:'').split(':');
    const seek=(kind==='seek'||kind==='limit')&&/^\d{1,4}$/.test(value);
    const seconds=seek?Number(value)/10:0;
    out.textContent=seek?(kind==='limit'?'Limit · ':'')+seconds+'s':kind==='held'?'Holding':kind==='live'?'Live only':!p.g?'Empty':p.mode!=='auto'?'Page':p.state==='error'?'Offline':'Waiting';
    const button=(op,label,hint,off=false)=>'<button data-step="'+op+'" title="'+hint+'" aria-label="Screen '+(i+1)+' · '+hint+'"'+(off?' disabled':'')+'>'+label+'</button>';
    const buttons=seek?button('-5','−5','Reduce delay by 5 seconds',!seconds)+button('-1','−1','Reduce delay by 1 second',!seconds)+
      button('reset',icon('restore'),'Reset added delay',!seconds)+button('1','+1','Delay by 1 second',seconds>=120)+button('5','+5','Delay by 5 seconds',seconds>=120):
      kind==='live'?button('hold','Hold 3s','Pause for 3 seconds and resume',p.health!=='watching'):kind==='held'?button('resume','Resume','Resume now'):'<span>—</span>';
    if(steps.dataset.buttons!==buttons){steps.innerHTML=buttons;steps.dataset.buttons=buttons;}
  });
}
$('#clocks').onclick=e=>{
  const b=e.target.closest('[data-step]');if(!b)return;
  const id=+b.closest('[data-clock]').dataset.clock,p=seats[id];
  if(p.state==='playing'&&p.mode==='auto')send('delay',{id,load:p.load,data:b.dataset.step});
};

let dashboards=[],dashboardPending=null;
const cleanName=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,36):'';
function readDashboards(raw){
  dashboards=[];
  try{
    const list=JSON.parse(raw||'[]');if(!Array.isArray(list))return;
    for(const item of list.slice(0,12)){
      const n=item?.count,name=cleanName(item?.name);
      if(!name||![2,3,4].includes(n)||!validShape(n,item.shape)||dashboards.some(d=>d.name.toLowerCase()===name.toLowerCase()))continue;
      const taken=new Set();
      const games=Array.from({length:n},(_,i)=>{
        const entry=item.games?.[i],g=knownGame(entry?.g);
        if(!g||taken.has(gameUrl(g)))return null;
        taken.add(gameUrl(g));return {g,on:entry.on===true,volume:Number.isInteger(entry.volume)?Math.max(0,Math.min(100,entry.volume)):75};
      });
      dashboards.push({name,count:n,shape:item.shape,games,muted:item.muted===true,smart:item.smart===true,guide:item.guide!==false,
        tab:['live','scores','teams','saved','all'].includes(item.tab)?item.tab:'live',sport:typeof item.sport==='string'?item.sport.slice(0,60):''});
    }
  }catch{notice('Could not read your dashboards.');}
}
function snapshot(name,include){
  return {name,count,shape:patterns[count],muted,smart:smartOn,guide,tab,sport:sportFilter,
    games:current().map(p=>include&&p.g?{g:knownGame(p.g),volume:p.volume,on:p.on}:null)};
}
function writeDashboards(list,message){
  if(dashboardPending)return;
  dashboardPending={list,message};
  send('dashboards',{data:JSON.stringify(list)});
  $('#details').inert=true;
}
function dashboardSaved(ok){
  if(!dashboardPending)return;
  const {list,message}=dashboardPending;dashboardPending=null;$('#details').inert=false;
  if(ok){dashboards=list;if(modal&&$('#dialog').classList.contains('library'))dashboardDialog();notice(message);}
  else notice('Could not save dashboards. Your previous list is unchanged.');
}
function applyDashboard(d){
  // Keep exact source matches in their original controllers. Only games
  // absent from the selected lineup need to be closed.
  const withGames=d.games.some(Boolean);
  closeDialog();restoring=true;
  patterns[d.count]=d.shape;smartOn=d.smart;
  focus=target=-1;guide=d.guide;tab=d.tab;sportFilter=d.sport;$('#query').value='';showGrid=true;
  if(!withGames)changeCount(d.count);
  else{
    const old=seats.slice(),native=slots.slice(),keep=d.games.map(x=>x?old.findIndex(p=>playing(p)&&p.g.url===x.g.url):-1);
    const spare=native.map((_,i)=>i).filter(i=>!keep.includes(i));
    spare.forEach(i=>{if(old[i].g)send('close',{id:i});});
    count=d.count;
    seats=Array.from({length:4},(_,i)=>{
      const entry=d.games[i],idx=keep[i]>=0?keep[i]:spare.shift();
      slots[i]=native[idx];
      if(!entry)return make();
      const p=keep[i]>=0?old[idx]:make(entry.g);
      p.on=entry.on;p.volume=entry.volume;return p;
    });
    muted=d.muted;lastAudio=Math.max(0,seats.findIndex(p=>p.on));audio=muted?-1:seats.findIndex(p=>p.on);
    current().forEach((p,i)=>{if(p.g&&!playing(p))start(i,true);});
  }
  restoring=false;refreshGuideIfDue();draw();persist();notice('Opened '+d.name);
}
function dashboardDialog(){
  const el=$('#details'),dialog=$('#dialog');dialog.classList.add('library');
  $('#dtitle').textContent='Dashboards';
  const variant=d=>shapes[d.count].find(row=>row[0]===d.shape)[1];
  const desc=d=>[d.count+' screens',variant(d),d.games.some(Boolean)?d.games.filter(Boolean).length+' saved game'+(d.games.filter(Boolean).length===1?'':'s'):'Layout only',d.smart?'Smart':''].filter(Boolean).join(' · ');
  const row=(d,i)=>'<div class="dashRow"><button data-open="'+i+'" class="dashMain" title="'+esc(d.games.filter(Boolean).map(x=>x.g.title).join(' / ')||d.name)+'">'+shapeIcon(d.count,d.shape)+'<span>'+esc(d.name)+'<small>'+esc(desc(d))+'</small></span></button>'+
    '<button data-edit="'+i+'" title="Rename dashboard" aria-label="Rename '+esc(d.name)+'">'+icon('edit')+'</button>'+
    '<button data-delete="'+i+'" title="Delete dashboard" aria-label="Delete '+esc(d.name)+'">'+icon('trash')+'</button></div>';
  function form(idx=-1){
    const rename=idx>=0,hasGames=current().some(p=>p.g);
    el.innerHTML='<p>'+(rename?'Give your dashboard a new name.':'Save the screen layout, guide filter and Smart setting for another game day.')+'</p>'+
      '<form id="saveDash"><div class="dashField"><input id="dashName" aria-label="Dashboard name" maxlength="36" placeholder="e.g. Sunday football" required autocomplete="off"><button class="primary">'+(rename?'Rename':'Save')+'</button></div>'+
      (!rename&&hasGames?'<label class="auto"><input type="checkbox" id="includeGames" checked>Include games, sources and audio mix</label>':'')+
      '<small id="dashHelp" role="status"></small></form>'+
      (rename?'<button class="wide" data-cancel>Cancel</button>':'<div class="dashHeading">Saved dashboards <span>'+dashboards.length+' / 12</span></div>'+(dashboards.map(row).join('')||'<p>Save your first dashboard above.</p>'));
    const input=$('#dashName');if(rename)input.value=dashboards[idx].name;
    const tip=()=>$('#dashHelp').textContent=rename?'':desc(snapshot('',!!$('#includeGames')?.checked));
    tip();if($('#includeGames'))$('#includeGames').onchange=tip;
    input.focus();input.select();
    el.onsubmit=e=>{
      e.preventDefault();
      const name=cleanName(input.value),sameName=dashboards.findIndex(d=>d.name.toLowerCase()===name.toLowerCase());
      const problem=s=>{$('#dashHelp').textContent=s;input.focus();};
      if(!name)return problem('Enter a dashboard name.');
      if(rename){
        if(sameName>=0&&sameName!==idx)return problem('Choose a different name.');
        return writeDashboards(dashboards.map((d,i)=>i===idx?{...d,name}:d),'Dashboard renamed');
      }
      const item=snapshot(name,!!$('#includeGames')?.checked);
      if(sameName>=0)return confirmAction('Update '+name+'?',desc(item),'Update',()=>writeDashboards(dashboards.map((d,i)=>i===sameName?item:d),'Dashboard updated'));
      if(dashboards.length>=12)return problem('Update a saved name or remove a dashboard first.');
      writeDashboards([...dashboards,item],'Dashboard saved');
    };
  }
  function confirmAction(title,detail,label,yes){
    $('#dtitle').textContent=title;
    el.innerHTML='<p>'+esc(detail)+'</p><div class="dashConfirm"><button data-cancel>Cancel</button><button class="primary" id="dashYes">'+label+'</button></div>';
    el.querySelector('[data-cancel]').focus();$('#dashYes').onclick=yes;
  }
  el.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-cancel'))return dashboardDialog();
    if(b.hasAttribute('data-edit'))return form(+b.dataset.edit);
    if(b.hasAttribute('data-delete')){
      const i=+b.dataset.delete;
      return confirmAction('Delete '+dashboards[i].name+'?','Your open games and bookmarks will stay as they are.','Delete',()=>writeDashboards(dashboards.filter((_,j)=>j!==i),'Dashboard deleted'));
    }
    if(b.hasAttribute('data-open')){
      const d=dashboards[+b.dataset.open];
      if(current().some(p=>p.g)&&(d.games.some(Boolean)||current().filter(p=>p.g).length>d.count))
        return confirmAction('Open '+d.name+'?',d.games.some(Boolean)?'This replaces your lineup. Games outside this dashboard will close.':'Extra screens will close to fit this layout.','Open',()=>applyDashboard(d));
      applyDashboard(d);
    }
  };
  form();
}
$('#dashboards').onclick=()=>openDialog('dashboards');

// A live test runs in the ordinary windows and consumes only fresh reports
// of advancing video. A successful page load is not a playback sample.
let trial=null;
function liveCandidates(){
  if(stale.has('live')||refreshing)return [];
  const seen=new Set(),out=[];
  for(const g of data.live||[]){
    if(!g||!parse(g.url)||seen.has(gameUrl(g)))continue;
    const match=lookup(g);
    if(match&&(match.state==='post'||interrupted(match)||match.state==='pre'&&match.date>Date.now()))continue;
    seen.add(gameUrl(g));out.push(g);
  }
  return out;
}
function configureTest(){
  const b=$('#testFour'),hint=$('#testHelp');
  const empty=!current().some(p=>p.g);
  const ready=empty?liveCandidates().length>=4:count===4&&current().every(p=>p.g);
  b.disabled=!!trial||!ready;
  hint.textContent=trial?'Finish the current check first.':!ready?empty?'Refresh the guide. Four live listings are required.':'Open four games or clear the grid first.':
    (empty?'Opens four listings muted. Skips listings with no sources when automatic switching is on. ':'Checks your four games. ')+'Looks for 20 seconds of simultaneous video within one minute. Check the pictures for ads.';
  b.onclick=()=>beginTrial();
}
function beginTrial(previous=[]){
  if(trial)return;
  const auto=!current().some(p=>p.g);
  const choices=auto?untriedGames(previous):current().map(p=>p.g);
  if(choices.length!==4||!choices.every(Boolean))return notice('Four current games are required.');
  if(modal)closeDialog();
  trial={auto,restore:{count,guide,muted,showGrid,mixerOpen,syncOpen},started:performance.now(),last:0,since:0,best:0,prompts:0,done:false,passed:false};
  focus=target=-1;mixerOpen=syncOpen=false;
  if(auto){
    muted=true;count=4;guide=false;audio=-1;lastAudio=0;
    choices.forEach((g,i)=>{seats[i]=make(g);seats[i].on=i===0;start(i,true);});
  }
  // Run the test even if the current lineup was already offline.
  if(!auto)current().forEach((p,i)=>{if(!playing(p))start(i,false,450*i);});
  trial.games=current().map(p=>gameUrl(p.g));
  trial.seen=previous.concat(trial.games);
  trial.skipped=0;
  $('#trialBox').hidden=false;$('#trialKeep').hidden=!auto;$('#trialClose').textContent='End test';
  draw();trial.interval=setInterval(()=>tickTrial(),500);tickTrial();
}
function tickTrial(now=performance.now()){
  const q=trial;if(!q||q.done)return;
  const elapsed=(now-q.started)/1000;
  if(!sameTrialGames(q)){refreshTrialControls(q);return;}
  if(q.auto&&elapsed<35&&q.skipped<4&&autoRetry&&autoSwitch&&!modal&&!drag&&focus<0&&!document.hidden){
    // Only an empty-grid test may change events. Try one replacement per
    // tick, after same-game recovery has finished, with the original deadline.
    const i=current().findIndex(p=>p.mode==='auto'&&p.state==='error'&&!p.verified&&p.status==='noListing');
    const next=i>=0&&untriedGames(q.seen)[0];
    if(next){
      const old=seats[i];
      seats[i]={...make(next),on:old.on,volume:old.volume};
      q.seen.push(gameUrl(next));q.games=current().map(p=>gameUrl(p.g));
      q.skipped++;q.since=q.best=0;
      start(i,true);draw();
    }
  }
  const recent=current().map(p=>!document.hidden&&!drag&&!modal&&focus<0&&p.state==='playing'&&p.mode==='auto'&&p.status==='player'&&p.verified===true&&p.health==='watching'&&p.moved>q.started&&now-p.moved<=(efficient?6600:4000));
  const total=recent.filter(Boolean).length;
  if(total<4||now-q.last>2000)q.since=0;
  q.last=now;
  if(total===4&&!q.since)q.since=now;
  const streak=q.since?(now-q.since)/1000:0;
  q.best=Math.max(q.best,streak);
  q.passed=q.best>=20;
  q.done=q.passed||elapsed>=60||current().every(p=>p.state==='error');
  const failures=current().map((p,i)=>recent[i]?'':String(i+1)).filter(Boolean);
  const result=q.passed?'4 of 4 videos advanced together for 20s':q.done?'Not confirmed · Best overlap '+Math.floor(q.best)+'s':total+' of 4 advancing · '+Math.floor(streak)+' / 20s together';
  $('#trialLine').textContent=result;
  const blocked=(q.skipped?q.skipped+' without sources skipped · ':'')+(q.prompts?q.prompts+(q.prompts===1?' prompt':' prompts')+' blocked · ':'');
  $('#trialDetail').textContent=(failures.length?'Check '+failures.join(', ')+' · ':'')+blocked+(q.done?'Check pictures for ads.':Math.max(0,Math.ceil(60-elapsed))+'s left');
  if(q.done&&!q.passed){
    const redirects=current().map((p,i)=>p.redirected&&p.state==='error'?String(i+1):'').filter(Boolean);
    $('#trialDetail').textContent=blocked+(redirects.length?'VIP Box returned its home page on '+(redirects.length===4?'all screens.':'screen'+(redirects.length>1?'s ':' ')+redirects.join(', ')+'.'):
      failures.length?'No confirmed playback on '+failures.join(', ')+'. Try Sources or Guide.':'All four started. The 20-second check ran out of time.');
  }
  if(q.done){clearInterval(q.interval);refreshTrialControls(q);}
}
function sameTrialGames(q){
  if(count!==4)return false;
  const remaining=q.games.slice();
  return current().every(p=>{
    if(!p.g)return false;
    const at=remaining.indexOf(gameUrl(p.g));
    if(at<0)return false;
    remaining.splice(at,1);return true;
  });
}
function untriedGames(seen){
  const skip=new Set(seen);
  return liveCandidates().filter(g=>!skip.has(gameUrl(g))).slice(0,4);
}
function canAdvanceTrial(q){
  return q?.auto&&q.done&&!q.passed&&!q.changed&&sameTrialGames(q)&&
    current().every(p=>p.mode==='auto'&&!p.verified&&p.health!=='watching')&&untriedGames(q.seen).length===4;
}
function refreshTrialControls(q){
  // Keep an edited automatic test temporary until the viewer explicitly saves it.
  if(!sameTrialGames(q)){
    clearInterval(q.interval);
    q.changed=q.done=true;q.passed=false;
    $('#trialLine').textContent='Lineup changed · Test stopped';
    $('#trialDetail').textContent=q.auto?'Keep these games or close to return to your previous layout.':'Start a new test to check this lineup.';
  }
  $('#trialNext').hidden=!canAdvanceTrial(q);
  if(q.done)$('#trialClose').textContent=q.auto?'Close test':'Done';
}
function endTrial(keep){
  const q=trial;if(!q)return;
  clearInterval(q.interval);$('#trialBox').hidden=true;
  if(q.auto&&!keep){
    current().forEach((_,i)=>drop(i));
    ({count,guide,muted,showGrid,mixerOpen,syncOpen}=q.restore);
    focus=target=-1;audio=-1;lastAudio=0;
  }
  trial=null;
  draw();
}
$('#trialNext').onclick=()=>{
  const q=trial;
  if(!canAdvanceTrial(q)){if(q)refreshTrialControls(q);return;}
  endTrial(false);
  beginTrial(q.seen);
};
$('#trialClose').onclick=()=>endTrial(false);
$('#trialKeep').onclick=()=>endTrial(true);
