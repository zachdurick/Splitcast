using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

// The shell requests league codes only. Stream pages have no access to this bridge.
sealed partial class Splitcast {
    static readonly Dictionary<string,string> feeds=new Dictionary<string,string>{
        {"nba","basketball/nba"},{"wnba","basketball/wnba"},{"nfl","football/nfl"},
        {"nhl","hockey/nhl"},{"mlb","baseball/mlb"},{"ncaam","basketball/mens-college-basketball"},
        {"ncaaw","basketball/womens-college-basketball"},{"cfb","football/college-football"},
        {"epl","soccer/eng.1"},{"laliga","soccer/esp.1"},{"seriea","soccer/ita.1"},
        {"bundesliga","soccer/ger.1"},{"ligue1","soccer/fra.1"},{"mls","soccer/usa.1"},
        {"ucl","soccer/uefa.champions"},{"portugal","soccer/por.1"}
    };
    readonly HttpClient scoresClient=new HttpClient(new HttpClientHandler{
        AllowAutoRedirect=false, UseCookies=false,UseDefaultCredentials=false,
        AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate
    }){Timeout=TimeSpan.FromSeconds(10),MaxResponseContentBufferSize=6500000};
    readonly SemaphoreSlim scoreSlots=new SemaphoreSlim(3);
    readonly HashSet<string> working=new HashSet<string>();
    readonly CancellationTokenSource scoreStop=new CancellationTokenSource();
    NotifyIcon tray;
    DateTime lastBalloon=DateTime.MinValue;
    void Balloons(bool enabled){
        if(!enabled){
            if(tray!=null){tray.Visible=false;tray.Dispose();tray=null;}
            return;
        }
#if !CHECK
        if(tray==null){
            tray=new NotifyIcon{Icon=Icon,Text="Splitcast game alerts",Visible=true};
            tray.BalloonTipClicked+=(s,e)=>ShowInbox();
            tray.DoubleClick+=(s,e)=>ShowInbox();
        }
#endif
    }
    void ShowInbox(){
        if(closing)return;
        if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
        Activate();Send(new{type="inbox"});
    }
    void Balloon(string message){
        if(tray==null || String.IsNullOrWhiteSpace(message) || DateTime.UtcNow<lastBalloon.AddSeconds(4))return;
        lastBalloon=DateTime.UtcNow;
        tray.ShowBalloonTip(8000,"Splitcast",message.Substring(0,Math.Min(message.Length,190)),ToolTipIcon.Info);
    }
    void StopScores(){
        Balloons(false);scoreStop.Cancel();scoresClient.Dispose();
    }

    public class BoardData { public EventData[] events{get;set;} }
    public class EventData {
        public string id{get;set;} public string date{get;set;}
        public MatchData[] competitions{get;set;} public StatusData status{get;set;}
    }
    public class MatchData { public Side[] competitors{get;set;} public StatusData status{get;set;} }
    public class Side { public Team team{get;set;} public string homeAway{get;set;} public string score{get;set;} }
    public class Team {
        public string id{get;set;} public string displayName{get;set;} public string shortDisplayName{get;set;}
        public string name{get;set;} public string location{get;set;} public string abbreviation{get;set;} public string logo{get;set;}
    }
    public class StatusData {
        public int? period{get;set;} public double? clock{get;set;} public string displayClock{get;set;} public StatusType type{get;set;}
    }
    public class StatusType { public string state{get;set;} public string name{get;set;} public string shortDetail{get;set;} public string description{get;set;} }
    static string Limit(string value,int length){
        value=Regex.Replace(value??"",@"\s+"," ").Trim();
        return value.Substring(0,Math.Min(value.Length,length));
    }
    static object Compact(Side s){
        var t=s.team;int points;
        int? score=Int32.TryParse(s.score,out points) && points>=0 && points<1000 ? points : (int?)null;
        string image=t.logo??"";
        if(!Regex.IsMatch(image,@"^https://a\.espncdn\.com/i/teamlogos/[a-zA-Z0-9_/-]{1,140}\.png$"))image="";
        return new {name=Limit(t.displayName,90),shortName=Limit(t.shortDisplayName??t.name,54),city=Limit(t.location,55),
            nick=Limit(t.name,55),abbr=Limit(t.abbreviation,10),logo=image,score=score};
    }
    static List<object> ParseScores(string raw){
        var parser=new JavaScriptSerializer{MaxJsonLength=6500000,RecursionLimit=65};
        var board=parser.Deserialize<BoardData>(raw);
        if(board==null||board.events==null)throw new FormatException("Missing scoreboard");
        var list=new List<object>();
        foreach(var game in board.events){
            if(game==null||game.competitions==null||game.competitions.Length==0||!Regex.IsMatch(game.id??"",@"^\d{1,22}$"))continue;
            var match=game.competitions[0];
            if(match==null||match.competitors==null||match.competitors.Length!=2)continue;
            var a=match.competitors[0];var b=match.competitors[1];
            if(a==null||b==null||a.team==null||b.team==null||String.IsNullOrWhiteSpace(a.team.displayName)||String.IsNullOrWhiteSpace(b.team.displayName))continue;
            if(a.homeAway=="home"){var temp=a;a=b;b=temp;}
            var status=match.status??game.status;
            if(status==null||status.type==null||!Regex.IsMatch(status.type.state??"","^(pre|in|post)$"))continue;
            DateTimeOffset date;
            if(!DateTimeOffset.TryParse(game.date,CultureInfo.InvariantCulture,DateTimeStyles.AssumeUniversal,out date))continue;
            list.Add(new {id=game.id,date=date.ToUnixTimeMilliseconds(),away=Compact(a),home=Compact(b),state=status.type.state,
                code=Limit(status.type.name,48),detail=Limit(status.type.shortDetail??status.type.description,60),
                period=status.period,seconds=status.clock,clock=Limit(status.displayClock,18)});
            if(list.Count>=120)break;
        }
        return list;
    }
    async void Scores(string key){
        if(closing||key==null||!feeds.ContainsKey(key)||!working.Add(key))return;
        bool acquired=false;
        List<object> events=null;
        try{
            await scoreSlots.WaitAsync(scoreStop.Token);
            acquired=true;
#if CHECK
            await Task.Yield();
            events=FixtureScores(key);
#else
            // The app can run under an older Framework compatibility profile.
            // Use the protocols selected by the current Windows installation.
            ServicePointManager.SecurityProtocol=SecurityProtocolType.SystemDefault;
            string path="https://site.api.espn.com/apis/site/v2/sports/"+feeds[key]+"/scoreboard";
            if(key=="ncaam"||key=="ncaaw"||key=="cfb")path+="?groups="+(key=="cfb"?"80":"50")+"&limit=100";
            using(var request=new HttpRequestMessage(HttpMethod.Get,path)){
                request.Headers.UserAgent.ParseAdd("Splitcast/2.1.6");
                request.Headers.Accept.ParseAdd("application/json");
                using(var response=await scoresClient.SendAsync(request,scoreStop.Token)){
                    response.EnsureSuccessStatusCode();
                    byte[] bytes=await response.Content.ReadAsByteArrayAsync();
                    events=await Task.Run(()=>ParseScores(Encoding.UTF8.GetString(bytes)));
                }
            }
#endif
        }catch(Exception){}finally{
            if(acquired)scoreSlots.Release();
            working.Remove(key);
            if(!closing)Send(new {type="scores",league=key,events=events});
        }
    }
}
