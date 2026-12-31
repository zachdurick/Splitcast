(() => {
  'use strict';
  const root = window === window.top;
  let engaged=root, audible=root && /*AUDIBLE*/false;
  let mode='auto', selected=null, manual=false, sheet=null, cover=null;
  let lastSound=0, level=/*VOLUME*/75;
  const stallLimit=/*STALL*/16000;
  let efficient=/*EFFICIENT*/false, sample=null, state='starting', childAt=0, childState='unknown';
  let reported='', reportTime=0, childTiming='', guard=null;
  const evidence=new WeakMap(), proof='splitcast/frame', control='splitcast/delay';
  const installPattern=/(?:install|download|update)\s+(?:the\s+|a\s+|your\s+|free\s+|an?\s+|new\s+)*(?:opera\s*gx|opera browser|browser extension|vpn\b|video (?:player|codec)|flash player)|opera\s*gx.{0,90}(?:unlock|proceed|continue|content)|(?:unlock|access) (?:the |this )?content.{0,55}(?:install|download)/i;
  let announced='', lastProof=0, stalledAt=0, pulse=0, childPulse=0;
  const offerPattern=/trigger_mask|explore\s+offers\s+at|(?:click|tap|press)\s+["'“]?allow.{0,70}(?:watch|continue|unlock|access)|(?:allow|enable)\s+(?:push\s+)?notifications.{0,70}(?:watch|continue|unlock|access)/i;
  const isPrompt=text=>installPattern.test(text)||offerPattern.test(text)||/too many ads on your pc\??\s*here is how to block them in edge/i.test(text);
  // Detect errors inside the player itself, never from unrelated guide text.
  function providerProblem(doc,host){
    if(/(^|\.)sportsresso\.com$/i.test(host)&&!doc.querySelector('video'))return 'news';
    if(/^livestream\s*[-–—|:]\s*offline\s*$/i.test((doc.title||'').trim()))return 'noFeed';
    const message=doc.querySelector('.jw-error-msg,.jw-error-text,[role="alert"],[aria-label^="Unable to play media" i]');
    if(message&&/unable to play media/i.test([message.getAttribute('aria-label'),message.textContent].join(' ')))return 'mediaError';
    return '';
  }
  const issues=new Set(['noFeed','mediaError','news']);
  function emptyListing(doc,host){
    // A guide entry may still be a countdown. Never use this text to
    // discard an embedded player, a numbered source, or another site.
    if(!/^(?:www\.)?vipbox\.gd$/i.test(host)||!doc.body)return false;
    if(doc.querySelector('video,iframe:not([data-sc-offer])'))return false;
    if(!/\bno sources are listed for this event\b/i.test(doc.body.innerText||''))return false;
    // A fallback message can coexist with a real list of numbered sources.
    // Permit later source numbers even if the first link has gone away.
    return ![...doc.querySelectorAll('a[href*="/stream/"]')].some(a=>
      /^(?:www\.)?vipbox\.gd$/i.test(a.hostname)&&/\/stream\/\d{1,3}\/[^/]+\/?$/.test(a.pathname));
  }
  function playerProblem(){
    if(root&&!selected&&emptyListing(document,location.hostname))return 'noListing';
    if(!root){
      const own=providerProblem(document,location.hostname);
      if(own)return own;
    }
    const mark=selected&&evidence.get(selected);
    if(mark&&mark.src===selected.src&&performance.now()-mark.at<11500&&issues.has(mark.value))return mark.value;
    if(selected?.tagName==='VIDEO'&&selected.error)return 'mediaError';
    return '';
  }
  // A late srcdoc frame can be appended directly under <html>, outside the
  // player and above even a maximum-z-index shield. Never click its controls.
  function offerFrame(f){
    if(!f.hasAttribute('srcdoc')&&f.src&&!f.src.startsWith('about:'))return false;
    if(offerPattern.test((f.getAttribute('srcdoc')||'').slice(0,64000)))return true;
    try{
      const doc=f.contentDocument;
      return !!doc && (!!doc.getElementById('trigger_mask') ||
        (!doc.querySelector('video,iframe') && offerPattern.test((doc.body?.textContent||'').slice(0,4800).replace(/\s+/g,' '))));
    }catch{return false;}
  }
  function suppressOffers(){
    for(const f of document.querySelectorAll('iframe[srcdoc],iframe:not([src]),iframe[src^="about:"],iframe[data-sc-offer]')){
      if(offerFrame(f)){
        if(!f.inert)f.inert=true;
        if(f.style.getPropertyValue('display')!=='none'||f.style.getPropertyPriority('display')!=='important')
          f.style.setProperty('display','none','important');
        f.setAttribute('data-sc-offer','');
      }else if(f.hasAttribute('data-sc-offer')){
        f.removeAttribute('data-sc-offer');f.style.removeProperty('display');f.inert=false;
      }
    }
    const mask=document.getElementById('trigger_mask');
    if(mask&&!mask.querySelector('video')&&!mask.contains(selected)){
      mask.inert=true;mask.style.setProperty('display','none','important');
    }
  }
  function hideInstallOverlays(){
    // An HTML dialog can sit above the fitted player even at maximum z-index.
    // Never click, submit or follow a control inside it.
    for(const node of document.querySelectorAll('dialog[open], [role="dialog"], [popover]')){
      if(!node.isConnected||node.contains(selected)||node.querySelector('video'))continue;
      if(!isPrompt((node.textContent||node.innerText||'').slice(0,1800).replace(/\s+/g,' '))&&!node.querySelector('[data-sc-offer],#trigger_mask'))continue;
      node.inert=true;
      node.style.setProperty('display','none','important');
      if(node.tagName==='DIALOG'&&node.open){try{node.close();}catch{}}
      if(node.hasAttribute('popover')){try{node.hidePopover();}catch{}}
    }
  }
  // Keep the site's own game links, navigation, logos and video frames usable in Page mode.
  function filterPageBanners(){
    if(!root||! /^(?:www\.)?vipbox\.gd$/i.test(location.hostname))return;
    const css=document.createElement('style');
    css.textContent=
      'iframe[title*="advertisement" i],iframe[id^="google_ads_iframe"],ins.adsbygoogle,[data-ad-slot]:not(:has(video,iframe[title="Video player" i])),'+
      'a[data-sc-promo],img[data-sc-promo]{display:none!important;pointer-events:none!important}';
    (document.head||document.documentElement).append(css);
    const check=img=>{
      const link=img.closest('a[href]');
      if(!link||link.querySelector('video,iframe')||link.hasAttribute('data-sc-promo'))return;
      let url;try{url=new URL(link.href,location.href);}catch{return;}
      if(/^(?:www\.)?vipbox\.gd$/i.test(url.hostname)&&!/^\/(?:ads?|banner|out|promo|go)\//i.test(url.pathname))return;
      if(img.naturalWidth>=240&&img.naturalHeight>=40&&img.naturalWidth/img.naturalHeight>=1.7)
        link.setAttribute('data-sc-promo','');
    };
    for(const img of document.images)if(img.complete)check(img);
    document.addEventListener('load',e=>{if(e.target.tagName==='IMG')check(e.target);},true);
  }
  function verified(){
    if(!selected?.isConnected || rejected(selected))return false;
    // A decoded video behind a modal or unrelated iframe is not a usable picture.
    // Ignore only our own shield when checking what occupies the centre.
    if(mode==='auto'&&document.elementsFromPoint){
      const hit=document.elementsFromPoint(innerWidth/2,innerHeight/2).find(el=>el!==guard);
      if(hit!==selected)return false;
    }
    if(selected.tagName==='VIDEO')return videoFound();
    const mark=evidence.get(selected);
    return mark?.value==='video'&&mark.src===selected.src&&performance.now()-mark.at<11500;
  }
  function refreshedFrame(e){
    if(e.target!==selected)return;
    evidence.delete(selected);
    sample=null;childState=state='unknown';childAt=0;childTiming='';childPulse=0;reported='';
    stalledAt=performance.now();
    if(!manual)shield(true);
    announce('waiting');
    try{selected.contentWindow?.postMessage({type:proof,value:'check'},'*');}catch{}
    present();
  }
  function announce(value){
    if(root || (announced===value&&performance.now()-lastProof<4500))return;
    announced=value;lastProof=performance.now();
    parent.postMessage({type:proof,value},'*');
  }
  function rejected(el){
    if(el.hasAttribute('data-sc-offer'))return true;
    if(el.tagName==='IFRAME'&&el.src){
      try{
        if(/(^|\.)(?:(?:openorder|unlimitedadblocker)\.pro|vaguish\.reinatwitted\.qpon)\.?$/i.test(new URL(el.src).hostname))return true;
      }catch{}
    }
    const mark=evidence.get(el);
    if(mark?.value==='blocked'&&mark.src===el.src)return true;
    if(el.tagName==='IFRAME'&&(!el.src||el.src==='about:blank'||el.srcdoc)){
      try{
        const doc=el.contentDocument;
        return !!(doc?.body&&!doc.querySelector('video,iframe')&&isPrompt((doc.body.innerText||'').slice(0,4800).replace(/\s+/g,' ')));
      }catch{}
    }
    return false;
  }
  function promptHere(){
    if(!document.body)return false;
    const text=(document.body.innerText||'').slice(0,4800).replace(/\s+/g,' ');
    // Suppression leaves the mask in the DOM. Only ignore it while it is
    // both inert and invisible. A reactivated overlay must still block play.
    const mask=document.getElementById('trigger_mask');
    if(isPrompt(text)||(mask&&(!mask.inert||getComputedStyle(mask).display!=='none')))return true;
    return [...document.querySelectorAll('img[alt],img[title],a[href*="opera" i]')].some(el=>
      el.clientWidth>16 && (installPattern.test([el.alt,el.title].join(' ')) || /opera[.\w/-]*gx/i.test(el.href)&&/install|download|proceed|unlock/i.test(el.innerText)));
  }
  function shield(on){
    if(!root)return;
    if(!on||mode!=='auto'){
      if(guard){guard.remove();guard=null;}
      return;
    }
    if(guard?.isConnected)return;
    guard=document.createElement('div');
    guard.setAttribute('data-sc-shield','');
    guard.style.cssText='position:fixed!important;inset:0!important;background:#0c0f11!important;z-index:2147483647!important;display:grid!important;place-content:center!important;text-align:center!important;color:#cbd1d9!important;font:600 clamp(10px,3.6vw,14px) Segoe UI,sans-serif!important';
    const shadow=guard.attachShadow({mode:'closed'});
    const label=document.createElement('div');label.textContent='Checking for video…';
    shadow.append(label);
    document.documentElement.append(guard);
  }
  // A decoded looping bumper can advance forever without being a broadcast.
  // Leave live MediaStreams and ordinary rolling MediaSource buffers alone.
  function preview(el){
    if(!el)return false;
    if(el.tagName==='IFRAME'){
      const mark=evidence.get(el);
      return mark?.value==='preview'&&mark.src===el.src&&performance.now()-mark.at<11500;
    }
    if(el.srcObject||!(el.duration>0))return false;
    if(!Number.isFinite(el.duration))return el.loop&&el.currentSrc.startsWith('blob:')&&el.readyState>=2;
    if(el.duration>120)return false;
    return el.loop||/^https?:/i.test(el.currentSrc)&&
      (/^\/vimpl\//i.test(location.pathname)||/\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(el.currentSrc));
  }
  function videoFound(){
    return selected?.tagName==='VIDEO'&&!selected.error&&!preview(selected)&&selected.readyState>=2&&selected.videoWidth>0&&selected.videoHeight>0;
  }
  // Delay changes are relative to the initial playback position. Only seek
  // inside the current contiguous range. A live-only stream can be held.
  let timingVideo=null, offset=0, held=null, holdTimer=0, limited=false;
  function releaseHold(){
    clearTimeout(holdTimer);
    const v=held;held=null;
    if(v?.isConnected && v.paused && !v.ended)playSafe(v);
  }
  function range(v){
    const r=v.seekable;
    for(let i=0;i<r.length;i++)if(r.start(i)<=v.currentTime+.05&&r.end(i)>=v.currentTime-.05&&r.end(i)-r.start(i)>.25)return [r.start(i),r.end(i)];
  }
  function timing(){
    if(selected?.tagName==='IFRAME')return childTiming;
    if(!videoFound())return '';
    if(held===selected)return 'held';
    return range(selected)?(limited?'limit':'seek')+':'+Math.round(offset*10):'live';
  }
  function nudge(op){
    if(!engaged||mode!=='auto'||!selected?.isConnected)return;
    if(selected.tagName==='IFRAME'){selected.contentWindow?.postMessage({type:control,op},'*');return;}
    const v=selected;
    if(!videoFound()||v.ended||v.error)return;
    if(op==='resume'){releaseHold();}
    else if(op==='hold'&&!held&&!v.paused){
      held=v;v.pause();holdTimer=setTimeout(()=>{releaseHold();reported='';monitor();},3000);
    }else if(!held&&['-5','-1','1','5','reset'].includes(op)){
      const r=range(v);if(!r)return;
      const goal=op==='reset'?0:Math.min(120,Math.max(0,offset+Number(op)));
      const now=v.currentTime, next=Math.min(r[1]-.08,Math.max(r[0],now+offset-goal));
      if(Math.abs(goal-offset)>.04 && (next-now)*(offset-goal)>0){
        try{v.currentTime=next;offset=Math.max(0,offset+now-next);}catch{}
      }
      limited=Math.abs(goal-offset)>.09;
    }
    reported='';monitor();
  }
  if(root){window.__splitTiming=timing;window.__splitNudge=nudge;}
  const health='splitcast/health', tune='splitcast/efficiency';
  const mediaStates=new Set(['starting','unknown','watching','paused','ended','buffering','frozen','offline']);
  function setEfficiency(on){
    efficient=on===true;
    if(selected?.tagName==='IFRAME')selected.contentWindow?.postMessage({type:tune,enabled:efficient},'*');
  }
  // Only the selected frame is allowed to report playback changes.
  window.addEventListener('message',e=>{
    if(!root&&e.source===parent&&e.data?.type===control)nudge(e.data.op);
    if(!root&&e.source===parent&&e.data?.type===proof&&e.data.value==='check'){
      announced='';reported='';scan();monitor();return;
    }
    if(e.data?.type===proof&&(['blocked','video','waiting','preview'].includes(e.data.value)||issues.has(e.data.value))){
      const frame=[...document.querySelectorAll('iframe')].find(f=>f.contentWindow===e.source);
      if(!frame)return;
      const old=evidence.get(frame),value=e.data.value;
      evidence.set(frame,{value,src:frame.src,at:performance.now()});
      if(value!==old?.value || frame.src!==old.src){
        if(value==='blocked'&&frame===selected){manual=false;reset();}
        if(mode==='auto')scan();
      }
    }
    if(!root && e.source===parent && e.data?.type===tune)setEfficiency(e.data.enabled);
    if(selected?.tagName==='IFRAME' && e.source===selected.contentWindow && e.data?.type===health && mediaStates.has(e.data.state)){
      childAt=performance.now();childState=e.data.state;
      if(e.data.state==='watching' && Number.isSafeInteger(e.data.pulse) && e.data.pulse>0 && e.data.pulse!==childPulse){
        childPulse=e.data.pulse;pulse++;
      }
      childTiming=typeof e.data.timing==='string'&&/^(?:held|live|(?:limit|seek):\d{1,4})$/.test(e.data.timing)?e.data.timing:'';
      if(engaged && !document.hidden)report(childState);
    }
  });
  function report(next){
    state=next;
    const now=performance.now();
    const info=timing();
    if(!root && engaged && (state+info!==reported || now-reportTime>(efficient?2300:1100))){
      reported=state+info;reportTime=now;
      parent.postMessage({type:health,state,timing:info,pulse},'*');
    }
  }
  function monitor(){
    const now=performance.now(),v=selected;
    if(!engaged || !v?.isConnected || mode!=='auto' || document.hidden || !v.clientWidth || !v.clientHeight){
      sample=null;childState='unknown';state='unknown';return;
    }
    if(v.tagName==='IFRAME')return report(now-childAt<6500?childState:'unknown');
    if(preview(v)){sample=null;v.muted=true;return report('unknown');}
    if(v.error || v.ended || v.paused || v.seeking || !v.playbackRate){
      sample=null;
      return report(v.error?'offline':v.ended?'ended':v.seeking?'buffering':'paused');
    }
    const frames=v.getVideoPlaybackQuality?.()?.totalVideoFrames||0, position=v.currentTime;
    if(!sample || sample.v!==v || now-sample.at>3800 || position<sample.position || frames<sample.frames){
      sample={v,position,frames,at:now,moved:now,started:false};
    }else{
      if(frames>sample.frames || (!frames && position>sample.position+.01)){
        sample.moved=now;sample.started=true;if(videoFound())pulse++;
      }
      sample.at=now;sample.position=position;sample.frames=frames;
    }
    const idle=now-sample.moved;
    if(idle>=stallLimit)return report('frozen');
    report(idle>1900 || v.readyState<2?'buffering':sample.started?'watching':'starting');
  }
  if(root){
    window.__splitHealth=()=>mode==='auto'&&!document.hidden&&(state!=='watching'||verified())?state:'unknown';
    window.__splitVerified=()=>mode==='auto'&&verified();
    window.__splitPulse=()=>verified()&&state==='watching'?pulse:0;
    window.__splitEfficiency=setEfficiency;
  }
  document.addEventListener('visibilitychange',()=>{
    sample=null;childState=state='unknown';reported='';
    if(!document.hidden && engaged){scan();monitor();}
  });
  for(const type of ['pause','ended','seeking','emptied','error','playing'])document.addEventListener(type,e=>{
    if(e.target===selected && engaged){if(type==='emptied'){offset=0;limited=false;}sample=null;monitor();}
  },true);
  const msg='splitcast/audio';
  // Only forward media requests down the fitted frame chain.
  function route(el,enabled,withSound,adjust=false){
    if(el?.tagName!=='IFRAME')return;
    try{el.contentWindow.postMessage({type:msg,enabled,audible:withSound,level,adjust,efficient},'*');}catch{}
  }
  function mix(volume,on){
    level=Math.min(100,Math.max(0,Math.round(Number(volume)||0)));
    audible=!!on && level>0;
    if(!engaged || !selected)return;
    if(selected.tagName==='IFRAME')route(selected,true,audible,true);
    else{
      const v=selected, needsSound=audible && v.muted && !v.paused;
      v.volume=level/100;
      if(needsSound)sound();
      else v.muted=!audible;
    }
  }
  function waitingForSource(v){
    return v?.tagName==='VIDEO'&&!v.srcObject&&v.readyState===0&&!v.currentSrc&&
      !v.getAttribute('src')&&!v.querySelector('source[src]:not([src=""])');
  }
  // A player can be idle with no HTML media URL yet. Its SDK owns the
  // playlist and must start first. Never simulate a click on the page.
  const starts=new WeakSet(), requestStart='splitcast/start';
  function boundPlayer(v){
    try{
      const host=v.closest('.jwplayer[id]');
      if(host&&typeof window.jwplayer==='function'){
        const api=window.jwplayer(host.id);
        if(api?.getContainer?.()===host&&api.getState?.()==='idle'&&
          !host.classList.contains('jw-flag-ads')&&!host.classList.contains('jw-state-error')&&
          typeof api.play==='function'&&api.getPlaylistItem?.())return api;
      }
      const b=window.player;
      if(v.closest('.bitmovinplayer-container,[id^="bitmovinplayer-"]')&&b?.getVideoElement?.()===v&&
        typeof b.play==='function'&&b.getSource?.()&&!b.isPlaying?.())return b;
    }catch{}
    return null;
  }
  function startMedia(explicit=false){
    const v=selected;
    if(!engaged||mode!=='auto'||!v?.isConnected||held===v||document.hidden||rejected(v)||preview(v))return;
    if(v.tagName==='IFRAME'){
      if(explicit)v.contentWindow?.postMessage({type:requestStart},'*');
      return;
    }
    if(v.tagName!=='VIDEO'||v.ended||v.error||!v.paused||v.readyState>=2||(!explicit&&starts.has(v)))return;
    const api=boundPlayer(v);
    if(!api&&!explicit)return;
    if(promptHere()||playerProblem()||document.querySelector('dialog[open]'))return;
    if(!api){if(!waitingForSource(v))present();return;}
    starts.add(v);
    try{
      v.muted=true;
      if(typeof api.setMute==='function')api.setMute(true);
      else if(typeof api.mute==='function')api.mute();
      Promise.resolve(api.play()).catch(()=>{});
    }catch{}
  }
  if(root)window.__splitStart=()=>startMedia(true);
  else window.addEventListener('message',e=>{
    if(e.source===parent&&e.data?.type===requestStart)startMedia(true);
  });
  function present(){
    if(!engaged || !selected||held===selected)return;
    if(waitingForSource(selected))return;
    if(selected.tagName==='IFRAME')route(selected,true,audible);
    else if(audible && level>0)sound();
    else{selected.volume=level/100;selected.muted=true;if(selected.paused)playSafe(selected);}
  }
  function playSafe(v){
    if(!v.isConnected||held===v||waitingForSource(v))return;
    v.play().catch(()=>{
      if(!v.isConnected || !v.paused)return;
      v.muted=true;
      v.play().catch(()=>{});
    });
  }
  function sound(){
    audible=true;
    const v=selected;
    if(v?.tagName==='VIDEO' && v.clientWidth>0){
      const wasPlaying=!v.paused && v.muted;
      v.muted=false;
      v.volume=level/100;
      playSafe(v);
      // An embedded player can pause asynchronously when sound needs a click.
      if(wasPlaying)setTimeout(()=>{
        if(v.isConnected && v.paused && !v.ended){
          v.muted=true;playSafe(v);
        }
      },180);
    }
    route(selected,true,true);
  }
  if(!root) {
    window.addEventListener('message',e=>{
      if(e.source!==parent || e.data?.type!==msg)return;
      efficient=e.data.efficient===true;
      const enabled=e.data.enabled===true, hear=enabled && e.data.audible===true;
      if(e.data.adjust){
        if(!engaged && enabled){engaged=true;level=Number.isFinite(e.data.level)?e.data.level:level;audible=hear;present();}
        else mix(e.data.level,hear);
        return;
      }
      if(Number.isFinite(e.data.level))level=Math.min(100,Math.max(0,e.data.level));
      if(enabled===engaged && hear===audible && Date.now()-lastSound<150)return;
      engaged=enabled;audible=hear;lastSound=Date.now();
      if(engaged)present();
      else {
        if(selected?.tagName==='VIDEO')selected.muted=true;
        route(selected,false,false);
      }
    });
  } else {
    window.__splitMix=mix;
    window.__splitState='loading';
  }
  const styleText=
    'html[data-sc-on] > :not(body):not(head):not([data-sc-shield]):not([data-sc-view]):not([data-sc-path]),html[data-sc-on] iframe:not([data-sc-view]){visibility:hidden!important;opacity:0!important;pointer-events:none!important}'+
    'html[data-sc-on],html[data-sc-on] body{width:100%!important;height:100%!important;overflow:hidden!important;margin:0!important;padding:0!important;background:#000!important;scroll-behavior:auto!important}'+
    'html[data-sc-on] [data-sc-path]{position:static!important;display:block!important;transform:none!important;perspective:none!important;filter:none!important;contain:none!important;isolation:auto!important;overflow:visible!important;clip-path:none!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;z-index:auto!important;animation:none!important;transition:none!important;content-visibility:visible!important;will-change:auto!important}'+
    'html[data-sc-on] [data-sc-path] > :not([data-sc-path]):not([data-sc-view]){visibility:hidden!important;opacity:0!important;pointer-events:none!important}'+
    'html[data-sc-on] [data-sc-path]::before,html[data-sc-on] [data-sc-path]::after{display:none!important}'+
    'html[data-sc-on] [data-sc-view]{position:fixed!important;display:block!important;inset:0!important;margin:0!important;padding:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;aspect-ratio:auto!important;border:0!important;border-radius:0!important;transform:none!important;object-fit:contain!important;z-index:2147483647!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;background:black!important;clip-path:none!important;box-sizing:border-box!important}';
  function reset(){
    sample=null;childState=state='unknown';childAt=0;reported='';childTiming='';
    if(held)releaseHold();
    shield(false);stalledAt=0;
    if(cover){cover.remove();cover=null;}
    if(sheet){sheet.remove();sheet=null;}
    document.documentElement.removeAttribute('data-sc-on');
    for (const e of document.querySelectorAll('[data-sc-path],[data-sc-view]')){
      e.removeAttribute('data-sc-path');e.removeAttribute('data-sc-view');
    }
    if(selected?.tagName==='IFRAME'){
      selected.removeEventListener('load',refreshedFrame);
      if(mode!=='page')route(selected,false,false);
    }
    if(selected?.tagName==='VIDEO' && selected.hasAttribute('data-sc-controls')){
      selected.controls=false;selected.removeAttribute('data-sc-controls');
    }
    selected=null;
  }
  let pendingSource=null;
  function fit(el){
    if(el===selected && sheet?.isConnected && el.hasAttribute('data-sc-view'))return;
    // A provider may create an empty video before it attaches a stream.
    // Leave its start controls in place behind the automatic view's shield.
    // Once metadata arrives, load the first frame before resizing the video.
    if(el.tagName==='VIDEO'&&!manual&&el.readyState<2){
      if(selected!==el){reset();selected=el;pendingSource=null;}
      const source=el.srcObject||el.currentSrc||el.getAttribute('src')||el.querySelector('source[src]')?.src;
      if(engaged&&source&&source!==pendingSource&&!el.error){
        pendingSource=source;present();
      }
      return;
    }
    reset();
    pendingSource=null;
    selected=el;
    if(el!==timingVideo && el.tagName==='VIDEO'){timingVideo=el;offset=0;limited=false;}
    el.setAttribute('data-sc-view','');
    for(let p=el.parentElement;p&&p!==document.documentElement;p=p.parentElement)p.setAttribute('data-sc-path','');
    if(el.tagName==='VIDEO' && !el.controls){
      el.controls=true;el.setAttribute('data-sc-controls','');
    }
    sheet=document.createElement('style');sheet.textContent=styleText;
    (document.head||document.documentElement).append(sheet);
    document.documentElement.setAttribute('data-sc-on','');
    if(root){window.__splitState='player';if(!manual)shield(!videoFound()&&evidence.get(el)?.value!=='video');}
    if(el.tagName==='IFRAME')el.addEventListener('load',refreshedFrame);
    present();
  }
  function score(el){
    if(!el.isConnected || el.hidden || rejected(el))return -1;
    const frame=el.tagName==='IFRAME';
    const marked=frame && (el.title?.toLowerCase()==='video player'||el.closest('[aria-label="Video player" i]'));
    if(frame && !marked && (!el.src || el.src==='about:blank') && !el.srcdoc)return -1;
    const hint=[el.id,el.className,el.title,el.getAttribute('src'),el.parentElement?.className].join(' ');
    if(frame && (installPattern.test(hint)||/opera[-_]?gx|install[-_]?browser/i.test(hint)))return -1;
    if(frame && /captcha|consent|adserver|doubleclick|adframe|googlesyndication|adslot|adsbygoogle|banner|^advert|popunder|chatbox|tracking|analytics|sponsor/i.test(hint))return -1;
    const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
    if(r.width<Math.min(150,innerWidth*.65) || r.height<Math.min(82,innerHeight*.65) ||
       cs.visibility==='hidden' || Number(cs.opacity)<.05 || r.width/r.height>3.2 || r.height/r.width>1.6)return -1;
    const media=/player|playback|source|embed|stream|video|watch|cast|channel/i.test(hint);
    if(frame && !media && !el.hasAttribute('allowfullscreen') && r.width<innerWidth*.55)return -1;
    return (evidence.get(el)?.value==='video'||!frame&&(el.readyState||el.srcObject)?40:0)+(marked?9:0) + Math.min(1,r.width/Math.max(innerWidth,1)) + (media?2:0) + (el.hasAttribute('allowfullscreen')?1.4:0) +
      (!frame?5:0) + (Math.abs(r.width/r.height-16/9)<.22?1:0) + (el.videoWidth?1:0);
  }
  function targets(){
    return [...document.querySelectorAll('iframe,video')].map(el=>[el,score(el)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  }
  function pick() {
    cover=document.createElement('div');
    cover.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;cursor:crosshair!important;background:rgba(0,0,0,.08)!important;';
    const box=document.createElement('div');
    box.style.cssText='position:fixed;pointer-events:none;outline:3px solid #c5fb5d;outline-offset:-3px;background:#c5fb5d19;';
    const label=document.createElement('div');
    label.style.cssText='position:fixed;top:6px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:6px 11px;font:600 13px Segoe UI,sans-serif;color:#111;background:#c5fb5d;border-radius:6px;pointer-events:none;';
    label.textContent='Click the player to fit it';
    cover.append(box,label);document.documentElement.append(cover);
    function find(e){
      return [...document.querySelectorAll('iframe,video')].filter(x=>{
        const r=x.getBoundingClientRect();
        if(x.hidden || rejected(x) || getComputedStyle(x).visibility==='hidden' || /adframe|doubleclick|adslot|googlesyndication/i.test([x.id,x.title,x.src].join(' ')))return false;
        return r.width>65 && r.height>40 && e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
      }).sort((a,b)=>score(b)-score(a))[0];
    }
    cover.onmousemove=e=>{
      const r=find(e)?.getBoundingClientRect();box.hidden=!r;
      if(r)Object.assign(box.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    };
    cover.onclick=e=>{
      e.preventDefault();e.stopImmediatePropagation();
      const el=find(e);
      if(el){mode='auto';manual=true;fit(el);}
      else label.textContent='No player here. Try Page to choose a source.';
    };
    window.__splitState='pick';
  }
  function scan(){
    if(!document.body)return;
    suppressOffers();
    // Ignore large blank frames that contain only an outbound ad link.
    for(const f of document.querySelectorAll('iframe:not([src]),iframe[src="about:blank"]')){
      try{
        const inner=f.contentDocument;
        if(inner && inner.querySelector('a[href^="http"]') && !inner.querySelector('video,iframe,canvas') &&
           f.clientWidth>=innerWidth*.75 && f.clientHeight>=innerHeight*.75){
          f.style.setProperty('pointer-events','none','important');
          f.style.setProperty('visibility','hidden','important');
        }
      }catch{}
    }
    hideInstallOverlays();
    if(mode==='page'||mode==='pick')return;
    if(selected&&(!selected.isConnected||!selected.clientWidth||!selected.clientHeight||rejected(selected))){
      reset();manual=false;
    }
    // A full-size ad can have the same title as a player. Accept evidence
    // only from this frame's children and prefer a sibling with real media.
    if(selected&&!manual&&!verified()){
      const better=[...document.querySelectorAll('iframe,video')].find(el=>el!==selected&&!el.hidden&&
        !rejected(el)&&!preview(el)&&(el.tagName==='VIDEO'?(el.readyState||el.srcObject):evidence.get(el)?.value==='video')&&el.clientWidth>=90&&el.clientHeight>=50);
      if(better){reset();if(score(better)>0)fit(better);}
    }
    if(!selected&&!manual){
      const best=targets()[0];
      if(best&&(root||best[0].tagName==='VIDEO'||best[1]>2.1))fit(best[0]);
    }
    if(selected&&!sheet?.isConnected)fit(selected);
    const valid=verified();
    const blocked=!valid && (promptHere() || !selected&&[...document.querySelectorAll('iframe')].some(f=>rejected(f)&&(f.clientWidth>=70||f.hasAttribute('data-sc-offer'))));
    const clip=!valid&&preview(selected);
    const issue=valid?'':playerProblem();
    if(!valid&&!clip&&!issue&&!blocked&&selected?.tagName==='VIDEO')startMedia();
    announce(valid?'video':issue|| (blocked?'blocked':clip?'preview':'waiting'));
    if(root){
      if(blocked||clip){
        if(guard&&window.__splitState!==(blocked?'blocked':'preview'))shield(false);
      }
      shield(!valid&&(!manual||blocked||clip));
      if(!stalledAt)stalledAt=performance.now();
      if(valid)stalledAt=performance.now();
      window.__splitState=issue|| (blocked?'blocked':clip?'preview':performance.now()-stalledAt>14000?'unverified':selected?'player':'search');
    }
  }
  if(root)window.__splitMode=value=>{
    if(value==='auto' && mode==='auto' && selected?.isConnected && !manual)return;
    manual=false;mode=value;
    reset();
    if(mode==='pick')pick();
    else if (mode==='page')window.__splitState='page';
    else scan();
  };
  document.addEventListener('DOMContentLoaded',()=>{
    filterPageBanners();
    scan();
    // Catch new top-layer dialogs promptly, even if a background frame
    // would otherwise wait for the slower discovery interval.
    new MutationObserver(records=>{
      if(!engaged)return;
      if(records.some(r=>r.target?.tagName==='IFRAME'||r.target?.tagName==='DIALOG'||r.target?.hasAttribute?.('popover')||
          [...r.addedNodes].some(x=>x.matches?.('dialog[open],[role="dialog"],[popover],iframe,#trigger_mask')||x.querySelector?.('iframe,#trigger_mask')))){
        suppressOffers();hideInstallOverlays();
      }
    }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['open','popover','srcdoc','src']});
    // Keep the fast discovery path until the fitted video is present. Inactive
    // frames need no recurring DOM search, including unrelated ad frames.
    function discover(){
      if(engaged && !document.hidden && mode==='auto')scan();
      setTimeout(discover,!engaged||document.hidden?4000:efficient&&selected?3300:820);
    }
    function observe(){
      if(engaged && !document.hidden)monitor();
      setTimeout(observe,!engaged||document.hidden?2500:efficient?1100:750);
    }
    setTimeout(discover,820);
    setTimeout(observe,400);
    if(root && audible)setTimeout(present,650);
  },{once:true});
  document.addEventListener('loadeddata',e=>{if(mode==='auto'&&e.target.tagName==='VIDEO')scan();},true);
  document.addEventListener('durationchange',e=>{if(mode==='auto'&&e.target===selected)scan();},true);
  document.addEventListener('loadedmetadata',e=>{
    if(e.target.tagName!=='VIDEO')return;
    if(mode==='auto')scan();
    if(e.target===selected && engaged)present();
  },true);
})()
