using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Splitcast")]
[assembly: AssemblyDescription("Multiview sports player")]
[assembly: AssemblyVersion("2.1.6.0")]

sealed partial class Splitcast : Form
{
    const string Home = "https://vipbox.gd";
    const string DataFolder = "Splitcast";
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    CoreWebView2Environment environment;
    CoreWebView2Controller shell;
    readonly Seat[] players = new Seat[4];
    readonly Panel[] layers = new Panel[4];
    readonly Rectangle[] boxes = new Rectangle[4];
    readonly List<CoreWebView2Controller> guides = new List<CoreWebView2Controller>();
    int generation;
    readonly int[] volumes = {75,75,75,75};
    readonly bool[] channels = new bool[4];
    bool fullscreen, closing;
    Rectangle normalBounds;
    FormWindowState normalState;
    readonly Timer edgeTimer = new Timer { Interval = 180 };
    readonly Timer checkTimer = new Timer { Interval = 850 };
    readonly string store;
    string lastEdge = "";
    bool refreshing, efficient;
#if CHECK
    int inspectionCount;
    readonly int[] perPlayerChecks=new int[4];
    TaskCompletionSource<bool> holdFirst;
#endif
    Point lastPoint;
    DateTime hideAfter;
    static string Resource(string name) {
        using (var sr = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(name))) return sr.ReadToEnd();
    }
    static readonly string playerScript = Resource("player.js");
    static readonly string getGames = Resource("guide.js");

    sealed class Seat {
        public int id, load, modeRevision;
        public string url;
        public string mode = "auto", status = "";
        public CoreWebView2Controller controller;
        public CoreWebView2 web;
        public bool ready, inspecting, failed, verified;
    }

    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int a,ref int v,int size);
    [DllImport("user32.dll")] static extern short GetKeyState(int key);
    [STAThread]
    static void Main() {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Splitcast());
    }
    Splitcast() {
        Text = "Splitcast 2.1.6";
#if CHECK
        Text = "Splitcast • Offline diagnostics";
        ShowInTaskbar=false;
        // Fully transparent Windows forms fail native hit testing. Keep only
        // one alpha step for diagnostics and leave the release form opaque.
        Opacity=1.01/255;
#endif
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(13,15,18);
        StartPosition = FormStartPosition.CenterScreen;
        var screen = Screen.FromPoint(Cursor.Position).WorkingArea;
        float scale = DeviceDpi / 96f;
        MinimumSize = new Size(Math.Min(screen.Width, (int)(820*scale)),Math.Min(screen.Height,(int)(495*scale)));
        Size = new Size(Math.Min((int)(1380*scale), (int)(screen.Width*.93)), Math.Min((int)(846*scale), (int)(screen.Height*.94)));
        KeyPreview = true;
        store = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), DataFolder);
#if CHECK
        store = Path.GetFullPath("verify/runtest");
#endif
        Shown += Start;
        Resize += delegate { SizeShell(); };
        Move += delegate {
            if (shell!=null && !closing) {
                shell.NotifyParentWindowPositionChanged();
                foreach (Seat p in players) if(p!=null && p.controller!=null) p.controller.NotifyParentWindowPositionChanged();
            }
        };
        edgeTimer.Tick += delegate {
            if(!fullscreen || !ContainsFocus && Form.ActiveForm!=this) return;
            var pt = PointToClient(Cursor.Position);
            if(!ClientRectangle.Contains(pt))return;
            // A pointer parked on the screen edge when entering theater
            // should not immediately restore the full toolbar.
            if(lastEdge=="" && pt==lastPoint)return;
            string state=EdgeState(pt,DateTime.UtcNow);
            if(state==lastEdge)return;
            lastEdge=state;
            Send(new {type="key",key=state});
        };
        checkTimer.Tick += Check;
        FormClosing += delegate {
            closing=true;
            edgeTimer.Stop();checkTimer.Stop();StopScores();
            for(int i=0;i<4;i++) Clear(i);
            foreach(var c in guides.ToArray()) c.Close();
            if(shell!=null) shell.Close();
        };
    }
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e);
        try { int dark=1; DwmSetWindowAttribute(Handle,20,ref dark,4); } catch {}
    }
    void SizeShell(){
        if(shell!=null && !closing && WindowState!=FormWindowState.Minimized) shell.Bounds=ClientRectangle;
    }
    async void Start(object sender, EventArgs e) {
        try {
            Directory.CreateDirectory(store);
            CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
            environment=await CoreWebView2Environment.CreateAsync(null, Path.Combine(store,"Browser"),null);
            if(closing)return;
            shell=await NewView(true);
            if(closing)return;
            SizeShell();
            var w=shell.CoreWebView2;
            bool initial=true;
            w.NavigationStarting += (s,a)=>{ a.Cancel=!initial;initial=false; };
            w.WebMessageReceived += Receive;
#if CHECK
            LogoFixtures(w);
#endif
            shell.IsVisible=true;
            w.NavigateToString(Resource("index.html").Replace("/*STYLE*/",Resource("ui.css")+"\n"+Resource("scores.css")+"\n"+Resource("studio.css")).Replace("/*APP*/",Resource("app.js").Replace("/*ART*/",Resource("art.js")).Replace("/*ROOM*/",Resource("room.js")).Replace("/*VIEWS*/",Resource("views.js")).Replace("/*SCORES*/",Resource("scores.js")).Replace("/*STUDIO*/",Resource("studio.js"))));
            checkTimer.Start();
#if CHECK
            await Integration();
#endif
        } catch(Exception ex) {
#if CHECK
            File.WriteAllText("verify/failure.log",ex.ToString());
#else
            if(!closing)MessageBox.Show("Splitcast needs the Microsoft Edge WebView2 Runtime. Extract the whole folder before opening the app.\n\n"+ex.Message,"Could not open Splitcast");
#endif
            Close();
        }
    }
    async Task<CoreWebView2Controller> NewView(bool local,int slot=-1) {
        IntPtr parent=Handle;
        if(slot>=0) {
            if(layers[slot]==null){
                var panel=layers[slot]=new Panel{Visible=false,BackColor=Color.Black,TabStop=false};
                Controls.Add(panel);
            }
            parent=layers[slot].Handle;
        }
        var c=await environment.CreateCoreWebView2ControllerAsync(parent);
        if(closing){c.Close();return null;}
        c.IsVisible=false;
        c.DefaultBackgroundColor=Color.FromArgb(13,15,18);
        c.AllowExternalDrop=false;
        var w=c.CoreWebView2;
        var set=w.Settings;
        set.AreHostObjectsAllowed=false;
        set.IsWebMessageEnabled=local;
        set.AreDevToolsEnabled=false;
        set.IsZoomControlEnabled=false;
        set.IsPinchZoomEnabled=false;
        set.IsSwipeNavigationEnabled=false;
        set.IsStatusBarEnabled=false;
        set.IsBuiltInErrorPageEnabled=false;
        set.AreDefaultContextMenusEnabled=false;
        set.AreBrowserAcceleratorKeysEnabled=false;
        set.IsGeneralAutofillEnabled=false;
        set.IsPasswordAutosaveEnabled=false;
        set.AreDefaultScriptDialogsEnabled=false;
        w.ScriptDialogOpening += (s,a)=>{};
        w.NewWindowRequested += (s,a)=> a.Handled=true;
        w.DownloadStarting += (s,a)=>{a.Cancel=true;a.Handled=true;};
        w.LaunchingExternalUriScheme += (s,a)=>a.Cancel=true;
        w.BasicAuthenticationRequested += (s,a)=>a.Cancel=true;
        w.ClientCertificateRequested += (s,a)=>{a.Cancel=true;a.Handled=true;};
        w.PermissionRequested += (s,a)=>{ a.State=CoreWebView2PermissionState.Deny; a.Handled=true; };
        w.FrameCreated += (s,a)=>{a.Frame.PermissionRequested += (ss,aa)=>{aa.State=CoreWebView2PermissionState.Deny;aa.Handled=true;};};
        c.AcceleratorKeyPressed += (s,a)=>{
            if(a.KeyEventKind!=CoreWebView2KeyEventKind.KeyDown && a.KeyEventKind!=CoreWebView2KeyEventKind.SystemKeyDown) return;
            if((GetKeyState(17)&0x8000)!=0 || (GetKeyState(18)&0x8000)!=0)return;
            int k=(int)a.VirtualKey;
            string key=k==122 ? "f" : k==27 ? "escape" : (!local && (k==70||k==77||k==71||k==83||k>=49&&k<=52)) ? ((char)k).ToString().ToLowerInvariant() : "";
            if(!local && k>=49 && k<=52 && (GetKeyState(16)&0x8000)!=0)key="zoom"+(k-48);
            if(key=="")return;
            a.Handled=true;
            if(a.PhysicalKeyStatus.WasKeyDown==0 && !closing)
                BeginInvoke((Action)(()=>Send(new {type="key",key=key})));
        };
        return c;
    }
    string EdgeState(Point pt, DateTime now){
        int edge=Math.Max(5,7*DeviceDpi/96);
        if(pt!=lastPoint){lastPoint=pt;hideAfter=now.AddSeconds(2.6);}
        if(pt.Y<edge || pt.Y>=ClientSize.Height-edge)return "reveal";
        if(lastEdge=="reveal" && (pt.Y<75*DeviceDpi/96 || now<hideAfter))return "reveal";
        return "conceal";
    }
    void Full(bool on){
        if(on==fullscreen)return;
        fullscreen=on;
        if(on) {
            normalState=WindowState;
            normalBounds=normalState==FormWindowState.Normal ? Bounds : RestoreBounds;
            var monitor=Screen.FromControl(this);
            WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None;
            Bounds=monitor.Bounds;
            lastEdge="";
            lastPoint=PointToClient(Cursor.Position);
            edgeTimer.Start();
        } else {
            edgeTimer.Stop();
            FormBorderStyle=FormBorderStyle.Sizable;
            Bounds=normalBounds;WindowState=normalState;
        }
        SizeShell();
    }
    void Send(object data){
        if(!closing && shell!=null) shell.CoreWebView2.PostWebMessageAsJson(json.Serialize(data));
    }
    public class Request {
        public string type{get;set;} public string url{get;set;} public string mode{get;set;} public string data{get;set;}
        public int id{get;set;} public int load{get;set;}
        public bool enabled{get;set;}
        public int[] volumes{get;set;}
        public bool[] channels{get;set;}
        public double[][] boxes{get;set;}
        public double width{get;set;} public double height{get;set;}
    }
    void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(closing || e.Source!="about:blank")return;
        try {
            var msg=json.Deserialize<Request>(e.WebMessageAsJson);
            int id=msg.id;
            if(id < -1 || id>3) return;
            switch(msg.type){
                case "init":
                    string path=Path.Combine(store,"favorites.json");
                    string saved=null;
                    try {
                        if(File.Exists(path) && new FileInfo(path).Length<1500000)saved=File.ReadAllText(path);
                    }catch(Exception){Send(new{type="notice",text="Could not read saved games."});}
                    string settings=null;
                    try{
                        string config=Path.Combine(store,"preferences.json");
                        if(File.Exists(config) && new FileInfo(config).Length<200000)settings=File.ReadAllText(config);
                    } catch(Exception){Send(new{type="notice",text="Could not load your preferences."});}
                    string dashboards=null;
                    try {
                        string library=Path.Combine(store,"dashboards.json");
                        if(File.Exists(library)&&new FileInfo(library).Length<1500000)dashboards=File.ReadAllText(library);
                    }catch(Exception){Send(new{type="notice",text="Could not load your dashboards."});}
                    Send(new {type="init",saved=saved,preferences=settings,dashboards=dashboards});
                    Guide();
                    break;
                case "save":
                    SaveLocal(msg.data,"favorites.json","bookmarks");
                    break;
                case "dashboards":SaveLocal(msg.data,"dashboards.json","dashboards");break;
                case "delay":
                    if(id>=0 && players[id]!=null && players[id].load==msg.load && players[id].ready &&
                        (msg.data=="-5"||msg.data=="-1"||msg.data=="1"||msg.data=="5"||msg.data=="hold"||msg.data=="resume"||msg.data=="reset"))
                        Run(players[id].web,"window.__splitNudge?.("+json.Serialize(msg.data)+")");
                    break;
                case "preferences":
                    SaveLocal(msg.data,"preferences.json","preferences");
                    break;
                case "refresh": Guide();break;
                case "scores": Scores(msg.data);break;
                case "desktop": Balloons(msg.enabled);break;
                case "alert": Balloon(msg.data);break;
                case "bounds":
                    if(msg.boxes==null || msg.boxes.Length!=4 || msg.width<=0 || msg.height<=0)return;
                    double sx=ClientSize.Width/msg.width,sy=ClientSize.Height/msg.height;
                    for(int n=0;n<4;n++){
                        var b=msg.boxes[n];
                        boxes[n]=b==null ? Rectangle.Empty : Rectangle.Intersect(ClientRectangle,Rectangle.FromLTRB(
                            (int)Math.Round(b[0]*sx),(int)Math.Round(b[1]*sy),(int)Math.Round(b[2]*sx),(int)Math.Round(b[3]*sy)));
                        Place(n);
                    }
                    break;
                case "full":Full(msg.enabled);break;
                case "efficiency":
                    efficient=msg.enabled;
                    checkTimer.Interval=efficient ? 2300 : 850;
                    foreach(var item in players) if(item!=null && item.web!=null) Tune(item);
                    break;
                case "mix":
                    if(msg.volumes==null || msg.volumes.Length!=4 || msg.channels==null || msg.channels.Length!=4)return;
                    for(int k=0;k<4;k++){
                        int volume=Math.Max(0,Math.Min(100,msg.volumes[k]));
                        bool on=msg.channels[k] && volume>0;
                        bool changed=volumes[k]!=volume || on!=channels[k];
                        volumes[k]=volume;channels[k]=on;
                        if(changed)ApplyVolume(players[k]);
                    }
                    break;
                case "open":
                    if(id>=0){
                        if(Valid(msg.url))Open(id,msg.url,msg.load);
                        else Send(new{type="error",id=id,load=msg.load,reason="Invalid event link."});
                    }
                    break;
                case "browserGrid":
                    OpenBrowserGrid(msg.data);
                    break;
                case "close": if(id>=0)Clear(id);break;
                case "startMedia":
                    if(id>=0 && players[id]!=null && players[id].ready && players[id].load==msg.load &&
                       !players[id].verified && players[id].mode=="auto" && players[id].controller.IsVisible)
                        Run(players[id].web,"window.__splitStart?.()");
                    break;
                case "sources":
                    if(id>=0 && players[id]!=null && players[id].ready)Sources(players[id]);
                    break;
                case "mode":
                    if(id<0 || players[id]==null || !(msg.mode=="auto"||msg.mode=="page"||msg.mode=="pick"))return;
                    var seat=players[id]; seat.mode=msg.mode;
                    if(seat.ready)Mode(seat);
                    break;
            }
        } catch(Exception){ Send(new{type="notice",text="That action could not be completed."}); }
    }
    sealed class BrowserGame {
        public string title{get;set;}
        public string url{get;set;}
    }
    string BrowserPage(string data){
        if(String.IsNullOrEmpty(data)||data.Length>16000)throw new InvalidDataException();
        var games=json.Deserialize<BrowserGame[]>(data);
        if(games==null||games.Length<2||games.Length>4)throw new InvalidDataException();
        foreach(var game in games){
            if(game==null)continue;
            if(!Valid(game.url))throw new InvalidDataException();
            game.url=new Uri(game.url).GetLeftPart(UriPartial.Path);
            if(game.title==null||game.title.Length>140)game.title="Game";
        }
        var payload=Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(json.Serialize(games)));
        return Resource("Browser.html").Replace("SPLITCAST_LINEUP",payload);
    }
    void OpenBrowserGrid(string data){
        var html=BrowserPage(data);
#if !CHECK
        // Only open the bundled local HTML. No remote input becomes a shell argument.
        var file=Path.Combine(store,"Splitcast-Tabs.html");
        var tmp=Path.Combine(store,Guid.NewGuid().ToString("N")+".tmp");
        File.WriteAllText(tmp,html,new System.Text.UTF8Encoding(false));
        if(File.Exists(file))File.Replace(tmp,file,null);
        else File.Move(tmp,file);
        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(file){UseShellExecute=true});
#endif
    }
    void Tune(Seat p){
        try {
            p.web.MemoryUsageTargetLevel=efficient ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal;
        } catch(Exception){} // Older runtimes still benefit from less frequent polling.
        if(p.ready)Run(p.web,"window.__splitEfficiency?.("+(efficient?"true":"false")+")");
    }
    void ApplyVolume(Seat p){
        if(p==null || p.web==null)return;
        bool on=channels[p.id];
        p.web.IsMuted=!on || !p.verified;
        if(p.ready && on && !p.verified)Inspect(p);
        if(p.ready)Run(p.web,"window.__splitMix && window.__splitMix("+volumes[p.id]+","+(on?"true":"false")+")");
    }
    void SaveLocal(string contents,string name,string reply){
        string destination=Path.Combine(store,name);
        string temp=Path.Combine(store,Guid.NewGuid().ToString("N")+".tmp");
        try{
            if(String.IsNullOrEmpty(contents) || contents.Length>480000)throw new InvalidDataException();
            File.WriteAllText(temp,contents);
            if(File.Exists(destination))File.Replace(temp,destination,null);
            else File.Move(temp,destination);
            Send(new{type=reply,ok=true});
        }catch(Exception){
            try{if(File.Exists(temp))File.Delete(temp);}catch(Exception){}
            Send(new{type=reply,ok=false});
        }
    }
    static bool Valid(string raw) {
        Uri url;
        return raw!=null && raw.Length<=1600 && Uri.TryCreate(raw,UriKind.Absolute,out url) &&
            url.Scheme=="https" && url.IsDefaultPort && (url.Host=="vipbox.gd" || url.Host=="www.vipbox.gd") &&
            url.UserInfo=="" && Regex.IsMatch(url.AbsolutePath,@"^/(?:[\w.%~-]+/)*stream/(?:[0-9]{1,3}/)?[\w.%~-]+/?$");
    }
    static bool Same(string request,string expected) {
        Uri a,b;
        return Uri.TryCreate(request,UriKind.Absolute,out a)&&Uri.TryCreate(expected,UriKind.Absolute,out b)
            && a.Scheme=="https" && a.IsDefaultPort && a.UserInfo=="" && (a.Host=="vipbox.gd"||a.Host=="www.vipbox.gd")
            && a.AbsolutePath.TrimEnd('/')==b.AbsolutePath.TrimEnd('/');
    }
    static string EventPath(string uri){
        return Regex.Replace(new Uri(uri).AbsolutePath.TrimEnd('/'),@"/stream/[0-9]{1,3}/","/stream/");
    }
    static bool SameGame(string request,string expected){
        return Valid(request) && Valid(expected) && EventPath(request)==EventPath(expected);
    }
    async void Sources(Seat p,bool cache=false){
        var matches=new List<SourceLink>();
        var urls=new HashSet<string>();
        try{
            // A fragment link inherits the current source's numbered path.
            string js=@"Array.from(document.querySelectorAll('a[href]')).filter(a=>!a.hash && !/^[#?]/.test(a.getAttribute('href').trim()) && /\/stream\/\d{1,3}\//.test(a.pathname) && !/^skip (?:to )?(?:main )?content\b/i.test(a.textContent.trim())).slice(0,80).map(a=>({url:a.href,label:(a.innerText||a.textContent||'').replace(/\s+/g,' ').trim().slice(0,65)}))";
            var list=json.Deserialize<SourceLink[]>(await p.web.ExecuteScriptAsync(js));
            foreach(var item in list){
                if(!SameGame(item.url,p.url))continue;
                item.url=new Uri(item.url).GetLeftPart(UriPartial.Path);
                if(urls.Add(item.url))matches.Add(item);
            }
        }catch(Exception){}
        if(!closing && players[p.id]==p) Send(new{type=cache?"catalog":"sources",id=p.id,load=p.load,links=matches});
    }
    public class SourceLink{
        public string url{get;set;}
        public string label{get;set;}
    }
    async void Guide(){
        if(refreshing||closing)return;
        refreshing=true;
        int token=++generation;
        try { await Task.WhenAll(LoadGuide("live","/schedule/livenow",token),LoadGuide("all","/schedule",token)); }
        finally { refreshing=false; if(!closing)Send(new{type="refreshed"}); }
    }
    async Task LoadGuide(string tab,string path,int token){
        CoreWebView2Controller c=null;
        object list=null;
        try {
            c=await NewView(false);
            if(closing || c==null)return;
            guides.Add(c);
            c.Bounds=new Rectangle(0,0,1200,850);
            var w=c.CoreWebView2;
            w.IsMuted=true;
            w.Settings.IsScriptEnabled=false;
            var loaded=new TaskCompletionSource<bool>();
            w.NavigationStarting+=(s,a)=>{if(!Same(a.Uri,Home+path))a.Cancel=true;};
            w.FrameNavigationStarting+=(s,a)=>a.Cancel=true;
            w.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            w.WebResourceRequested+=(s,a)=>{
                if(a.ResourceContext!=CoreWebView2WebResourceContext.Document)
                    a.Response=environment.CreateWebResourceResponse(null,204,"No Content","");
            };
            w.DOMContentLoaded+=(s,a)=>loaded.TrySetResult(true);
            w.NavigationCompleted+=(s,a)=>loaded.TrySetResult(a.IsSuccess);
#if CHECK
            Fixtures(w,"listing.html");
#endif
            w.Navigate(Home+path);
            if(await Task.WhenAny(loaded.Task,Task.Delay(14500))==loaded.Task && loaded.Task.Result && !closing)
                list=json.DeserializeObject(await w.ExecuteScriptAsync(getGames));
        } catch(Exception){} finally {
            if(!closing && c!=null){guides.Remove(c);c.Close();}
            if(!closing && token==generation)Send(new{type="guide",tab=tab,items=list});
        }
    }
    // An HTML dialog can cover any page-level shield. Clip the actual
    // Windows surface while still letting the player load at its full size.
    void Gate(Seat p){
        if(closing || players[p.id]!=p)return;
        var panel=layers[p.id];
        if(panel==null)return;
        bool cover=p.mode=="auto" && !p.verified;
        if(cover && panel.Region==null){
            var clip=new Region();
            clip.MakeEmpty();
            panel.Region=clip;
        }else if(!cover && panel.Region!=null)panel.Region=null;
    }
    static bool AdFrame(string raw){
        Uri u;
        if(!Uri.TryCreate(raw,UriKind.Absolute,out u))return false;
        string host=u.Host.TrimEnd('.').ToLowerInvariant();
        return host=="vaguish.reinatwitted.qpon"||host.EndsWith(".vaguish.reinatwitted.qpon",StringComparison.Ordinal)||
            host=="openorder.pro"||host.EndsWith(".openorder.pro",StringComparison.Ordinal)||
            host=="unlimitedadblocker.pro"||host.EndsWith(".unlimitedadblocker.pro",StringComparison.Ordinal);
    }
    void Place(int n){
        var p=players[n];if(p==null||p.controller==null)return;
        var b=boxes[n];
        bool visible=b.Width>0 && b.Height>0 && p.ready;
        var panel=layers[n];
        if(visible) {
            Gate(p);
            if(panel.Bounds!=b)panel.Bounds=b;
            if(p.controller.Bounds!=panel.ClientRectangle)p.controller.Bounds=panel.ClientRectangle;
            if(!panel.Visible) {
                panel.Visible=true;
                panel.BringToFront();
            }
        } else panel.Visible=false;
        if(p.controller.IsVisible!=visible){
            p.controller.IsVisible=visible;
            p.status="";
            ++p.modeRevision;
        }
    }
    void Clear(int n){
        var p=players[n];players[n]=null;
        if(layers[n]!=null)layers[n].Visible=false;
        if(p!=null && p.controller!=null)p.controller.Close();
    }
    void Fail(Seat p,string reason,bool redirected=false){
        if(closing || players[p.id]!=p || p.failed)return;
        p.failed=true;
        int n=p.id;
        Send(new{type="error",id=n,load=p.load,reason=reason,redirected=redirected});
        BeginInvoke((Action)(()=>{if(players[n]==p)Clear(n);}));
    }
    async void Open(int n,string url,int load){
        Clear(n);
        var p=new Seat{id=n,url=url,load=load};
        players[n]=p;
        try {
            var c=await NewView(false,n);
            if(closing)return;
            if(players[n]!=p){c.Close();return;}
            p.controller=c;
            c.Bounds=boxes[n].Width>0 ? new Rectangle(Point.Empty,boxes[n].Size):new Rectangle(0,0,800,450);
            var w=p.web=c.CoreWebView2;
            w.IsMuted=true;
            w.FrameNavigationStarting+=(s,a)=>{if(AdFrame(a.Uri))a.Cancel=true;};
            w.NavigationStarting+=(s,a)=>{
                if(SameGame(a.Uri,url)){
                    p.verified=false;p.status="";++p.modeRevision;
                    p.mode="auto";Gate(p);
                    w.IsMuted=true;return;
                }
                a.Cancel=true;
                if(!p.ready && a.IsRedirected && Same(a.Uri,Home+"/"))
                    Fail(p,"VIP Box returned its home page instead of this game.",true);
            };
            w.ProcessFailed+=(s,a)=>{
                if(a.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited) Fail(p,"Player stopped. Reload this game.");
            };
            w.DOMContentLoaded+=(s,a)=>{
                if(closing || players[n]!=p || p.failed)return;
                p.ready=true;
                if(p.mode=="page")p.mode="auto";
                Place(n); Mode(p); ApplyVolume(p); Tune(p);
                Sources(p,true);
                Send(new{type="loaded",id=n,load=p.load});
            };
            w.NavigationCompleted+=(s,a)=>{
                if(a.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                if(a.IsSuccess && p.ready && !closing && players[n]==p)Inspect(p);
                if(a.HttpStatusCode==404 || a.HttpStatusCode==410)
                    Fail(p,"This event link is unavailable.");
                else if(a.HttpStatusCode>=500)
                    Fail(p,"The provider is having trouble. Try again shortly.");
                else if(!a.IsSuccess)
                    Fail(p,a.WebErrorStatus==CoreWebView2WebErrorStatus.HostNameNotResolved ? "VIP Box address not found. Check your connection." : "VIP Box didn't load. Try again or change games.");
            };
            string script=playerScript.Replace("/*EFFICIENT*/false",efficient?"true":"false").Replace("/*AUDIBLE*/false",channels[n]?"true":"false").Replace("/*VOLUME*/75",volumes[n].ToString());
#if CHECK
            script=script.Replace("/*STALL*/16000","2700");
#endif
            await w.AddScriptToExecuteOnDocumentCreatedAsync(script);
            if(closing || players[n]!=p)return;
#if CHECK
            Fixtures(w,"fixture.html");
#endif
            w.Navigate(url);
            // A failed request may never send DOMContentLoaded.
            await Task.Delay(3500);
            if(closing||players[n]!=p)return;
            if(p.ready)Sources(p,true); // Capture links rendered after the initial page.
            else {
                await Task.Delay(22500);
                if(!p.ready)Fail(p,"The game took too long to load.");
            }
        } catch(Exception){ Fail(p,"Couldn't start this player. Try again."); }
    }
    async void Run(CoreWebView2 web,string code) {
        try { await web.ExecuteScriptAsync(code); } catch(Exception){}
    }
    void Mode(Seat p){
        p.status="";p.verified=false;p.web.IsMuted=true;
        Gate(p);
        ++p.modeRevision;
        Run(p.web,"window.__splitMode && window.__splitMode("+json.Serialize(p.mode)+")");
    }
    // Each WebView owns its outstanding check. A blocked renderer must not
    // prevent a different player from reporting a pause or requesting recovery.
    async void Inspect(Seat p){
        if(p==null || !p.ready || p.inspecting)return;
        int revision=p.modeRevision;
        p.inspecting=true;
        try{
            if(!p.controller.IsVisible)return;
#if CHECK
            inspectionCount++;
            perPlayerChecks[p.id]++;
            if(p.id==0 && holdFirst!=null)await holdFirst.Task;
#endif
            var result=await p.web.ExecuteScriptAsync("(()=>{const state=window.__splitState;return ['player','search','page','pick','blocked','preview','unverified','noListing','noFeed','mediaError','news'].includes(state)?[state,state==='player'?window.__splitHealth?.():'',state==='player'?String(window.__splitTiming?.()||'').slice(0,18):'',window.__splitVerified?.()?'yes':'',String(window.__splitPulse?.()||0).slice(0,10)]:['search','','','','0']})()");
            if(closing || players[p.id]!=p || revision!=p.modeRevision || result==p.status)return;
            var parts=json.Deserialize<string[]>(result);
            if(parts==null || parts.Length!=5)return;
            p.status=result;
            var media=parts[1]??"";
            bool verified=parts[0]=="player" && parts[3]=="yes";
            if(verified!=p.verified){
                p.verified=verified;
                p.web.IsMuted=!verified || !channels[p.id];
            }
            if(parts[0]!="search"&&parts[0]!="page"&&parts[0]!="pick")p.mode="auto";
            Gate(p);
            Send(new{type="status",id=p.id,load=p.load,status=parts[0],health=media,timing=parts[2],pulse=parts[4],verified=verified});
        }catch(Exception){} // A replaced player can disappear while the request is in flight.
        finally{p.inspecting=false;}
    }
    void Check(object sender,EventArgs e) {
        if(closing || WindowState==FormWindowState.Minimized)return;
        foreach(var p in players)Inspect(p);
    }
}
