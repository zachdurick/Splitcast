using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
sealed partial class Splitcast {
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern IntPtr ChildWindowFromPointEx(IntPtr parent,Point pt,uint flags);
    const string log="verify/result.log";
    readonly System.Collections.Generic.Dictionary<CoreWebView2,CoreWebView2Frame> frames=new System.Collections.Generic.Dictionary<CoreWebView2,CoreWebView2Frame>();
    bool failSecond,failGuide;
    void LogoFixtures(CoreWebView2 w){
        var marks=new System.Collections.Generic.Dictionary<string,string>();
        foreach(string source in new[]{"verify/sample-marks.json","verify/extra-marks.json"}){
            if(File.Exists(source))foreach(var row in json.Deserialize<System.Collections.Generic.Dictionary<string,string>>(File.ReadAllText(source)))marks[row.Key]=row.Value;
        }
        w.AddWebResourceRequestedFilter("https://a.espncdn.com/*",CoreWebView2WebResourceContext.Image);
        w.WebResourceRequested+=(s,e)=>{
            var stream=new MemoryStream();
            if(e.Request.Uri.Contains("/test/")){
                using(var img=Icon.ToBitmap())img.Save(stream,System.Drawing.Imaging.ImageFormat.Png);
            }else if(marks.ContainsKey(e.Request.Uri)){
                stream=new MemoryStream(Convert.FromBase64String(marks[e.Request.Uri]));
            }else{
                e.Response=environment.CreateWebResourceResponse(stream,404,"Unavailable","Content-Type: text/plain");return;
            }
            stream.Position=0;
            e.Response=environment.CreateWebResourceResponse(stream,200,"OK","Content-Type: image/png");
        };
    }
    System.Collections.Generic.List<object> FixtureScores(string key){
        if(key!="nba" && key!="nhl" && key!="nfl" && key!="mlb" && key!="epl" && key!="cfb")
            return ParseScores("{\"events\":[]}");
        string state=key=="nfl"||key=="cfb"?"pre":key=="mlb"?"post":"in";
        string[] pair=key=="nba"?new[]{"Portland Comets","Washington Owls"}:key=="nhl"?new[]{"Boston Tide","New York Blades"}:
            key=="epl"?new[]{"York Athletic","Southbank United"}:key=="mlb"?new[]{"Memphis Aces","Detroit Oaks"}:
            key=="cfb"?new[]{"Westlake College","Northern State"}:new[]{"Houston Arrows","Chicago Wolves"};
        int[] points=key=="nba"?new[]{96,98}:key=="epl"?new[]{1,0}:key=="nhl"?new[]{3,3}:new[]{4,6};
        var sides=new System.Collections.Generic.List<object>();
        for(int i=0;i<2;i++){
            string n=pair[i];
            var parts=n.Split(' ');
            sides.Add(new{team=new {displayName=n,shortDisplayName=parts[parts.Length-1],abbreviation=n.Substring(0,3).ToUpper(),
               logo="https://a.espncdn.com/i/teamlogos/test/500/side.png"},score=points[i].ToString(),homeAway=i==0?"home":"away"});
        }
        var status=new{type=new {state=state,shortDetail=state=="post"?"Final":key=="epl"?"72'":key=="nhl"?"5:40 - 3rd":"6:10 - 4th"},
                      clock=key=="epl"?4320:370,displayClock="6:10",period=key=="nhl"?3:4};
        var ev=new{id="123456",date=DateTime.UtcNow.AddHours(state=="pre"?3:-1).ToString("o"),
                   competitions=new[]{new{status=status,competitors=sides}}};
        return ParseScores(json.Serialize(new{events=new[]{ev}}));
    }
    void Fixtures(CoreWebView2 w,string page){
        w.FrameCreated+=(s,a)=>{if(a.Frame.Name=="match")frames[w]=a.Frame;};
        w.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        w.WebResourceRequested+=(s,a)=>{
            if(a.Request.Uri.EndsWith("/stream/bounce-test")&&System.Threading.Interlocked.Increment(ref homeBounces)==1){
                a.Response=environment.CreateWebResourceResponse(new MemoryStream(),302,"Found","Location: https://vipbox.gd/\r\nCache-Control: no-store\r\n");
                return;
            }
            string body=a.ResourceContext==CoreWebView2WebResourceContext.Document ? Resource(page):"";
            if(a.Request.Uri=="https://player.invalid/embed")body=Resource("video.html");
            if(page=="fixture.html")body=StudioPage(a.Request.Uri,body);
            if(a.Request.Uri.EndsWith("/stream/ended") || (failSecond && a.Request.Uri.Contains("/stream/2/")) || (failGuide && page=="listing.html")){
                a.Response=environment.CreateWebResourceResponse(new MemoryStream(System.Text.Encoding.UTF8.GetBytes("<h2>Unavailable</h2>")),404,"Not Found","Content-Type: text/html");return;
            }
            var stream=new MemoryStream(System.Text.Encoding.UTF8.GetBytes(body));
            a.Response=environment.CreateWebResourceResponse(stream,200,"OK","Content-Type: text/html; charset=utf-8");
        };
    }
    void Assert(bool ok,string what){
        File.AppendAllText(log,(ok?"OK ":"FAIL ")+what+"\r\n");
        if(!ok)throw new Exception(what);
    }
    async Task<string> JS(string script){
        return await shell.CoreWebView2.ExecuteScriptAsync(script);
    }
    async Task Snap(string label,CoreWebView2 v=null){
        await Task.Delay(370);
        using (var f=File.Create("verify/"+label+".png"))await (v??shell.CoreWebView2).CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
    }
    async Task Wait(string js) {
        for(int j=0;j<240;j++){await Task.Delay(135); if(await JS("Boolean("+js+")")=="true")return;}
        throw new Exception("Timeout "+js+" "+await JS("JSON.stringify([current().map(p=>[p.state,p.status,p.health,p.verified,p.timing]),document.title,document.body.innerText.slice(0,500)])"));
    }
    async Task<string> CheckVideo(int i){
        string result="Frame has not loaded";
        for(int step=0;step<100;step++){
            CoreWebView2Frame frame;
            if(players[i]!=null && frames.TryGetValue(players[i].web,out frame)){
                result=await frame.ExecuteScriptAsync("(()=>{const v=document.querySelector('video');return v && [v.currentTime>0,!v.paused,v.videoWidth===480,v.clientWidth===innerWidth,location.host==='player.invalid']})()");
                if(result=="[true,true,true,true,true]")return result;
            }
            await Task.Delay(160);
        }
        return result;
    }
    async Task PickShape(string key){
        await JS("$('#variants').click();document.querySelector('[data-shape=\""+key+"\"]').click()");
        await Task.Delay(255);
    }
    async Task<int> SamplePerformance(bool low){
        await JS("setEfficiency("+(low?"true":"false")+")");
        await Task.Delay(1400);
        int initial=inspectionCount;
        var watch=System.Diagnostics.Stopwatch.StartNew();
        await Task.Delay(8300);
        int inspections=inspectionCount-initial;
        File.AppendAllText(log,(low?"Efficiency":"Standard")+" mode "+inspections+" player checks in "+watch.ElapsedMilliseconds+" ms\r\n");
        return inspections;
    }
    async Task IndependentChecks(){
        checkTimer.Stop();
        try{
            for(int i=0;i<50&&Array.Exists(players,p=>p.inspecting);i++)await Task.Delay(80);
            var start=(int[])perPlayerChecks.Clone();
            holdFirst=new TaskCompletionSource<bool>();
            for(int n=0;n<3;n++){
                Check(this,EventArgs.Empty);
                for(int i=0;i<50&&(players[1].inspecting||players[2].inspecting||players[3].inspecting);i++)await Task.Delay(80);
            }
            Assert(perPlayerChecks[0]-start[0]==1 && players[0].inspecting,"Slow player never queues duplicate health checks");
            Assert(perPlayerChecks[1]-start[1]==3 && perPlayerChecks[2]-start[2]==3 && perPlayerChecks[3]-start[3]==3,"Other three players keep reporting while one health check is blocked");
        }finally{
            if(holdFirst!=null)holdFirst.TrySetResult(true);
            holdFirst=null;checkTimer.Start();
        }
        await Task.Delay(300);
    }
    async Task NewViews(){
        await Wait("current().every(p=>p.health==='watching')");
        Assert(await JS("$$('.tile[data-health=watching] .health').every(x=>x.textContent==='Playing') && $$('.tile[data-health=watching]').length===4")=="true","All four playback indicators reflect advancing video");
        int normal=await SamplePerformance(false), low=await SamplePerformance(true);
        Assert(normal>low && low>0,"Efficiency reduces checks with four active videos");
        for(int i=0;i<4;i++){
            Assert(players[i].web.MemoryUsageTargetLevel==CoreWebView2MemoryUsageTargetLevel.Low,"Lower memory target for player "+(i+1));
            string video=await CheckVideo(i);
            Assert(video=="[true,true,true,true,true]","Screen "+(i+1)+" continues playing in efficiency mode "+video);
        }
        await JS("$('#efficiency').click()");
        await Task.Delay(260);
        Assert(checkTimer.Interval==850 && players[0].web.MemoryUsageTargetLevel==CoreWebView2MemoryUsageTargetLevel.Normal,"Restore standard monitoring and memory settings");
        var a=players[0];var b=players[3];
        await JS("$('#variants').click()");
        await Snap("layout");
        await JS("document.querySelector('[data-shape=\"left\"]').click()");
        await Task.Delay(260);
        Assert(boxes[0].Width>2*boxes[1].Width && boxes[1].Top<boxes[2].Top && boxes[2].Top<boxes[3].Top,"Four screens with three down the right");
        await Snap("lead");
        await JS(@"window.beginTestDrag=(from,to)=>{
           const el=$('[data-seat=""'+from+'""] .bar .num'),first=el.getBoundingClientRect();
           const r=$('[data-seat=""'+to+'""]').getBoundingClientRect();
           window.emitPointer=(node,name,x,y)=>node.dispatchEvent(new PointerEvent(name,{pointerId:533,bubbles:true,button:0,clientX:x,clientY:y}));
           emitPointer(el,'pointerdown',first.left+5,first.top+3);
           emitPointer(board,'pointermove',r.left+18,r.top+15);
           window.dropTest=()=>emitPointer(board,'pointerup',r.left+18,r.top+15);
        };beginTestDrag(3,0)");
        await Wait("drag?.moving && $$('.landing').length===4");
        await Snap("drag");
        await JS("dropTest()");
        await Task.Delay(240);
        Assert(players[0]==a && players[3]==b && boxes[3].Width>boxes[0].Width && !a.web.IsMuted && b.web.IsMuted,"Drop into the lead spot without reloading or transferring sound");
        await JS("beginTestDrag(0,3);key('escape');dropTest()");
        await Task.Delay(200);
        Assert(players[3].controller.IsVisible && boxes[3].Width>boxes[0].Width && await JS("drag===null")=="true","Cancel a drag and recover video surfaces");
        await JS("beginTestDrag(0,3);dropTest()");
        await PickShape("right");
        Assert(boxes[0].Left>boxes[3].Left && boxes[0].Width>boxes[3].Width,"Four screens with three down the left");
        await PickShape("top");
        Assert(boxes[0].Bottom<=boxes[1].Top && boxes[3].Left>boxes[2].Left,"Four screens with three below");
        await PickShape("grid");
        Assert(boxes[0].Top==boxes[1].Top && players[0]==a && players[3]==b,"Return to grid without replacing players");
        Assert(await JS(@"(()=>{const ok=(w,h,n)=>{const ids=Array.from({length:n},(_,i)=>i),old=patterns[n];
           try{return shapes[n].every(([key])=>{patterns[n]=key;
             const rects=gridRects(w,h,9,ids,x=>x<410?39:48);
             return rects.every(([j,x,y,s,t])=>x>=-.01&&y>=-.01&&s>0&&t>39&&x+s<=w+.01&&y+t<=h+.01&&
               rects.every(([k,u,v,a,b])=>k===j||x+s<=u||u+a<=x||y+t<=v||v+b<=y));
           });}finally{patterns[n]=old;}};
           return [[510,225],[760,360],[1024,500],[1600,870],[3440,1100]].every(([w,h])=>[2,3,4].every(n=>ok(w,h,n)))})()")=="true","Every arrangement fits five window sizes without overlap");
    }
    async Task Extras(){
        await JS("key('g');$('#mixer').click();document.querySelector('[data-tab=\"teams\"]').click();");
        await JS("$('#teamName').value='Home';$('#followForm').requestSubmit()");
        Assert(await JS("teams.includes('Home') && document.querySelectorAll('#results .row').length===1 && $('#results').textContent.includes('Home vs Away')")=="true","Favorite names match live and scheduled games once");
        await JS("followTeam('hOME');document.querySelector('[data-channel=\"1\"]').click();");
        Assert(await JS("teams.length===1")=="true","Ignore duplicate teams regardless of case");
        await JS("document.querySelectorAll('#strips input').forEach((x,i)=>{x.value=[35,62,24,87][i];x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}));})");
        await Task.Delay(550);
        Assert(!players[0].web.IsMuted && !players[1].web.IsMuted && players[2].web.IsMuted && players[3].web.IsMuted,"Mix two games, keep other channels silent");
        Assert(await JS("$('#toast').hidden||$('#toast').getBoundingClientRect().bottom<$('#mixPanel').getBoundingClientRect().top")=="true","Notifications leave mixer controls accessible");
        await Snap("teams-and-mixer");
        int[] levels={35,62,24,87};
        for(int i=0;i<4;i++){
            string actual=await frames[players[i].web].ExecuteScriptAsync("Math.round(document.querySelector('video').volume*100)");
            Assert(actual==levels[i].ToString(),"Independent media volume on screen "+(i+1)+" = "+actual);
        }
        await JS("key('m')");
        await Task.Delay(220);
        Assert(players[0].web.IsMuted && players[1].web.IsMuted,"Mute the two-game mix");
        Assert(await JS("$('#mixPanel').classList.contains('silent') && $('#mute').getAttribute('aria-pressed')==='true'")=="true","Show global mute in the mixer");
        await JS("key('m')");
        await Task.Delay(520);
        Assert(!players[0].web.IsMuted && !players[1].web.IsMuted && players[2].web.IsMuted,"Restore mix after global mute");
        for(int i=0;i<4;i++){
            string adv=await frames[players[i].web].ExecuteScriptAsync("!document.querySelector('video').paused");
            Assert(adv=="true","Video keeps playing through mixer changes "+(i+1));
        }
        await JS("document.querySelector('#strips input').dispatchEvent(new KeyboardEvent('keydown',{code:'Digit3',key:'#',shiftKey:true,bubbles:true}))");
        await Task.Delay(250);
        Assert(await JS("focus===2 && visible().length===1")=="true" && players[2].controller.IsVisible && !players[0].controller.IsVisible,"Shift and 3 enlarge the third game");
        await JS("key('zoom3')");
        await Task.Delay(225);
        Assert(await JS("focus===-1")=="true" && players[0].controller.IsVisible,"Repeat focus shortcut to return to grid");
        Assert(!players[0].web.IsMuted && !players[1].web.IsMuted && players[2].web.IsMuted,"Zoom preserves a custom mix");
        await JS("key('1');$('#mixer').click();document.querySelector('[data-tab=\"live\"]').click();");
        Assert(await JS("$('#results .row strong').textContent==='Home vs Away'")=="true","Float favorite teams to the top of the guide");
        await JS("key('g');");
        // Supply a frozen clock and frame count on a previously moving test video.
        // At the same time, deliberately pause a different player.
        await Task.Delay(2300);
        var paused=players[1];var frozen=players[2];var unaffected=players[3];
        await frames[paused.web].ExecuteScriptAsync("document.querySelector('video').pause()");
        await frames[frozen.web].ExecuteScriptAsync("(()=>{const v=document.querySelector('video'),f=v.getVideoPlaybackQuality().totalVideoFrames;Object.defineProperty(v,'currentTime',{value:v.currentTime});v.getVideoPlaybackQuality=()=>({totalVideoFrames:f});})()");
        await Wait("seats[2].retries.length===1 && seats[2].state==='playing'");
        await Wait("seats[1].health==='paused'");
        Assert(await JS("document.querySelector('[data-seat=\"1\"] .health').textContent==='Paused'")=="true","Pause is visible on the correct screen");
        Assert(players[2]!=frozen && players[3]==unaffected && players[1]==paused,"Only the frozen player reconnects");
        Assert(await frames[paused.web].ExecuteScriptAsync("document.querySelector('video').paused")=="true","An intentional pause stays paused");
        Assert(await JS("seats[2].volume===24 && seats[2].on===false")=="true","Reconnect retains volume and channel state");
        await JS("seats[2].retries=[Date.now(),Date.now()];retryFrozen(2)");
        Assert(await JS("seats[2].capped&&seats[2].retries.length===2")=="true","Reconnect attempt limit");
        await JS("openDialog('help');$('#autoRetry').click();closeDialog();retryFrozen(3)");
        Assert(await JS("!autoRetry&&seats[3].retries.length===0")=="true" && players[3]==unaffected,"Auto-retry opt out");
        await JS("openDialog('help');$('#autoRetry').click();closeDialog();seats[2].capped=false;key('1')");
        await JS("swapPositions(0,1);patterns[4]='right';draw();");
        await Task.Delay(300);
        string settings=File.ReadAllText(Path.Combine(store,"preferences.json"));
        Assert(settings.Contains("Home") && settings.Contains("stream/2/laliga-fc-futures"),"Save the team and selected numbered source");
        await JS("$('#reset').click();document.querySelector('[data-confirm]').click();remembered=null;teams=[];patterns[4]='grid';readSettings("+json.Serialize(settings)+");draw()");
        Assert(await JS("!active()&&!$('#resumeBox').hidden&&teams.includes('Home')")=="true","Previous lineup available without autoplay");
        await Snap("resume");
        await JS("$('#resume').click()");
        await Wait("count===4 && current().every(p=>p.state==='playing')");
        Assert(await JS("seats[0].g.title.includes('Pool') && seats[0].volume===62 && seats[1].volume===35 && seats[1].g.url.includes('/stream/2/') && audio===1")=="true","Restore order, layout, source, volume and audio");
        await Task.Delay(250);
        Assert(await JS("patterns[4]==='right' && remembered.shape==='right'")=="true","Lineup keeps its layout style");
        await PickShape("grid");
        // Navigation can finish before the video is verified and unmuted.
        await Wait("current().every(p=>p.health==='watching')");
        int first=boxes[0].Left<boxes[1].Left ? 0 : 1, second=1-first;
        Assert(boxes[second].Left>boxes[first].Left && players[first].web.IsMuted && !players[second].web.IsMuted &&
            players[second].web.Source.Contains("/stream/2/laliga-fc-futures"),"Restored audio follows the second displayed game");
        await JS("swapPositions(0,1);draw();document.querySelector('[data-tab=\"teams\"]').click();document.querySelector('[data-unfollow]').click();document.querySelector('[data-tab=\"live\"]').click()");
        Assert(await JS("teams.length===0")=="true","Remove a favorite team");
    }
    async Task ScoreChecks(){
        var file="verify/feedcheck.json";
        if(File.Exists(file)){
            var real=ParseScores(File.ReadAllText(file));
            Assert(real.Count==12 && json.Serialize(real).Contains("6:18 - 1st"),"Parse saved scoreboard samples across six competitions");
        }
        if(File.Exists("verify/sample-boards.json")){
            var sample=ParseScores(File.ReadAllText("verify/sample-boards.json"));
            Assert(sample.Count==12,"Decode complete feed records with additional statistics, broadcasts and links");
            await JS("window.beforeFeed=new Map(feed);feed.clear()");
            await JS("(()=>{const raw="+json.Serialize(sample)+@";
                for(const [k,items] of Object.entries({nhl:[raw[6],raw[7]],nba:[raw[0],raw[1]],nfl:[raw[2]],epl:[raw[4]]})){
                    receiveScores({league:k,events:items});
                }
                paintScores();
            })()");
            if(File.Exists("verify/sample-marks.json") && File.Exists("verify/extra-marks.json")){
                await Wait("$$('#scoreCards .emblem.loaded').length>=8");
                Assert(await JS("!!$('#scoreCards img[src$=\"/500/vgk.png\"]') && $$('#scoreCards .emblem.loaded').length>=8")=="true","Render saved club marks, including retrying a missing scoreboard image");
            }
            await Snap("feed-preview");
            await JS("feed.clear();for(const pair of beforeFeed)feed.set(...pair);paintScores()");
        }
        Assert(ParseScores("{\"events\":[null,{\"id\":\"xyz\"}]}").Count==0,"Skip unusable events safely");
        var blocked=json.Serialize(Compact(new Side{team=new Team{displayName="Test",logo="https://outside.invalid/pic.png"}}));
        Assert(!blocked.Contains("outside.invalid"),"Reject unapproved logo hosts");
        await JS(@"inbox=[];delivered={};watches={};pref={hide:false,start:true,close:true,final:false,desktop:false};bellState();
           window.originalLive=data.live;window.sampleNBA=feed.get('nba').games[0];
           window.testGame={...data.live[2],title:'Portland Comets vs Washington Owls',url:'https://vipbox.gd/nba/stream/comets-vs-owls'};
           data.live=[testGame,...data.live];paintScores()");
        await Wait("$('#scoreCards [data-watch]') && $('#scoreCards .emblem.loaded')");
        await Snap("scoreboard");
        Assert(await JS("$('#scoreCards .scoreCard').scrollHeight<=$('#scoreCards .scoreCard').clientHeight+1 && $$('#scoreCards [data-watch]').length===1")=="true","Full scorecard and matching Watch button visible");
        Assert(await JS("$('#scoreCards .matchClock.in').textContent==='6:10 - 4th' && $$('#scoreCards .side .points')[0].textContent==='98'")=="true","Score, period and clock are visible in the expected order");
        Assert(await JS("identify({...testGame,title:'Owls @ Comets'}).id===sampleNBA.id && identify({...testGame,title:'Owls @ Chargers'})===null && identify({...testGame,league:'NHL'})===null && !identify(testGame,[sampleNBA,sampleNBA])")=="true","Require both opponents and the league, support reversed order, reject ambiguous matches");
        Assert(await JS("!$('#scoreCards [data-game^=nfl] .points').textContent && $('#scoreCards [data-game^=mlb] .points.win').textContent==='6'")=="true","Upcoming games have no placeholder score and final winner is highlighted");
        await JS("$('#sportPick').value='Basketball';$('#sportPick').dispatchEvent(new Event('change'));");
        Assert(await JS("$$('#results .row').length===2 && $('#results .matchPair .points').textContent==='98'")=="true","Sport filter and live scores in the guide");
        await JS("$('#scoreCards [data-game^=nba] .markTeam').click()");
        Assert(await JS("teams.includes('Washington Owls')&&$('#results .category').textContent==='Following'")=="true","Follow a team from the scoreboard and promote it in the guide");
        await JS("$('#spoilers').click()");
        Assert(await JS("pref.hide && $$('.points').every(x=>!x.textContent)")=="true","Spoiler mode hides scores from the guide and scoreboard");
        await JS("$('#spoilers').click();$('#scoreModes [data-scope=live]').click()");
        Assert(await JS("$$('#scoreCards .scoreCard').length===3")=="true","Filter live scores");
        await JS("$('#scoreModes [data-scope=all]').click();$('#scoreCards [data-game^=nfl] .notifyGame').click();$('#scoreModes [data-scope=following]').click()");
        Assert(await JS("$$('#scoreCards .scoreCard').length===2&&inbox.length===0")=="true","Follow a single game without an alert flood");
        await JS(@"window.flagStart={...feed.get('nfl').games[0],state:'in',period:1,seconds:810,detail:'13:30 - 1st'};
           window.flagClose={...sampleNBA,seconds:110,detail:'1:50 - 4th'};
           for(let i=0;i<2;i++){receiveScores({league:'nfl',events:[flagStart]});receiveScores({league:'nba',events:[flagClose]})}");
        Assert(await JS("inbox.length===2 && $('#bell').dataset.count==='2' && inbox.some(x=>x.kind==='Game started') && inbox.some(x=>x.kind==='Close game')")=="true","Notify once each for starts and close finishes");
        await JS("$('#bell').click()");
        await Snap("alerts");
        Assert(await JS("$$('.historyItem').length===2 && inbox.every(x=>x.seen) && $('#bell').dataset.count===''")=="true","Read recent alerts and reset unread count");
        await JS("document.querySelector('[data-pref=final]').click();$('#dismiss').click();receiveScores({league:'nba',events:[{...flagClose,state:'post',detail:'Final'}]});");
        Assert(await JS("pref.final && inbox.length===3 && JSON.parse(settingsJSON()).inbox.length===3")=="true","Optional final alerts and persistent history");
        await JS("receiveScores({league:'nba',events:[sampleNBA]});receiveScores({league:'nba',events:null});paintScores();");
        Assert(await JS("!!$('#scoreCards [data-game^=nba] .matchClock.old') && !!$('#results .matchPair') && inbox.length===3")=="true","Mark stale results after provider failure without losing the guide");
        await JS("receiveScores({league:'nba',events:[sampleNBA]});boardMode='all';paintScores();");
        ClientSize=new Size(860,510);
        await Snap("compact-scores");
        Assert(await JS("$('#tabs').scrollWidth<=$('#tabs').clientWidth+1 && $('#scoreCards').scrollWidth<=$('#scoreCards').clientWidth+1 && $('#layouts').getBoundingClientRect().right<=$('.actions').getBoundingClientRect().left")=="true","Narrow scoreboard, guide and toolbar fit");
        ClientSize=new Size(1350,780);
        await JS("$('#scoreCards [data-watch]').click()");
        await Wait("seats[0].state==='playing' && !!$('.miniScore')");
        Assert(await JS("seats[0].g.title===testGame.title && $('.miniScore').textContent.includes('98')")=="true","Watch opens the matched event with scores under the video");
        var samePlayer=players[0];
        await JS("key('s');$('#railHide').click()");
        Assert(await JS("tab==='scores' && !$('.miniScore') && !$('#results .points').textContent")=="true" && samePlayer==players[0],"Browse and hide scores during playback without replacing the player");
        await JS(@"drop(0);data.live=originalLive;tab='live';sportFilter='';teams=[];inbox=[];watches={};delivered={};pref.hide=pref.final=false;
           remembered=null;bellState();paintScores();persist();draw()");
    }
    async Task Integration(){
        File.WriteAllText(log,"Splitcast checks\r\n");
        try{
            ClientSize=new Size(1350,780);
            await Wait("document.querySelectorAll('.tile').length===2");
            await Wait("data.all!==null && data.live!==null && !refreshing");
            await JS("teams=[];smartOn=false;autoRetry=autoSwitch=true;remembered=null;setEfficiency(false,false);Object.assign(patterns,{2:'auto',3:'left',4:'grid'});draw()");
            await Wait("queue.size===0&&scoreRows.length>=6");
            await BrowserChecks();
            if(Environment.GetEnvironmentVariable("SPLITCAST_CHECKS")=="tabs"){
                File.AppendAllText(log,"PASS\r\n");
                Close();return;
            }
            if(Environment.GetEnvironmentVariable("SPLITCAST_CHECKS")=="players"){
                await JS(@"window.originalLive=data.live;window.sampleNBA=feed.get('nba').games[0];
                  window.testGame={...data.live[2],title:'Portland Comets vs Washington Owls',url:'https://vipbox.gd/nba/stream/comets-vs-owls'};
                  window.flagClose={...sampleNBA,seconds:110,detail:'1:50 - 4th'};
                  data.live=[];data.all=[];tab='saved';draw()");
                ClientSize=new Size(1024,604);
                await StudioChecks();
                await LiveChecks();
                File.AppendAllText(log,"PASS\r\n");
                Close();return;
            }
            string report=await JS(@"(()=>{
  const checks={},test=(name,result)=>checks[name]=!!result;
  const base=feed.get('nba'),nba=base.games[0],nbaGuide={...data.live[2],title:'Washington Owls vs Portland Comets'};
  const sourceLive=data.live,oldSaved=saved,oldAll=data.all;
  test('Empty scoreboard has no hidden active mixer', $('#mixer').disabled);
  const card=$('#scoreCards [data-game^=nba] .markTeam');card.focus();
  $('#query').value='owls';guideList();
  test('Searching the guide leaves scoreboard controls intact',card.isConnected);
  $('#query').value='';guideList();
  sportFilter='Basketball';$('#query').value='no such team';guideList();
  test('An empty search retains the selected sport',sportFilter==='Basketball'&&$('#sportPick').value==='Basketball');
  sportFilter='';$('#query').value='';guideList();
  const followed=teams;
  teams=['Owls'];liveBaseline=new Set();data.live=[{...nbaGuide,title:'Washington Owls vs Another Team'}];
  queue.add('nba');checkGuideStarts();receiveScores({league:'nba',events:base.games});paintScores();
  test('New unmatched listing survives overlapping score refresh',inbox.some(i=>i.kind==='Game listed'));
  delivered={};inbox=[];teams=followed;liveBaseline=null;
  data.live=[nbaGuide];data.all=[];
  const completed={...nba,id:'99888',uid:'nba-99888',state:'post',date:Date.now()-80000000};
  feed.set('nba',{...base,games:[completed,nba]});paintScores();
  test('Live rematch maps to the current game',streams.get(nba.uid)===nbaGuide&&!streams.has(completed.uid));
  const otherGame={...nba,id:'777',uid:'nba-777',state:'pre',date:Date.now()+72000000};
  feed.set('nba',{...base,games:[otherGame,nba]});paintScores();
  test('Live game beats tomorrow’s rematch',streams.get(nba.uid)===nbaGuide&&!streams.has(otherGame.uid));
  const ppd={...nba,state:'pre',code:'STATUS_POSTPONED',detail:'Postponed'};
  data.live=[];data.all=[nbaGuide];feed.set('nba',{...base,games:[ppd]});paintScores();
  test('Postponed game does not offer Watch',!streams.has(nba.uid));
  const near={...nba,state:'pre',date:Date.now()+3600000};
  data.live=sourceLive;data.all=oldAll;
  feed.set('nba',{...base,games:[near]});inbox=[];teams=['Owls'];
  receiveScores({league:'nba',events:[]});
  receiveScores({league:'nba',events:[nba]});
  test('Brief empty score response does not lose a start alert',inbox.some(i=>i.kind==='Game started'));
  teams=[];inbox=[];delivered={};
  feed.set('nba',{...base,failed:true});scoreFilter='nba';boardMode='live';paintScores();
  test('Live count agrees with stale results',!$('#scoreCards .scoreCard')&&$('#scoreCards').textContent.includes('unavailable'));
  test('Failed league is marked offline on its own scoreboard',/offline|unavailable/i.test($('#boardSync').textContent));
  feed.set('nba',base);scoreFilter='';boardMode='following';tab='scores';sportFilter='wnba';paintScores();
  test('Empty scores sidebar does not inherit Following filter',!$('#results').textContent.includes('Follow a team'));
  boardMode='all';tab='live';sportFilter='';paintScores();
  const ab={...nba,state:'pre',code:'STATUS_CANCELED'};watches={[nba.uid]:nba.date};pref.final=true;
  notifyScores({games:[nba]},[{...ab,state:'post'}]);
  test('Canceled event never announces a final score',!inbox.some(x=>x.kind==='Final'));
  inbox=[];delivered={};watches={};pref.final=false;
  const trial={...nba,uid:'nba-0',id:'0',state:'in'};const gameArray=[{...trial,state:'pre'}];watches={[trial.uid]:trial.date};
  notifyScores({games:gameArray},[{...trial,period:4,seconds:2}]);
  test('A late first update sends one relevant alert per game',inbox.length===1);
  watches={};inbox=[];delivered={};teams=[];bellState();$('#toast').hidden=true;data.live=sourceLive;data.all=oldAll;saved=oldSaved;
  clearTimeout(scorePaint);paintScores();draw();
  return checks;
})()");
            var results=json.Deserialize<System.Collections.Generic.Dictionary<string,bool>>(report);
            Assert(results!=null&&results.Count>=12,"Regression cases completed");
            foreach(var result in results)Assert(result.Value,result.Key);
            await JS("key('f')");
            await Task.Delay(450);
            Assert(fullscreen && await JS("!$('#scoresHome').hidden && $('#scoreCards').clientHeight>100 && !$('#board').clientWidth")=="true","Theater from the opening scoreboard keeps scores on screen");
            await JS("key('escape')");
            await Task.Delay(350);
            await ScoreChecks();
            Assert(await JS("data.live[2].title==='Home vs Away' && data.live[3].title==='East vs West' && data.live[3].league==='NHL'")=="true","Read both opponents from split labels without logo initials");
            await Snap("opening");
            File.AppendAllText(log,await JS("JSON.stringify(data.live)")+"\r\n");
            Assert(await JS("data.live.length===4&&data.live[0].title==='LALIGA FC Futures'")=="true","Read game guide, reject duplicates and off-site listings");
            Assert(Valid("https://vipbox.gd/la-liga/stream/laliga-fc-futures")&&!Valid("https://vipbox.gd.attacker.invalid/stream/test")&&!Same("https://other.invalid","https://vipbox.gd"),"Validate events and navigation");
            await JS("document.querySelector('[data-row=\"2\"] .pin').click()");
            await Wait("bookmarkBackup===null");
            string savePath=Path.Combine(store,"favorites.json");
            Assert(File.Exists(savePath) && File.ReadAllText(savePath).Contains("home-vs-away"),"Bookmark saved to the isolated test profile");
            await JS("document.querySelector('[data-row=\"2\"] .pin').click()");
            await Wait("bookmarkBackup===null");
            Assert(!File.ReadAllText(savePath).Contains("home-vs-away"),"Unbookmark updates the saved list");
            await JS("document.querySelector('[data-tab=\"saved\"]').click();$('#savedBatch').click();document.querySelector('[data-tab=\"live\"]').click();");
            Assert(await JS("seats[0].g.title==='LALIGA FC Futures' && seats[1].g.title.includes('Pool')")=="true","Launch both original examples from Saved");
            await Wait("seats[0].state==='playing' && seats[1].state==='playing'");
            await Wait("current().every(p=>p.health==='watching')");
            await Snap("dual");
            await Snap("cropped",players[0].web);
            Assert(players[1].web.IsMuted && !players[0].web.IsMuted,"Single audio channel");
            Assert(players[0].controller.IsVisible && players[1].controller.IsVisible && !boxes[0].IntersectsWith(boxes[1]),"Separate visible panes");
            var background=ChildWindowFromPointEx(Handle,new Point(12,12),1);
            var left=ChildWindowFromPointEx(Handle,new Point(boxes[0].Left+12,boxes[0].Top+12),1);
            var right=ChildWindowFromPointEx(Handle,new Point(boxes[1].Left+12,boxes[1].Top+12),1);
            File.AppendAllText(log,"Windows "+background+" "+left+" "+right+" / "+layers[0].Handle+" "+layers[1].Handle+"\r\n");
            Assert(left==layers[0].Handle && right==layers[1].Handle,"Player surfaces are above the app background");
            await PickShape("stack");
            Assert(boxes[0].Bottom<boxes[1].Top,"Stack two panes");
            await PickShape("auto");
            string fit="document.querySelector('[data-sc-view]')?.id==='player'&&document.querySelector('#player').clientWidth===innerWidth";
            Assert(await players[0].web.ExecuteScriptAsync(fit)=="true","Fit embedded player and skip ad frame");
            Assert(await players[0].web.ExecuteScriptAsync("document.querySelector('iframe[title=adframe]').contentWindow.requests===0")=="true","Do not direct playback requests into the ad frame");
            await JS("key('2')");
            await Task.Delay(250);
            Assert(!players[1].web.IsMuted && players[0].web.IsMuted,"Audio handoff");
            await JS("key('m')");
            await Task.Delay(180);
            Assert(players[1].web.IsMuted && players[0].web.IsMuted,"Mute all");
            await JS("key('1');document.querySelector('[data-seat=\"0\"] [data-act=\"mode\"]').click()");
            await Task.Delay(240);
            Assert(await players[0].web.ExecuteScriptAsync("window.__splitState==='page' && !document.querySelector('[data-sc-view]')")=="true","Page mode");
            await JS("document.querySelector('[data-seat=\"0\"] [data-act=\"pick\"]').click()");
            await Task.Delay(180);
            Assert(await players[0].web.ExecuteScriptAsync("window.__splitState==='pick'")=="true","Frame picker");
            await players[0].web.ExecuteScriptAsync("document.querySelector('#player').scrollIntoView();document.documentElement.lastElementChild.dispatchEvent(new MouseEvent('click',{clientX:50,clientY:50,bubbles:true}));");
            await Task.Delay(200);
            Assert(await players[0].web.ExecuteScriptAsync(fit)=="true","Manual fit");
            await Wait("seats[0].mode==='auto' && seats[0].status==='player'");
            Assert(await JS("!document.querySelector('[data-seat=\"0\"] [data-act=\"pick\"]').classList.contains('active')")=="true","Exit manual pick mode even on a quick selection");
            Assert(SameGame("https://vipbox.gd/la-liga/stream/2/laliga-fc-futures",players[0].url) && !SameGame("https://vipbox.gd/la-liga/stream/2/other",players[0].url),"Allow only relevant source links");
            await players[0].web.ExecuteScriptAsync("window.open('https://example.invalid/ad');location.href='https://example.invalid/ad';");
            await Task.Delay(450);
            Assert(players[0]!=null && SameGame(players[0].web.Source,players[0].url),"Block ad redirect");
            await JS("document.querySelector('[data-seat=\"0\"] [data-act=\"sources\"]').click()");
            await Wait("document.querySelectorAll('button[data-src]').length===3");
            await JS("document.querySelector('[data-src=\"1\"]').click()");
            await Wait("seats[0].state==='playing' && seats[0].g.url.includes('/stream/2/')");
            Assert(players[0].web.Source.Contains("/stream/2/"),"Source menu switches players");
            await Wait("seats[0].links.some(x=>x.url.includes('/stream/2/'))");
            Assert(await JS("seats[0].links.find(x=>x.url.includes('/stream/2/')).label==='Source 2 English' && !seats[0].links.some(x=>x.label.includes('Skip to'))")=="true","A page shortcut never replaces the numbered source in the menu");
            Assert(AdFrame("https://media.openorder.pro/offer")&&AdFrame("https://openorder.pro/x")&&!AdFrame("https://player.invalid/openorder.pro")&&!AdFrame("https://notopenorder.pro/"),"Match only the observed ad frame domains and their subdomains");
            await JS("layout(3);choose(data.live[2])");
            await Wait("seats[2].state==='playing'");
            Assert(boxes[0].Width>1.8*boxes[1].Width && boxes[2].Width>0,"Three-screen feature layout");
            await PickShape("right");
            Assert(boxes[0].Left>boxes[1].Left,"Three-screen lead right");
            await PickShape("left");
            ClientSize=new Size(1024,604);
            await Task.Delay(360);
            Assert(await JS("Array.from(document.querySelectorAll('.bar')).every(b=>b.scrollWidth<=b.clientWidth+1)")=="true","Narrow three-screen controls fit");
            ClientSize=new Size(1350,780);
            await JS("layout(4);choose(data.live[3])");
            await Wait("seats[3].state==='playing'");
            await Task.Delay(1400);
            for(int i=0;i<4;i++){
                for(int j=0;j<i;j++)Assert(!boxes[i].IntersectsWith(boxes[j]),"No overlap "+i+" / "+j);
                string video=await CheckVideo(i);
                Assert(video=="[true,true,true,true,true]","Cross-origin video advancing and filling pane "+(i+1)+" "+video);
            }
            await IndependentChecks();await NewViews();
            await Extras();
            await JS("key('f')");
            await Task.Delay(650);
            Assert(fullscreen && boxes[0].Width>ClientSize.Width*.35,"Theater mode");
            await JS("key('escape');key('g')");
            await Task.Delay(420);
            Assert(!fullscreen,"Exit theater");
            Assert(ChildWindowFromPointEx(Handle,new Point(boxes[0].Left+12,boxes[0].Top+12),1)==layers[0].Handle,"Players stay in front after exiting theater");
            await JS("openDialog('help')");
            await Task.Delay(300);
            Assert(!players[0].controller.IsVisible,"Help above players");
            await JS("closeDialog();layout(2);document.querySelector('[data-confirm]').click()");
            await Task.Delay(300);
            Assert(players[0]!=null && players[1]!=null && players[2]==null && players[3]==null,"Close extra views");
            await JS("key('m');document.querySelector('[data-seat=\"0\"] [data-act=\"focus\"]').click()");
            await Task.Delay(200);
            Assert(players[0].web.IsMuted && players[1].web.IsMuted,"Enlarging a muted game keeps it muted");
            await JS("drop(1);choose(data.live[2])");
            await Wait("seats[1].state==='playing'");
            Assert(players[1].controller.IsVisible && players[0].controller.IsVisible,"Adding to a focused grid reveals the new game");
            await JS("key('escape');drop(0);key('2');key('m');document.querySelector('[data-seat=\"1\"] [data-act=\"reload\"]').click()");
            await Wait("seats[1].state==='playing'");
            Assert(players[1].web.IsMuted,"Single-player reload preserves mute");
            await JS("layout(3);activate(2);choose(data.live[3]);");
            await Wait("seats[2].state==='playing'");
            var kept=players[2];var other=players[1];
            await JS("key('3');layout(2)");
            // Page load now stays muted until the first decoded video is verified.
            await Wait("count===2&&current().every(p=>p.health==='watching')");
            Assert(await JS("!modal && count===2 && audio===0 && seats[0].g.url===data.live[3].url")=="true","Fit two games into two screens without a close prompt");
            Assert(kept==players[2] && other==players[1] && !kept.web.IsMuted && boxes[2].Left<boxes[1].Left,"Keep both original WebViews and audio when compacting");
            await JS("$('#swap').click()");
            await Task.Delay(220);
            Assert(kept==players[2] && boxes[2].Left>boxes[1].Left && !kept.web.IsMuted && await JS("audio===1")=="true","Swap two screens with no restart");
            await JS("key('1')");
            await Task.Delay(210);
            Assert(kept.web.IsMuted && !other.web.IsMuted,"Number shortcuts follow swapped screen positions");
            await JS("layout(3);$('#swap').click()");
            await Snap("swap");
            await JS("document.querySelector('[data-move=\"1\"]').click();document.querySelector('[data-move=\"0\"]').click()");
            await Task.Delay(210);
            Assert(boxes[2].Width>boxes[1].Width && players[2]==kept && players[1]==other && !other.web.IsMuted,"Promote a game without losing the selected audio");
            await JS("layout(2);drop(0);install(0,{...presets[0],url:'https://vipbox.gd/la-liga/stream/ended'});draw()");
            await Wait("seats[0].state==='error'");
            Assert(await JS("seats[0].error.includes('unavailable')")=="true" && players[1]==other,"Expired link shows a useful error and leaves the other game alone");
            await JS("choose(presets[0]);");
            await Wait("seats[0].state==='playing'");
            await JS("document.querySelector('[data-seat=\"0\"] [data-act=\"sources\"]').click()");
            await Wait("modal && document.querySelectorAll('button[data-src]').length===3");
            await JS("autoSwitch=false");
            failSecond=true;
            await JS("document.querySelector('[data-src=\"1\"]').click()");
            await Wait("seats[0].state==='error'");
            await JS("document.querySelector('[data-seat=\"0\"] [data-act=\"sources\"]').click()");
            Assert(await JS("modal && document.querySelectorAll('button[data-src]').length===3")=="true","Keep alternate sources after an error");
            await JS("document.querySelector('[data-src=\"0\"]').click()");
            await Wait("seats[0].state==='playing' && seats[0].g.url.includes('/stream/1/')");
            Assert(players[1]==other && players[2].web.Source.Contains("/stream/1/"),"Alternate source recovers only the failed tile");
            await JS("autoSwitch=true;document.querySelector('[data-seat=\"0\"] [data-act=\"sources\"]').click()");
            await Wait("modal && document.querySelectorAll('button[data-src]').length===3");
            await JS("document.querySelector('[data-src=\"1\"]').click()");
            await Wait("seats[0].retries.length===1 && seats[0].g.url.includes('/stream/1/') && seats[0].health==='watching'");
            Assert(players[1]==other && players[2].web.Source.Contains("/stream/1/"),"Failed source automatically falls back to a listed source for this event");
            Assert(await JS("seats[0].links.length===2 && seats[0].links.every(x=>same(x,seats[0].g))")=="true","No alternate from another event or website");
            failSecond=false;
            await JS("seats[0].retries=[Date.now()];seats[0].tried=[seats[0].g.url];retryFrozen(0)");
            await Wait("seats[0].retries.length===2 && seats[0].g.url.includes('/stream/2/') && seats[0].health==='watching'");
            Assert(players[1]==other && players[2].web.Source.Contains("/stream/2/"),"Second freeze tries a different numbered source after a prior retry");
            await JS("seats[0].retries=[Date.now()];seats[0].tried=[];seats[0].status='search';");
            Assert(await JS("!reviewRecovery(seats[0],seats[0].load-1)")=="true","Ignore a delayed recovery check after a user changed sources");
            Assert(await JS("reviewRecovery(seats[0],seats[0].load)")=="true","Try a listed source if a reconnect returns no player");
            await Wait("seats[0].state==='playing' && seats[0].g.url.includes('/stream/1/')");
            int oldLoad=players[2].load;
            await JS("document.querySelector('[data-seat=\"0\"] [data-act=\"reload\"]').click();document.querySelector('[data-seat=\"0\"] [data-act=\"reload\"]').click()");
            Send(new{type="error",id=2,load=oldLoad,reason="Old failure"});
            await Wait("seats[0].state==='playing'");
            Assert(players[2].load>oldLoad && players[1]==other,"Ignore late messages from a replaced game");
            failGuide=true;
            await JS("$('#refresh').click()");
            await Wait("!refreshing");
            Assert(await JS("data.live.length===4 && data.all.length===4 && stale.size===2")=="true","Keep the previous guide on a refresh failure");
            failGuide=false;
            await JS("$('#refresh').click()");
            await Wait("!refreshing && stale.size===0");
            Assert(await JS("data.live.length===4 && data.all.length===4")=="true","Guide recovers after a retry");
            var now=DateTime.UtcNow;
            lastEdge=EdgeState(new Point(20,0),now);
            lastEdge=EdgeState(new Point(20,200),now.AddMilliseconds(240));
            Assert(lastEdge=="reveal" && EdgeState(new Point(20,200),now.AddSeconds(4))=="conceal","Theater keeps controls up while the pointer moves to a game");
            Assert(EdgeState(new Point(40,ClientSize.Height-1),now)=="reveal","Show theater controls from the bottom edge");
            await JS("drop(0);drop(1);seats[0]=make(presets[0]);seats[1]=make(presets[1]);data.live=[];data.all=[];tab='saved';draw()");
            ClientSize=new Size(1024,604);
            await Snap("small");
            await StudioChecks();
            await LiveChecks();
            File.AppendAllText(log,"PASS\r\n");
        }catch(Exception x){
            File.AppendAllText(log,x.ToString()+"\r\n");
        }
        if(!File.ReadAllText(log).Contains("PASS")){try{await Snap("failed");}catch{}}
        Close();
    }
}

