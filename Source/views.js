// Layouts, drag interaction, player health and same-event recovery.
const shapes={
  2:[['auto','Auto fit','Two equal screens that follow the window'],['across','Side by side','Keep the two games in a row'],['stack','Stacked','One game above the other']],
  3:[['left','Lead left','One large game with two on the right'],['right','Lead right','Two on the left and one large game'],['top','Lead above','One large game with two below']],
  4:[['grid','Grid','Four equal screens'],['left','Lead left','One large game with three on the right'],['right','Lead right','Three on the left and one large game'],['top','Lead above','One large game with three below']]
};
const patterns={2:'auto',3:'left',4:'grid'};
let efficient=false,autoSwitch=true,drag=null,lastBounds='';
const validShape=(n,key)=>shapes[n]?.some(a=>a[0]===key);
function shapeIcon(n,key){
  const box=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="1.7"/>';
  let s='';
  if(key==='grid'||key==='auto'||key==='across')return icon(n);
  if(key==='stack')s=box(2,2,20,8)+box(2,14,20,8);
  else{
    const k=n-1, a=(20-(k-1)*2)/k;
    s=key==='top'?box(2,2,20,12):box(key==='right'?10:2,2,12,20);
    for(let j=0;j<k;j++){
      const t=2+j*(a+2);
      s+=key==='top'?box(t,16,a,6):box(key==='right'?2:16,t,6,a);
    }
  }
  return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';
}
function layoutChoices(){
  return '<p>Choose a layout for '+count+' games. Drag a game’s number or title to move it.</p>'+shapes[count].map(([key,label,sub])=>
    '<button class="wide variant'+(key===patterns[count]?' chosen':'')+'" aria-pressed="'+(key===patterns[count])+'" data-shape="'+key+'">'+shapeIcon(count,key)+'<span>'+label+'<small>'+sub+'</small></span></button>').join('');
}
function gridRects(w,h,gap,ids,bar,promote=false){
  const n=ids.length,shape=promote?(n===2?(w/h<1.1?'top':'left'):patterns[n]==='grid'?'left':patterns[n]):patterns[n],a=16/9;
  const center=(j,x,y,w,h)=>{
    let width=Math.max(0,Math.min(w,(h-bar(w))*a));
    const height=width/a+bar(width);
    return [j,x+(w-width)/2,y+(h-height)/2,width,height];
  };
  if(n===1)return [center(0,0,0,w,h)];
  if(n===2&&!promote||shape==='grid'){
    const stack=shape==='stack'||shape==='auto'&&w/h<.97;
    const cols=stack?1:2, rows=n/cols, cw=(w-(cols-1)*gap)/cols,ch=(h-(rows-1)*gap)/rows;
    const [, , ,tw,th]=center(0,0,0,cw,ch);
    const left=(w-cols*tw-(cols-1)*gap)/2, top=(h-rows*th-(rows-1)*gap)/2;
    return ids.map((_,j)=>[j,left+(j%cols)*(tw+gap),top+Math.floor(j/cols)*(th+gap),tw,th]);
  }
  const k=n-1;
  if(shape==='top'){
    const cw=(w-(k-1)*gap)/k;
    const avail=h-gap;
    const small=Math.max(0,Math.min(cw,(avail-bar(w)-bar(cw))*a*.35));
    const sh=small/a+bar(small);
    const [, , ,bw,bh]=center(0,0,0,w,avail-sh);
    const y=(avail-sh-bh)/2;
    const rects=[[0,(w-bw)/2,y,bw,bh]];
    for(let j=0;j<k;j++)rects.push([j+1,(w-k*small-(k-1)*gap)/2+j*(small+gap),y+bh+gap,small,sh]);
    return rects;
  }
  const shAvail=(h-(k-1)*gap)/k;
  const cap=Math.min((w-gap)/Math.max(3,n),shAvail*a);
  let small=Math.max(0,Math.min(cap,(shAvail-bar(cap))*a));
  if(small<156)small=Math.max(0,Math.min(155,cap,(shAvail-bar(150))*a));
  const sw=small/a+bar(small);
  const [, , ,bw,bh]=center(0,0,0,w-gap-small,h);
  const x=(w-bw-small-gap)/2, right=shape==='right';
  const rects=[[0,x+(right?small+gap:0),(h-bh)/2,bw,bh]];
  for(let j=0;j<k;j++)rects.push([j+1,x+(right?0:bw+gap),(h-k*sw-(k-1)*gap)/2+j*(sw+gap),small,sw]);
  return rects;
}
function setEfficiency(value,save=true){
  efficient=value===true;
  $('#efficiency').setAttribute('aria-pressed',String(efficient));
  $('#efficiency').title='Efficiency mode '+(efficient?'on':'off')+' · Reduce background checks and memory use';
  send('efficiency',{enabled:efficient});
  if(save){persist();notice('Efficiency mode '+(efficient?'on':'off'));}
}
$('#efficiency').onclick=()=>setEfficiency(!efficient);
// Native video windows sit above the shell. Capture on the fixed board, then
// leave the players running behind temporary drop targets until release.
const board=$('#board');
function hitSeat(x,y){
  for(const tile of $$('#board .tile')){
    const r=tile.getBoundingClientRect();
    if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom)return +tile.dataset.seat;
  }
  return -1;
}
function beginMove(e){
  const grip=e.target.closest('.bar .num,.bar .game');
  if(!grip||drag||e.button!==0||modal||focus>=0)return;
  const i=+grip.closest('.tile').dataset.seat;
  if(!seats[i].g)return;
  e.preventDefault();
  if(e.isTrusted)board.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,i,x:e.clientX,y:e.clientY,source:seats[i],moving:false};
}
function moveOver(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moving){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
    drag.moving=true;board.classList.add('moving');
    for(const tile of $$('#board .tile')){
      const i=+tile.dataset.seat;
      tile.classList.toggle('origin',i===drag.i);
      const panel=document.createElement('div');
      panel.className='landing';
      panel.innerHTML='<b>'+(i+1)+'</b><strong>'+esc(seats[i].g?.title||'Empty screen')+'</strong><small>'+(i===drag.i?'Moving this game':seats[i].g?'Drop to swap':'Drop to move')+'</small>';
      tile.append(panel);
    }
    arrange();
  }
  const hit=hitSeat(e.clientX,e.clientY);
  for(const tile of $$('#board .tile'))tile.classList.toggle('over',+tile.dataset.seat===hit&&hit!==drag.i);
}
function endMove(e,commit=false){
  if(!drag||e && e.pointerId!==drag.id)return;
  const move=drag;drag=null;
  if(board.hasPointerCapture(move.id))board.releasePointerCapture(move.id);
  if(!move.moving)return;
  board.classList.remove('moving');
  $$('.landing').forEach(node=>node.remove());
  $$('#board .tile').forEach(tile=>tile.classList.remove('over','origin'));
  const to=commit&&e?hitSeat(e.clientX,e.clientY):-1;
  if(to>=0&&to!==move.i && seats[move.i]===move.source){
    if(smartLead>=0)setSmart(false);swapPositions(move.i,to);target=-1;draw();
  }else arrange();
}
board.addEventListener('pointerdown',beginMove);
board.addEventListener('pointermove',moveOver);
board.addEventListener('pointerup',e=>endMove(e,true));
board.addEventListener('pointercancel',e=>endMove(e));
board.addEventListener('lostpointercapture',e=>endMove(e));
window.addEventListener('blur',()=>endMove());

const sourceProblem=s=>['noListing','noFeed','mediaError','news'].includes(s);
const needsReview=s=>sourceProblem(s)||['blocked','preview','unverified'].includes(s);
const faultLabel={noListing:'VIP Box has not listed a stream for this game yet.',noFeed:'The provider marked this stream offline.',mediaError:'The player could not load the video.',news:'This source opened a news page.'};
const healthLabels={
  noListing:['No sources yet','bad'],
  noFeed:['Stream offline','bad'],mediaError:['Playback error','bad'],news:['No stream here','bad'],
  starting:['Starting','wait'],watching:['Playing','ok'],buffering:['Buffering','wait'],
  paused:['Paused','idle'],ended:['Ended','idle'],opening:['Opening','wait'],
  reconnect:['Reconnecting','wait'],switching:['Switching source','wait'],search:['Finding player','wait'],
  frozen:['Frozen','bad'],offline:['Offline','bad'],page:['Page','idle'],pick:['Select player','idle'],
  unknown:['Checking video','idle'],blocked:['Ad prompt blocked','bad'],preview:['Short clip detected','wait'],unverified:['No video detected','wait']
};
function healthOf(p){
  if(p.state==='error')return 'offline';
  if(p.state==='loading')return p.recovering?(p.switching?'switching':'reconnect'):'opening';
  if(p.state!=='playing')return '';
  if(p.mode!=='auto')return p.mode;
  if(p.status==='search'||needsReview(p.status))return p.status;
  return Object.hasOwn(healthLabels,p.health)?p.health:'starting';
}
function updateHealth(i){
  const p=seats[i],tile=$('[data-seat="'+i+'"]');if(!tile)return;
  const h=healthOf(p),label=tile.querySelector('.health'),num=tile.querySelector('.bar .num');
  const [text,tone]=healthLabels[h]||['',''];
  const waiting=tile.querySelector('.waitingVideo strong');
  const kick=tile.querySelector('.kick');
  if(kick){
    kick.hidden=p.verified||!['player','unverified'].includes(p.status);
    kick.disabled=p.startUntil>Date.now();
  }
  if(waiting)waiting.parentElement.inert=!!p.verified;
  if(waiting&&sourceProblem(h))waiting.textContent=faultLabel[h];
  else
  if(waiting)waiting.textContent=({blocked:'Ad prompt blocked',preview:'Checking a short clip…',unverified:'No video from this source',search:'Looking for a player…',buffering:'Waiting for video…',offline:'Player unavailable'})[h]||'Checking for video…';
  label.textContent=text;label.hidden=!text;
  if(waiting&&kick&&!kick.hidden&&kick.disabled)waiting.textContent='Starting player…';
  else if(waiting&&p.status==='player'&&h==='paused'&&!p.verified)waiting.textContent='Ready to start';
  tile.dataset.tone=tone;tile.dataset.health=h;
  num.title=(text?text+' · ':'')+(focus<0 && p.g?'Drag to move screen ':'Screen ')+(i+1);
  tile.querySelector('.game').title=(p.g?.title||'Screen '+(i+1))+(text?' · '+text:'');
}
function sourcesFor(p,links){
  const found=new Map();
  for(const item of [...(Array.isArray(links)?links:[]),...p.links]){
    if(typeof item?.url!=='string'||item.url.includes('#')||/^skip (?:to )?(?:main )?content\b/i.test(String(item.label||'').trim()))continue;
    const g=parse(item?.url||'');
    if(g && same(g,p.g) && !found.has(g.url))found.set(g.url,{url:g.url,label:String(item.label||'').slice(0,65)});
  }
  return [...found.values()].slice(0,80);
}
function nextSource(p,now){
  const choices=sourcesFor(p,[]).filter(link=>!p.tried.includes(link.url));
  const recent=new Set((p.attempts||[]).filter(a=>now-a.at<300000).map(a=>a.url));
  return choices.find(link=>!recent.has(link.url))||choices[0];
}
function recover(i,reason){
  const p=seats[i];
  if(!p||!autoRetry||p.mode!=='auto'||p.state!=='playing'&&p.state!=='loading')return false;
  if(p.startUntil>Date.now()&&reason!=='error'&&reason!=='redirect'&&!sourceProblem(p.status)&&p.status!=='blocked')return false;
  const redirect=reason==='redirect';
  if(reason!=='error'&&!redirect&&(modal||drag||!visible().includes(i)))return false;
  const now=Date.now();
  p.retries=p.retries.filter(t=>now-t<300000);
  if(!p.retries.length)p.tried=[];
  if(p.retries.length>=2){
    if(!p.capped)notice('Screen '+(i+1)+' needs attention. Try Sources.');
    p.capped=true;renderHint();return false;
  }
  if(!p.tried.includes(p.g.url))p.tried.push(p.g.url);
  let candidate=autoSwitch && (reason!=='frozen'||p.retries.length>0) &&
    nextSource(p,now);
  // A temporary redirect can arrive before the catalog. Once per load
  // sequence, retry the event itself. Never follow the home-page redirect.
  if(redirect&&!candidate){
    const base=gameUrl(p.g);
    if(autoSwitch&&!p.tried.includes(base))candidate={url:base};
    else if(p.retries.length)return false;
  }
  if(!candidate && ['error','missing','blocked','preview'].includes(reason))return false;
  p.switching=!!candidate;
  if(candidate){p.g={...p.g,url:candidate.url};p.tried.push(candidate.url);}
  p.retries.push(now);p.state='ready';p.recovering=true;p.capped=false;
  start(i,true,redirect?1500+850*i:0);draw();
  notice((candidate?'Trying another source for screen ':'Reconnecting screen ')+(i+1)+'…');
  return true;
}
function retryFrozen(i){return recover(i,'frozen');}
function reviewRecovery(p,load){
  // A reload can return a valid web page with no player. Only switch when
  // the frame search is still empty and this exact game is still visible.
  const i=current().indexOf(p);
  if(i<0||document.hidden||drag||p.load!==load||p.state!=='playing'||p.status!=='search')return false;
  return recover(i,'missing');
}
function reviewProblem(p,load){
  const i=current().indexOf(p);
  if(i<0||p.load!==load||p.state!=='playing'||!needsReview(p.status)||p.mode!=='auto'||document.hidden||modal||drag||!visible().includes(i))return;
  const clip=p.status==='preview';
  const failure=sourceProblem(p.status);
  if((clip||failure||p.status==='blocked')&&Date.now()-p.problemAt<4300)return;
  if(recover(i,failure||p.status==='unverified'?'missing':p.status)||p.status==='unverified')return;
  // Give the catalog a chance to include dynamically rendered source links.
  if(Date.now()-p.problemAt<4300)return;
  send('close',{id:i});p.state='error';
  p.error=(failure?faultLabel[p.status]:clip?'Only a short clip played.':'Ad or install prompt blocked.')+(p.links.length?' Try another source.':' Try another game.');
  if(audio===i)pickRemaining();
  if(full&&!active())theater(false);
  if(focus===i)focus=-1;
  draw();
}
function onHealth(i,m){
  const p=seats[i];
  if(m.status!==p.status&&needsReview(m.status)){
    p.problemAt=Date.now();setTimeout(()=>reviewProblem(p,m.load),4600);
  }
  if(m.status==='blocked'&&p.status!=='blocked'&&trial)trial.prompts++;
  if(m.verified===true&&m.status==='player'&&m.health==='watching'&&Number(m.pulse)>0&&p.pulse!==m.pulse){
    p.moved=performance.now();p.pulse=m.pulse;
  }
  if(m.verified!==true||m.status!=='player'||m.health!=='watching')p.moved=0;
  const changed=p.status!==m.status||p.health!==m.health||p.timing!==m.timing||p.verified!==m.verified;
  p.verified=m.verified===true;
  if(!changed&&m.status==='player'&&p.mode==='auto'&&m.health==='watching')return;
  p.status=m.status;
  p.timing=typeof m.timing==='string'?m.timing:'';
  p.health=Object.hasOwn(healthLabels,m.health)?m.health:'unknown';
  if((m.status==='player'||needsReview(m.status)) && p.mode==='pick'){p.mode='auto';draw();}
  if(m.status==='player' && p.mode==='auto'){
    if(m.health==='watching')p.capped=false;
    if((m.health==='frozen'||m.health==='offline')&&recover(i,m.health))return;
  }
  if(needsReview(m.status)){reviewProblem(p,m.load);if(p.load!==m.load||!playing(p))return;}
  updateHealth(i);renderHint();updateSync();refreshSmart();
}
