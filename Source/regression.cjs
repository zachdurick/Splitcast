// Run with Node 18+ to check the logic in the shipped scripts using simulated inputs.
// WebView2, Windows clipping and live broadcasts require separate integration tests.
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
let passed=0;
function ok(condition,label){assert.ok(condition,label); console.log('PASS',label); ++passed;}
const section=(s,start,end)=>{const a=s.indexOf(start), b=s.indexOf(end,a+1);assert.ok(a!==-1&&b>a);return s.slice(a,b)};
const app=read('app.js'), views=read('views.js'), studio=read('studio.js');
const table = new Map(), $=key=>{if(!table.has(key))table.set(key,{});return table.get(key)};
const sim={URL,console,document:{hidden:false},$,clearInterval,performance,clock:0};
vm.createContext(sim);
vm.runInContext(section(app,'const presets=','function sport(')+section(views,'function sourcesFor','function recover(')+
  section(studio,'function tickTrial','function endTrial')+
  'let trial=null,efficient=false,drag=null; Object.assign(this,{parse,sourcesFor,nextSource,tickTrial,canAdvanceTrial,assign:(list,q)=>{seats=list;count=list.length;trial=q;},setFocus:x=>focus=x});',sim);
const game='https://vipbox.gd/college-football/stream/duke-vs-arizona', u=n=>game.replace('/stream/','/stream/'+n+'/');
const pageURL=u(2);
const anchors=[['#vp-main','Skip to content'],['#top','Jump'],[u(1),'Source 1 English HD'],[pageURL,'Source 2 English HD'],[u(3),'Source 3 English'],[u(3),'duplicate'],[u(1).replace('duke-vs-arizona','another'),'Wrong game'],['https://foreign.invalid/stream/1/other','External']].map(([href,label])=>Object.assign(new URL(href,pageURL),{innerText:label,textContent:label,getAttribute:()=>href}));
const extractor=read('Splitcast.cs').match(/string js=@"(Array.from\(document.querySelectorAll\('a\[href\]'.*?)";/)[1];
const catalog=vm.runInNewContext(extractor,{document:{querySelectorAll:()=>anchors}});
ok(!catalog.some(r=>/Skip|Jump/.test(r.label)),'Native catalog extraction drops fragment links');
const p={g:sim.parse(game),links:[]};
const links=sim.sourcesFor(p,[{url:u(2),label:'Skip to content'},...catalog]);
ok(links.length===3,'Duplicates, unrelated games and other hosts are excluded');
ok(links[1].label==='Source 2 English HD'&&links[1].url===u(2),'Correct source number and title survive');
const retried={...p,links:[...links,{url:u(4),label:'English'}],tried:[u(3)],attempts:[1,2,3].map(i=>({url:u(i),at:1000}))};
ok(sim.nextSource(retried,3000).url===u(4),'After a manual change, an untried source beats earlier failures');
ok(sim.nextSource(retried,303000).url===u(1),'Failed sources become eligible again after five minutes');
ok(!sim.nextSource({...retried,tried:[1,2,3,4].map(u)},4000),'One retry sequence never reuses the same URL');
ok(!sim.parse('https://vipbox.gd.invalid/nhl/stream/other'),'Lookalike host rejected');
const player=read('player.js'), pix={URL,performance,document:{addEventListener(){},elementsFromPoint:()=>pix.stack},innerWidth:640,innerHeight:360,location:{pathname:'/vimpl/ice-hockey'},addEventListener(){},stack:[]};
pix.window=pix.top=pix;
const code=player.replace(/\}\)\(\)\s*$/, 'Object.assign(window,{verified,rejected,preview,isPrompt,offerFrame,providerProblem,playerProblem,choose:(el,mark)=>{selected=el;if(mark)evidence.set(el,mark)},guarded:x=>guard=x});})()');
vm.runInNewContext(code,pix);
const frame=src=>({tagName:'IFRAME',src,isConnected:true,hasAttribute:()=>false});
ok(pix.rejected(frame('https://openorder.pro/graphics')),'Known download ad rejected');
ok(pix.rejected(frame('https://b.unlimitedadblocker.pro/offer')),'Known ad subdomain rejected');
ok(!pix.rejected(frame('https://notopenorder.pro/live'))&&!pix.rejected(frame('https://test.invalid/openorder.pro')),'Unrelated players and similar names allowed');
ok(pix.isPrompt('Please install Opera GX to unlock the content'),'Install prompt recognized');
ok(pix.isPrompt('Too many ads on your PC? Here is how to block them in Edge'),'Edge promotion recognized');
ok(pix.rejected(frame('https://vaguish.reinatwitted.qpon/x')),'Redirected promotion excluded');
const noMedia={title:'Livestream — Offline',querySelector:()=>null};
const emptyListing=vm.runInNewContext('('+section(player,'function emptyListing','function playerProblem')+')');
const countdown={body:{innerText:'Stream sources\nNo sources are listed for this event.'},querySelector:()=>null,querySelectorAll:()=>[]};
ok(emptyListing(countdown,'vipbox.gd'),'Explicit countdown on the event page is detected');
ok(!emptyListing({...countdown,querySelectorAll:()=>[new URL(u(2))]},'vipbox.gd'),'A numbered link takes priority over an empty-list message when source 1 is missing');
ok(emptyListing({...countdown,querySelectorAll:()=>[new URL('https://promo.invalid/nba/stream/1/test')]},'vipbox.gd'),'An external link alone is not a listed source');
ok(!emptyListing(countdown,'player.invalid')&&!emptyListing({...countdown,querySelector:()=>({})},'vipbox.gd'),'A player or an unrelated page is never skipped on text alone');
ok(pix.providerProblem(noMedia,'player.invalid')==='noFeed','Provider offline title recognized');
ok(pix.providerProblem({...noMedia,title:'News'},'sportsresso.com')==='news','News landing page is not a stream');
ok(!pix.providerProblem({...noMedia,title:'News'},'notsportsresso.com'),'Lookalike domains do not match');
ok(pix.providerProblem({title:'Player',querySelector:()=>({getAttribute:()=> 'Unable to play media.'})},'example.invalid')==='mediaError','Explicit media error recognized');
ok(!pix.providerProblem({...noMedia,title:'Live games and offline highlights'},'example.invalid'),'Unrelated offline text ignored');
ok(pix.offerFrame({hasAttribute:()=>true,getAttribute:()=>'<div id="trigger_mask">Explore offers at test</div>'}),'Injected offer identified');
const video={tagName:'VIDEO',isConnected:true,readyState:3,videoWidth:1280,videoHeight:720,srcObject:{},hasAttribute:()=>false};
pix.choose(video);pix.stack=[video];
ok(pix.verified(),'A visible, decoded test video is eligible');
pix.stack=[{},video];ok(!pix.verified(),'An unrelated modal over moving video prevents confirmation');
pix.guarded(pix.stack[0]);ok(pix.verified(),'The app shield does not block its own recovery');
video.srcObject=null;video.loop=true;video.duration=6;video.currentSrc='https://test.invalid/short.mp4';
ok(pix.preview(video)&&!pix.verified(),'A short looping placeholder does not count');
const f=frame('https://player.invalid/stream');pix.stack=[f];pix.choose(f);
ok(!pix.verified(),'An unconfirmed embed stays covered');
pix.choose(f,{value:'video',src:f.src,at:performance.now()});ok(pix.verified(),'Recent matching player evidence accepted');
f.src='https://player.invalid/waiting';ok(!pix.verified(),'A navigated frame loses its verification');
pix.choose(f,{value:'noFeed',src:f.src,at:performance.now()});ok(pix.playerProblem()==='noFeed'&&!pix.verified(),'Only the selected frame reports its offline state');
f.src='https://player.invalid/next';ok(!pix.playerProblem(),'Previous source error cleared after a change');
pix.choose(f,{value:'video',src:f.src,at:performance.now()-13000});ok(!pix.verified(),'Stale evidence rejected');
const begin=()=>{const seats=Array.from({length:4},(_,i)=>({g:sim.parse(game+i),state:'playing',mode:'auto',status:'player',health:'watching',verified:true,moved:0})); const q={games:seats.map(s=>s.g.url),started:100,last:0,since:0,best:0,passed:false,done:false};sim.assign(seats,q);return {q,seats}};
function feed(seats,start,end){for(let t=start;t<=end;t+=500){seats.forEach(s=>s.moved=t);sim.tickTrial(t)}}
{
 const {q,seats}=begin();feed(seats,600,20100);ok(!q.passed,'19.5 simulated seconds do not pass');feed(seats,20600,20600);ok(q.done&&q.passed&&q.best===20,'20 simulated seconds together pass');
}
{
 const {q,seats}=begin();feed(seats,600,10600);seats[2].health='paused';feed(seats,11100,11600);seats[2].health='watching';feed(seats,12100,22600);ok(!q.passed&&q.best<11,'Pausing just one player resets overlap');
}
{
 const {q,seats}=begin();seats[0].status='unverified';feed(seats,600,60600);ok(q.done&&!q.passed&&q.best===0,'Unverified pane cannot be counted by the four-game test');
}
{
 const {q,seats}=begin();feed(seats,600,20100);seats[1].verified=false;feed(seats,20600,20600);
 ok(!q.passed&&!q.since&&q.best===19.5,'Loss of verification stops the clock even if the player still reports watching');
 seats[1].verified=true;feed(seats,21100,40600);ok(!q.passed,'Restoring verification requires a new uninterrupted streak');
 feed(seats,41100,41100);ok(q.passed&&q.done,'Four verified panes can pass again after recovery');
}
{
 const {q,seats}=begin();seats.forEach(s=>{s.state='error';s.redirected=true;});sim.tickTrial(600);ok(q.done&&!q.passed&&q.best===0,'Four unavailable sources fail without claiming progress');
 ok($('#trialDetail').textContent==='VIP Box returned its home page on all screens.','Failed test explains the common provider redirect');
}
{
 const {q,seats}=begin();seats[2].state='error';seats[2].redirected=true;feed(seats,600,60600);
 ok(!q.passed&&$('#trialDetail').textContent.endsWith('on screen 3.'),'Mixed results name the screen that redirected');
}
{
 const {q,seats}=begin();
 q.auto=true;q.seen=q.games.slice();q.prompts=3;
 sim.liveCandidates=()=>Array.from({length:8},(_,i)=>sim.parse(game+i));
 seats.forEach(s=>Object.assign(s,{state:'error',verified:false,health:'offline'}));sim.tickTrial(600);
 ok(q.done&&!$('#trialNext').hidden&&$('#trialDetail').textContent.startsWith('3 prompts blocked'),'Four failures preserve the prompt count and enable another batch');
 seats[2].verified=true;ok(!sim.canAdvanceTrial(q),'Never replace a verified player with a new batch');
 seats[2].verified=false;seats[0].mode='page';ok(!sim.canAdvanceTrial(q),'Leave a manual page in place');
 seats[0].mode='auto';q.seen.push(game+5);ok(!sim.canAdvanceTrial(q),'Fewer than four untried events disable another batch');
}
{
 const {q,seats}=begin();q.auto=true;
 seats[2].g=sim.parse(game+99);sim.tickTrial(6500);
 ok(q.done&&q.changed&&!q.passed&&$('#trialNext').hidden,'Swapping a game stops the check without silently keeping the new lineup');
}
{
 const {q,seats}=begin();q.skipped=0;q.seen=q.games.slice();
 const healthy=seats[1];
 Object.assign(seats[0],{state:'error',status:'noListing',verified:false,health:'offline'});
 Object.assign(sim,{autoRetry:true,autoSwitch:true,start:i=>{seats[i].state='loading'},draw:()=>{}});
 sim.tickTrial(600);
 ok(q.skipped===0,'A manually chosen lineup never substitutes another game');
 q.auto=true;sim.autoSwitch=false;sim.tickTrial(1100);
 ok(q.skipped===0,'Disabling automatic source switching prevents substitutions');
 sim.autoSwitch=true;sim.tickTrial(1600);
 ok(q.skipped===1&&q.seen.length===5&&seats[1]===healthy&&seats[0].g.url===game+4&&q.started===100,'Skip only the empty listing and keep the deadline and working players');
 seats[0].g=seats[1].g;sim.tickTrial(2100);
 ok(q.done&&q.changed&&!q.passed,'Replacing one game with a duplicate also stops the test');
}
console.log(passed+' checks passed with simulated inputs');
