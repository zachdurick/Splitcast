#requires -Version 7.0
param([switch]$Check,[switch]$Package)
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    & node .\Source\regression.cjs
    if ($LASTEXITCODE) {throw 'Logic tests failed.'}
    & .\Source\build.ps1
    if ($Check) {
        $prior=$env:SPLITCAST_CHECKS
        try {
            $env:SPLITCAST_CHECKS=$null
            & .\Source\build.ps1 -Check
        } finally {$env:SPLITCAST_CHECKS=$prior}
    }
    if (!$Package) {return}
    $version=[Reflection.AssemblyName]::GetAssemblyName((Resolve-Path .\Splitcast.exe).Path).Version.ToString(3)
    $tag="Splitcast-$version"
    $dest=Join-Path $PSScriptRoot "releases\$version"
    if (Test-Path -LiteralPath $dest) {
        $dest+='-'+(Get-Date -Format yyyyMMdd-HHmmss)
    }
    $temp=Join-Path $PSScriptRoot ('verify\package-'+[guid]::NewGuid().ToString('N'))
    $stage=Join-Path $temp 'stage'
    $app=Join-Path $stage 'Splitcast'
    New-Item -ItemType Directory -Path $app | Out-Null
    $msi=Join-Path $stage "$tag-Setup.msi"
    $zip=Join-Path $temp "$tag-Windows.zip"
    $html=Join-Path $stage 'Splitcast-Tabs.html'
    & .\Source\make-installer.ps1 -Destination $msi
    # Read the package without installing it or touching the viewer's profile.
    $installer=New-Object -ComObject WindowsInstaller.Installer
    $database=$installer.OpenDatabase($msi,0)
    $view=$database.OpenView('SELECT * FROM `Property`')
    $view.Execute()
    $properties=@{}
    while($row=$view.Fetch()){$properties[$row.StringData(1)]=$row.StringData(2)}
    $view.Close()
    if($properties.ProductVersion -ne $version -or $properties.ProductName -ne 'Splitcast'){
        throw 'Windows Installer product version or name mismatch.'
    }
    $files=@('Microsoft.Web.WebView2.Core.dll','WebView2Loader.dll','Start-Here.txt','Splitcast.exe')
    $view=$database.OpenView('SELECT `FileName`, `FileSize` FROM `File`')
    $view.Execute()
    $payload=@{}
    while($row=$view.Fetch()){$payload[($row.StringData(1) -split '\|')[-1]]=$row.IntegerData(2)}
    $view.Close()
    if ($payload.Count -ne $files.Count){throw 'Unexpected installer file count.'}
    foreach($name in $files){
        if($payload[$name] -ne (Get-Item -LiteralPath $name).Length){throw "Wrong installer file or size for $name"}
    }
    Copy-Item -LiteralPath .\Source -Destination $app -Recurse
    Copy-Item -LiteralPath ($files+@('Build.ps1','README.md','.gitignore')) -Destination $app
    Copy-Item -LiteralPath .\Source\Browser.html -Destination $html
    [IO.Compression.ZipFile]::CreateFromDirectory($stage,$zip)
    $unpacked=Join-Path $temp 'unpacked'
    [IO.Compression.ZipFile]::ExtractToDirectory($zip,$unpacked)
    foreach($file in Get-ChildItem -LiteralPath $stage -Recurse -File -Force){
        $relative=[IO.Path]::GetRelativePath($stage,$file.FullName)
        $copy=Join-Path $unpacked $relative
        if((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $copy).Hash){
            throw "ZIP verification failed for $relative"
        }
    }
    New-Item -ItemType Directory -Path $dest | Out-Null
    Copy-Item -LiteralPath $zip,$msi,$html -Destination $dest
    Write-Output "Verified installer metadata and ZIP contents in $dest"
} finally {Pop-Location}
