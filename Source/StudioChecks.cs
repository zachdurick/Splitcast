using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;

sealed partial class Splitcast {
    int homeBounces;
    // The entire playback path, including nested frames, stays offline.
    static string StudioPage(string uri,string original){
        const string head="<!doctype html><style>iframe{width:80vw;height:44vw}</style>";
        const string fake="<iframe title='Video player' allowfullscreen src='https://prompt.invalid/fake'></iframe>";
        const string ok="<iframe name='match' id='stream' src='https://player.invalid/embed'></iframe>";
        if(uri.EndsWith("/stream/empty-listing-test"))
            return head+"<body>Stream sources<p>No sources are listed for this event.</p></body>";
        if(uri=="https://prompt.invalid/fake")
            return "<!doctype html><body style='background:white'><h2>vipbox.gd</h2>Please install <b>Opera GX</b> to unlock the content.<button onclick='top.postMessage(12345,\"*\")'>PROCEED</button></body>";
        if(uri.EndsWith("/stream/guard-test"))
            return head+"<a href='/nba/stream/1/guard-test'>Alternate</a><a href='/nba/stream/1/other'>Wrong</a>"+fake;
        if(uri.EndsWith("/stream/1/guard-test"))return head+ok;
        if(uri.EndsWith("/stream/sibling-test"))
            return head+"<script>window.clicked=false;addEventListener('message',e=>{if(e.data===12345)clicked=true})</script>"+fake+ok;
        if(uri.EndsWith("/stream/nested-test"))
            return head+"<iframe name='match' title='Video player' src='https://prompt.invalid/deep'></iframe>";
        if(uri=="https://prompt.invalid/deep")return head+"<iframe title='Video player' srcdoc='<!doctype html><body>Please install <strong>Opera GX</strong> to unlock the content.<button>PROCEED</button></body>'></iframe>";
        if(uri.EndsWith("/stream/opaque-test"))return head+"<iframe title='Video player' srcdoc='<p>Loading</p>'></iframe>";
        if(uri.EndsWith("/stream/idle-test"))return head+"<iframe title='Video player' name='match' src='https://player.invalid/idle'></iframe>";
        if(uri=="https://player.invalid/idle")return @"<!DOCTYPE html>
          <div id='media' class='jwplayer jw-state-idle'>
          <video playsinline style='width:92vw;height:52vw'></video>
          <button onclick='window.adClicked=true'>Play</button></div>
          <div id='trigger_mask'><button onclick='window.adClicked=true'>Explore offers at this site</button></div>
          <script>
            const host=document.getElementById('media'),vid=document.querySelector('video');
            window.adClicked=false;window.requests=0;
            window.jwplayer=id=>id!=='media'?null:{
              getContainer:()=>host,getState:()=>vid.srcObject?'playing':'idle',getPlaylistItem:()=>({title:'game'}),
              setMute:m=>{vid.muted=m},
              play:()=>{
                if(++requests===1)return Promise.reject(new Error('Needs a start request'));
                const c=document.createElement('canvas');let f=0;
                setInterval(()=>c.getContext('2d').fillRect(f++%250,0,2,2),75);
                vid.srcObject=c.captureStream(10);return vid.play();
              }
            };
          </script>";
        if(uri.EndsWith("/stream/deferred-test"))
            return head+@"<body>
              <a id='banner' href='https://promo.invalid/out'><img src='data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22700%22%20height=%2290%22/%3E'></a>
              <a id='source' href='/nba/stream/1/deferred-test'>Source 1</a>
              <video id='pending' muted style='width:80vw;height:45vw'></video><button id='play'>Start</button>
              <script>window.emptyStarts=0;const vid=document.querySelector('video'),start=vid.play.bind(vid);
                vid.play=()=>{if(!vid.srcObject)emptyStarts++;return start()};
                window.supply=()=>{const c=document.createElement('canvas');let f=0;
                  setInterval(()=>c.getContext('2d').fillRect((f++)%250,0,2,2),80);vid.srcObject=c.captureStream(10)};
              </script>";
        if(uri.EndsWith("/stream/feed-test"))return head+"<a href='/nba/stream/1/feed-test'>Alternative</a><iframe title='Video player' src='https://player.invalid/offline'></iframe>";
        if(uri=="https://player.invalid/offline")return "<!doctype html><title>Livestream — Offline</title><body>OFFLINE</body>";
        if(uri.EndsWith("/stream/1/feed-test"))return head+ok;
        if(uri.EndsWith("/stream/media-test"))return head+"<iframe title='Video player' src='https://player.invalid/problem'></iframe>";
        if(uri=="https://player.invalid/problem")return "<!doctype html><title>Player</title><body><div role='alert' aria-label='Unable to play media.'></div></body>";
        if(uri.EndsWith("/stream/clip-test"))
            return head+"<a href='/nba/stream/1/clip-test'>Source 1</a><iframe name='match' title='Video player' src='https://player.invalid/loop'></iframe>";
        if(uri=="https://player.invalid/loop"){
            return Resource("video.html")+@"<script>
              const chunks=[],rec=new MediaRecorder(test.captureStream(15),{mimeType:'video/webm'});
              rec.ondataavailable=e=>chunks.push(e.data);
              rec.onstop=()=>{vid.loop=true;vid.srcObject=null;vid.src=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));vid.play().catch(()=>{});};
              rec.start();setTimeout(()=>rec.stop(),780);
            </script>";
        }
        if(uri.EndsWith("/stream/buffer-test"))return head+"<iframe title='Video player' name='match' src='https://player.invalid/replay'></iframe>";
        if(uri=="https://player.invalid/replay"){
            return Resource("video.html")+@"<script>
              const chunks=[],rec=new MediaRecorder(test.captureStream(15),{mimeType:'video/webm'});
              rec.ondataavailable=e=>chunks.push(e.data);
              rec.onstop=()=>{vid.srcObject=null;vid.src=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));vid.play().catch(()=>{});};
              rec.start();setTimeout(()=>rec.stop(),7400);
            </script>";
        }
        return original;
    }
    async Task BrowserChecks(){
        var w=await NewView(true);
        try{
            w.Bounds=new Rectangle(0,0,1000,594);
            w.IsVisible=true;
            string data=@"[{""title"":""Home </script> vs Away"",""url"":""https://vipbox.gd/nba/stream/a-vs-b?secret=test""},null,null,null]";
            bool refused=false;
            try{BrowserPage(data.Replace("vipbox.gd","bad.invalid"));}catch(InvalidDataException){refused=true;}
            var page=BrowserPage(data);
            Assert(refused&&!page.Contains("Home </script>")&&!page.Contains("secret=test"),"Browser export rejects off-site addresses and safely encodes the lineup");
            var ready=new TaskCompletionSource<bool>();
            var v=w.CoreWebView2;
            v.NavigationCompleted+=(s,e)=>ready.TrySetResult(e.IsSuccess);
            v.NavigateToString(page);
            await Task.WhenAny(ready.Task,Task.Delay(8500));
            Assert(ready.Task.IsCompleted&&ready.Task.Result&&await v.ExecuteScriptAsync("seats.length===4&&document.querySelector('.pick a').href==='https://vipbox.gd/nba/stream/a-vs-b'&&lineup[0].title.includes('</script>')")=="true","Local browser grid opens with safe game links and four seats");
            await Snap("browser",v);
            var test=await v.ExecuteScriptAsync(@"(()=>{
              const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
              setInterval(()=>canvas.getContext('2d').fillRect(0,0,Math.random()*120,40),80);
              let surface='monitor',disallowed;
              Object.defineProperty(navigator,'mediaDevices',{value:{getDisplayMedia:async opt=>{
                const stream=canvas.captureStream(10),track=stream.getVideoTracks()[0];
                track.getSettings=()=>({displaySurface:surface});
                if(surface==='monitor')disallowed=track;
                return stream;
              }}});
              window.checked='waiting';
              (async()=>{
                await share(seats[0]);
                if(seats[0].stream||disallowed.readyState!=='ended'){checked='monitor';return}
                surface='browser';
                for(const seat of seats)await share(seat);
                const a=seats[0];edit(a);if(editing!==a){checked='crop';return}
                const r=a.view.getBoundingClientRect(),t=a.rect;
                const coord=(x,y)=>({clientX:r.x+t.x+x*t.width,clientY:r.y+t.y+y*t.height});
                a.anchor=point(a,coord(.75,.75));a.view.onpointerup(coord(.25,.25));
                if(Math.abs(a.crop.w-.5)>.01||Math.abs(a.crop.h-.5)>.01||!a.v.style.clipPath.includes('inset')){checked='box';return}
                zoom(a);zoom(a);
                const streams=seats.map(s=>s.stream);
                if(streams.some(s=>!s)||!seats.every(s=>s.v.videoWidth>0&&!s.v.paused)){checked='media';return}
                stopAll();checked=streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))?'ok':'release';
              })().catch(e=>checked=String(e));
              return true
            })()");
            string state="";
            for(int n=0;n<80;n++){
                await Task.Delay(150);state=await v.ExecuteScriptAsync("window.checked");
                if(state!="\"waiting\"")break;
            }
            Assert(test=="true"&&state=="\"ok\"","Simulated tab chooser rejects monitor, runs four videos, crops, zooms and releases every track "+state);
        }finally{w.Close();}
    }
    async Task LiveChecks(){
        await JS("tab='live';data.live=[];data.all=[];guideList()");
        Assert(await JS("!$('#results [data-row]') && $('#countGames').textContent==='0 events'")=="true","Offline guide does not show saved games as live");
        await JS("data.live=originalLive;data.all=originalLive;tab='live';stale.clear();guide=true;layout(2);draw();window.priorSaved=JSON.stringify(remembered);openDialog('help');$('#testFour').click()");
        await Wait("trial&&trial.since>0");
        Assert(await JS("trial.auto&&count===4&&muted&&current().every(p=>p.moved>trial.started)&&JSON.stringify(remembered)===priorSaved")=="true","Four-screen test starts muted and preserves saved lineup");
        Assert(Array.TrueForAll(players,p=>p!=null&&p.web.IsMuted&&p.controller.IsVisible),"All four test panes are visible and muted");
        Assert(Array.TrueForAll(layers,l=>l!=null&&l.Visible&&l.Region==null),"All four verified players are unclipped");
        await players[0].web.ExecuteScriptAsync(@"(()=>{
            const dlg=document.createElement('dialog');dlg.id='overlay';
            dlg.innerHTML='Please install <b>Opera GX</b> to unlock the content. <button>PROCEED</button>';
            window.clicked=false;dlg.querySelector('button').onclick=()=>window.clicked=true;
            document.body.append(dlg);dlg.showModal();
        })()");
        await Task.Delay(2200);
        var overlay=await players[0].web.ExecuteScriptAsync("[window.clicked,document.querySelector('#overlay').open,__splitVerified()]");
        Assert(overlay=="[false,false,true]","Close a late install dialog above a playing video without pressing Proceed "+overlay);
        var layer=await players[0].web.ExecuteScriptAsync(@"(()=>{
          const ad=document.createElement('iframe');ad.id='promo';
          ad.style.cssText='position:fixed;inset:0;z-index:2147483647;width:100%;height:100%;display:block!important';
          ad.srcdoc='<body><div id=trigger_mask><h2>Explore offers at Test</h2><button onclick=parent.clicked=true>Allow</button></div>';
          document.documentElement.append(ad);
        })()");
        await Task.Delay(520);
        layer=await players[0].web.ExecuteScriptAsync(@"(()=>{
          const ad=document.querySelector('#promo');
          return [ad.inert,ad.clientWidth===0,window.clicked,document.elementFromPoint(innerWidth/2,innerHeight/2).id,__splitVerified()];
        })()");
        Assert(layer=="[true,true,false,\"player\",true]","Hide late HTML-level Allow overlay, leave the actual player visible and click nothing "+layer);
        await frames[players[1].web].ExecuteScriptAsync("document.querySelector('video').pause()");
        await Wait("seats[1].health==='paused'&&trial.since===0");
        Assert(await JS("!trial.passed")=="true","Paused screen interrupts the simultaneous playback check");
        await frames[players[1].web].ExecuteScriptAsync("document.querySelector('video').play()");
        await Wait("trial.since>0");
        await Task.Delay(21000);
        await Wait("trial.done");
        await Snap("four-check");
        Assert(await JS("trial.passed&&trial.best>=20")=="true","Measure at least 20 consecutive seconds of four advancing decoded videos");
        await JS("target=1;choose({...data.live[0],url:'https://vipbox.gd/nba/stream/deferred-test'})");
        Assert(await JS("trial.changed&&!trial.passed&&$('#trialNext').hidden&&JSON.stringify(remembered)===priorSaved")=="true","Editing an automatic lineup invalidates its old result and keeps the saved lineup intact");
        await Wait("seats[1].state==='playing'&&seats[1].status==='player'");
        var pending=players[1].web;
        var before=await pending.ExecuteScriptAsync(@"[!__splitVerified(),emptyStarts===0,!vid.controls,!vid.hasAttribute('data-sc-view'),getComputedStyle(document.querySelector('#play')).visibility==='visible',getComputedStyle(document.querySelector('#banner')).display==='none',getComputedStyle(document.querySelector('#source')).display!=='none']");
        Assert(before=="[true,true,true,true,true,true,true]","Keep controls intact, filter the banner and avoid starting a video without a source "+before);
        await pending.ExecuteScriptAsync("supply()");
        await Wait("seats[1].verified&&seats[1].health==='watching'");
        Assert(await pending.ExecuteScriptAsync("vid.controls&&vid.hasAttribute('data-sc-view')&&vid.readyState>=2")=="true","A delayed video is fitted after its first picture decodes");
        await JS("$('#trialClose').click()");
        Assert(await JS("!trial&&count===2&&guide&&!active()&&JSON.stringify(remembered)===priorSaved")=="true","End an automatic test without overwriting the user's lineup");
        await JS(@"window.freshGuide=data.live;
          data.live=Array.from({length:8},(_,i)=>parse('https://vipbox.gd/nba/stream/round-'+i));
          beginTrial();window.testBatch=trial.games.slice();
          current().forEach(p=>p.state='error');trial.prompts=3;tickTrial()");
        Assert(await JS("!$('#trialNext').hidden&&$('#trialDetail').textContent.includes('3 prompts blocked')")=="true","Show blocked prompt count and offer another group after four failed sources");
        await JS("$('#trialNext').click()");
        Assert(await JS("trial.auto&&trial.seen.length===8&&trial.games.every(g=>!testBatch.includes(g))&&muted")=="true","Try next four skips every game from the previous round");
        await JS("$('#trialClose').click();data.live=freshGuide;draw()");
        Assert(await JS("count===2&&guide&&!active()&&JSON.stringify(remembered)===priorSaved")=="true","A second automatic test also restores the original layout");
        await JS(@"data.live=[parse('https://vipbox.gd/nba/stream/empty-listing-test'),...freshGuide];beginTrial()");
        await Wait("trial&&seats[0].status==='noListing'&&seats[1].health==='watching'");
        var continuing=players[1];
        await Wait("trial&&trial.skipped===1&&trial.since>0");
        Assert(continuing==players[1]&&await JS("trial.seen.length===5&&trial.games.every(g=>!g.includes('empty-listing-test'))&&muted&&JSON.stringify(remembered)===priorSaved")=="true","A countdown with no sources is replaced without restarting a working screen or changing Restore");
        await JS("endTrial(false);data.live=freshGuide;draw()");
        await JS("layout(4);choose(data.live[0]);choose(data.live[1]);choose({...data.live[2],url:'https://vipbox.gd/nba/stream/ended'});choose({...data.live[3],url:'https://vipbox.gd/nhl/stream/ended'})");
        await Wait("seats[0].health==='watching'&&seats[1].health==='watching'&&seats[2].state==='error'&&seats[3].state==='error'");
        var one=players[0];var two=players[1];
        Assert(await JS("!$('#retryAll').hidden")=="true","Offer batch retry when two games fail");
        await JS("window.oldTestLoad=seats[2].load;$('#retryAll').click()");
        await Wait("seats[2].load>oldTestLoad&&seats[2].state==='error'&&seats[3].state==='error'");
        Assert(players[0]==one&&players[1]==two,"Batch retry leaves healthy games untouched");
        await JS("window.wasOffline=seats[2].load;beginTrial()");
        await Wait("trial&&!trial.auto&&seats[2].load>wasOffline&&seats[2].state==='error'&&seats[3].state==='error'");
        Assert(players[0]==one&&players[1]==two&&await JS("!trial.passed&&!trial.done")=="true","Test reopens the failed games and keeps the healthy pair");
        await JS("endTrial(true)");
        await JS("sound(0);draw();autoRetry=false");
        await one.web.ExecuteScriptAsync("document.querySelector('#player').srcdoc='<body><h1>Waiting</h1></body>'");
        await Task.Delay(2850);
        Assert(one.web.IsMuted && await one.web.ExecuteScriptAsync("!__splitVerified()&&document.elementFromPoint(innerWidth/2,innerHeight/2).tagName==='DIV'")=="true","Re-cover and mute an iframe when a verified video turns into a blank page");
        Assert(layers[0].Region!=null&&!layers[0].Region.IsVisible(5,5)&&layers[1].Region==null,"Loss of video clips only that native surface");
        await JS("autoRetry=true;current().forEach((p,i)=>drop(i));draw()");
    }
    async Task StudioChecks(){
        ClientSize=new Size(1350,780);
        await JS(@"current().forEach((p,i)=>drop(i));count=2;slots.splice(0,4,0,1,2,3);
          dashboards=[];smartOn=mixerOpen=syncOpen=muted=false;autoRetry=autoSwitch=true;guide=true;
          tab='live';pref.hide=false;audio=-1;focus=target=-1;patterns[2]='across';draw();
          window.trialGame=name=>parse('https://vipbox.gd/nba/stream/'+name+'-test');
          choose(trialGame('guard'));choose(trialGame('sibling'))");
        await Wait("current().every(p=>p.health==='watching')");
        Assert(await JS("seats[0].retries.length===1 && seats[0].g.url.endsWith('/stream/1/guard-test')")=="true","Skip an Opera GX install prompt and switch to the same game");
        Assert(await players[1].web.ExecuteScriptAsync("!window.clicked&&document.querySelector('[data-sc-view]').id==='stream'")=="true","Choose real sibling video instead of an install prompt without clicking Proceed");
        var stable=players[1];
        await JS("drop(0);choose(trialGame('idle'))");
        await Wait("seats[0].state==='playing'&&seats[0].status==='player'&&!seats[0].verified&&!$('[data-seat=\"0\"] .kick').hidden");
        await Task.Delay(2200);
        var idle=players[0];
        Assert(await frames[idle.web].ExecuteScriptAsync("document.getElementById('trigger_mask').inert && !document.getElementById('trigger_mask').getClientRects().length && !adClicked")=="true","An inert hidden promotion cannot block player startup and receives no click");
        Assert(await frames[idle.web].ExecuteScriptAsync("requests===1&&!adClicked&&!vid.srcObject")=="true"&&idle.web.IsMuted&&layers[0].Region!=null,"An idle SDK receives one muted start request and stays covered if it rejects");
        await JS("$('[data-seat=\"0\"] .kick').click()");
        await Wait("seats[0].verified&&seats[0].health==='watching'");
        Assert(await frames[idle.web].ExecuteScriptAsync("requests===2&&!adClicked&&vid.currentTime>0")=="true"&&players[0]==idle&&players[1]==stable,"Grid Play starts the selected child player without clicking any page controls or reloading another game");
        await JS("drop(0);choose(trialGame('feed'))");
        await Wait("seats[0].status==='noFeed'");
        Assert(layers[0].Region!=null&&players[0].web.IsMuted,"Offline provider frame stays covered and silent");
        await Wait("seats[0].g.url.endsWith('/stream/1/feed-test')&&seats[0].health==='watching'");
        Assert(players[1]==stable,"An offline report switches only the failed screen to a same-event alternative");
        await JS("drop(0);choose(trialGame('media'))");
        await Wait("seats[0].state==='error'");
        Assert(players[1]==stable&&await JS("seats[0].error.includes('could not load the video')")=="true","Player error without an alternative is explained");
        await JS("drop(0);choose(trialGame('nested'))");
        await Wait("seats[0].state==='error'");
        Assert(await JS("seats[0].error.includes('install prompt blocked')")=="true" && players[1]==stable,"Nested prompt with no other source shows local recovery and keeps the other video");
        await Snap("blocked");
        await JS("document.querySelector('[data-act=newGame]').click()");
        Assert(await JS("guide&&target===0&&seats[1].health==='watching'")=="true","Recovery guide targets only the blocked pane");
        await JS("drop(0);choose(trialGame('bounce'))");
        await Wait("seats[0].health==='watching'");
        Assert(homeBounces==2&&players[1]==stable&&await JS("seats[0].retries.length===1")=="true","Recover a temporary home-page redirect without navigating to the home page");
        await JS("drop(0);choose(trialGame('clip'))");
        await Wait("seats[0].status==='preview'");
        Assert(players[0].web.IsMuted&&await players[0].web.ExecuteScriptAsync("!__splitVerified()&&__splitPulse()===0&&document.elementFromPoint(innerWidth/2,innerHeight/2).tagName==='DIV'")=="true","A looping clip is covered, muted and excluded from playback totals");
        await Wait("seats[0].g.url.endsWith('/stream/1/clip-test')&&seats[0].health==='watching'");
        Assert(players[1]==stable,"Switch a short looping clip to a listed same-game source and leave the neighbor alone");
        await JS("drop(0);choose(trialGame('opaque'))");
        await Wait("seats[0].status==='player'");
        Assert(await players[0].web.ExecuteScriptAsync("document.elementFromPoint(innerWidth/2,innerHeight/2).tagName==='DIV'")=="true","Unverified image-only frame is shielded by default");
        await players[0].web.ExecuteScriptAsync(@"(()=>{
          const a=document.createElement('dialog');a.textContent='70% OFF';
          a.style.cssText='position:fixed;inset:0;width:100vw;height:100vh';
          document.documentElement.append(a);a.showModal();
        })()");
        await Task.Delay(500);
        Assert(await players[0].web.ExecuteScriptAsync("document.querySelector('dialog').open")=="true"&&layers[0].Region!=null&&!layers[0].Region.IsVisible(10,10)&&!layers[0].Region.IsVisible(boxes[0].Width/2,boxes[0].Height/2)&&layers[1].Region==null,"A top-layer promotion above the HTML shield stays behind the native clip");
        Assert(await JS("!!document.querySelector('[data-seat=\"0\"] .waitingVideo button[data-act=sources]')")=="true","The shell offers a source choice without exposing the page");
        await JS("drop(0);drop(1);choose(trialGame('buffer'));choose(testGame);$('#sync').click()");
        await Wait("current().every(p=>p.health==='watching') && seats[1].timing==='live'");
        await JS("document.querySelectorAll('[data-clock]')[1].querySelector('button').click()");
        await Wait("seats[1].timing==='held'");
        Assert(await frames[players[1].web].ExecuteScriptAsync("document.querySelector('video').paused")=="true","A timed hold pauses the selected live player");
        await Wait("seats[1].health==='watching'&&seats[1].timing==='live'");
        Assert(await JS("seats[1].retries.length===0")=="true","A timed hold resumes without triggering freeze recovery");
        await Wait("seats[0].timing==='seek:0'");
        await Snap("timing");
        await frames[players[0].web].ExecuteScriptAsync("vid.pause();vid.currentTime=4");
        await Wait("seats[0].health==='paused'");
        await JS("document.querySelector('[data-step=\"1\"]').click()");
        await Wait("seats[0].timing==='seek:10'");
        Assert(await frames[players[0].web].ExecuteScriptAsync("Math.abs(vid.currentTime-3)<0.12&&vid.paused")=="true","Delay the selected seekable video by one second while retaining pause");
        await JS("document.querySelector('[data-step=\"5\"]').click()");
        await Wait("seats[0].timing.startsWith('limit:')");
        Assert(await frames[players[0].web].ExecuteScriptAsync("vid.currentTime<.12")=="true","Clamp requested delay to actual buffered range");
        await JS("document.querySelector('[data-step=reset]').click()");
        await Wait("seats[0].timing==='seek:0'");
        Assert(await frames[players[0].web].ExecuteScriptAsync("Math.abs(vid.currentTime-4)<.12")=="true","Reset the added delay");
        // The seek test used a short recording. Switch back to the ongoing
        // feed so its end cannot race the subsequent layout assertions.
        await frames[players[0].web].ExecuteScriptAsync("vid.srcObject=test.captureStream(15);vid.play().catch(()=>{})");
        await Wait("seats[0].timing==='live'&&seats[0].health==='watching'");
        await JS("$('#syncClose').click();sound(0);draw();receiveScores({league:'nba',events:[flagClose]});paintScores();$('#smart').click()");
        await Wait("smartLead===1");
        await Task.Delay(270);
        var baseOne=players[0];var baseTwo=players[1];
        Assert(boxes[1].Width>boxes[0].Width*1.35&&!players[0].web.IsMuted&&players[1].web.IsMuted,"Close game expands in two-player view without audio changes");
        await Snap("smart");
        await JS("pref.hide=true;paintScores()");
        Assert(await JS("smartLead===-1 && patterns[2]==='across'")=="true","Hiding scores cancels promotion and restores layout");
        await JS("pref.hide=false;receiveScores({league:'nba',events:null});paintScores()");
        Assert(await JS("smartLead===-1")=="true","Stale score cannot trigger Smart");
        await JS("receiveScores({league:'nba',events:[flagClose]});paintScores();zoom(0)");
        Assert(await JS("focus===0&&smartLead===-1")=="true","Manual zoom has priority");
        await JS("zoom(0);receiveScores({league:'nba',events:[{...flagClose,state:'post'}]});paintScores()");
        Assert(await JS("smartLead===-1")=="true" && baseOne==players[0] && baseTwo==players[1],"A final returns both players to their original layout without reload");
        await JS(@"layout(4);patterns[4]='grid';choose(presets[0]);choose(presets[1]);receiveScores({league:'nba',events:[flagClose]});paintScores();draw()");
        await Wait("smartLead===1&&current().every(p=>p.health==='watching')");
        Assert(await JS("visible().length===4 && slots.join('')==='0123'&&patterns[4]==='grid'")=="true"&&boxes[1].Width>boxes[2].Width*1.4,"Smart preserves all four screen identities");
        await JS("$('#sync').click()");
        ClientSize=new Size(820,496);
        await Snap("compact-studio");
        Assert(await JS("['#topline','#syncPanel','#clocks'].every(s=>$(s).scrollWidth<=$(s).clientWidth+1)&&$$('.steps').every(x=>x.scrollWidth<=x.clientWidth+1)")=="true","Compact four-screen toolbar and delay controls fit");
        for(int i=0;i<4;i++)Assert(boxes[i].Width>=46 && boxes[i].Height>=24,"Small Smart layout preserves video "+(i+1));
        ClientSize=new Size(1350,780);
        await JS(@"$('#syncClose').click();sound(0);seats[0].volume=36;draw();$('#dashboards').click();
            $('#dashName').value='Game day';$('#saveDash').requestSubmit()");
        await Wait("!dashboardPending&&dashboards.length===1");
        Assert(File.ReadAllText(Path.Combine(store,"dashboards.json")).Contains("Game day"),"Dashboard saved to a separate file");
        await JS("$('#dashName').value='Weekend';$('#includeGames').click();$('#saveDash').requestSubmit()");
        await Wait("!dashboardPending&&dashboards.length===2");
        Assert(await JS("!dashboards[1].games.some(Boolean)&&dashboards[0].games.length===4")=="true","Save a reusable layout separately from the lineup");
        await JS("document.querySelector('[data-edit]').click();$('#dashName').value='Sunday hoops';$('#saveDash').requestSubmit()");
        await Wait("!dashboardPending&&dashboards[0].name==='Sunday hoops'");
        await Snap("dashboards");
        string raw=File.ReadAllText(Path.Combine(store,"dashboards.json"));
        await JS("readDashboards("+json.Serialize(raw)+");$('#dismiss').click();swapPositions(0,1);smartOn=false;patterns[4]='top';sound(0);draw();$('#dashboards').click();document.querySelector('[data-open]').click()");
        Assert(await JS("!!$('#dashYes')&&slots[0]===1")=="true","Confirm before replacing an active lineup");
        await JS("$('#dashYes').click()");
        await Wait("!modal&&slots[0]===0&&seats[0].volume===36");
        Assert(baseOne==players[0]&&baseTwo==players[1]&&await JS("smartOn&&patterns[4]==='grid'&&isAudible(0)")=="true","Restore names, layout, volume and Smart while reusing matching players");
        await JS("$('#dashboards').click();document.querySelector('[data-delete]').click();$('#dashYes').click()");
        await Wait("!dashboardPending&&dashboards.length===1");
        Assert(await JS("dashboards[0].name==='Weekend'")=="true","Delete only the chosen dashboard");
        await JS("$('#dismiss').click();readDashboards(JSON.stringify([{name:'bad',count:3,shape:'invalid'},{name:'ok',count:2,shape:'stack',games:[{g:{url:'https://other.invalid/nba/stream/name'}}]}]))");
        Assert(await JS("dashboards.length===1&&dashboards[0].games.every(x=>x===null)")=="true","Reject malformed dashboards and unapproved event URLs");
        await JS("smartOn=false;draw();current().forEach((p,i)=>drop(i));draw()");
    }
}
