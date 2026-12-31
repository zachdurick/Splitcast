param([switch]$Check)
$ErrorActionPreference="Stop"
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $compiler=Join-Path $env:windir "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    $options=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/win32icon:Source\splitcast.ico','/r:Microsoft.Web.WebView2.Core.dll','/r:System.Web.Extensions.dll','/r:System.Net.Http.dll')
    foreach($item in 'app.js','room.js','views.js','scores.js','scores.css','ui.css','art.js','index.html','player.js','guide.js','studio.js','studio.css','Browser.html') { $options+="/resource:Source\$item,$item" }
    if ($Check){
        New-Item -ItemType Directory -Path ..\verify -Force | Out-Null
        $options+='/define:CHECK','/out:Checks.exe','/resource:Source\fixture.html,fixture.html','/resource:Source\listing.html,listing.html','/resource:Source\video.html,video.html','Source\Checks.cs','Source\StudioChecks.cs'
    }else{
        $options+='/out:Splitcast.exe'
    }
    & $compiler @options 'Source\Splitcast.cs' 'Source\Scores.cs'
    if ($LASTEXITCODE -ne 0) {throw 'Compilation failed.'}
    if ($Check){
        "Starting checks" | Set-Content -LiteralPath ..\verify\result.log
        $p=Start-Process -FilePath .\Checks.exe -PassThru -WindowStyle Hidden
        if(!$p.WaitForExit(390000)){throw 'Test timeout'}
        Get-Content ..\verify\result.log
        if($p.ExitCode -ne 0 -or (Get-Content ..\verify\result.log -Tail 1) -ne "PASS"){throw 'Check failed.'}
    }
}finally{Pop-Location}

