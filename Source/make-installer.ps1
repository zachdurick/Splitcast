# Run build.ps1 first. This uses Windows Installer and makecab on Windows x64.
param([string]$Destination)
$ErrorActionPreference='Stop'
$folder=Split-Path $PSScriptRoot -Parent
if(!$Destination){$Destination=Join-Path (Split-Path $folder -Parent) 'Splitcast-2.1.6-Setup.msi'}
$Destination=[IO.Path]::GetFullPath($Destination)
if(Test-Path -LiteralPath $Destination){throw "Choose a new output filename."}
$work=Join-Path ([IO.Path]::GetTempPath()) ('SplitcastPackage-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Push-Location $work
try {
$files=[ordered]@{AppFile='Splitcast.exe';CoreFile='Microsoft.Web.WebView2.Core.dll';LoaderFile='WebView2Loader.dll';GuideFile='Start-Here.txt'}
$short=@{AppFile='SPLIT.EXE';CoreFile='WVCORE.DLL';LoaderFile='WVLOAD.DLL';GuideFile='START.TXT'}
$directives=@('.OPTION EXPLICIT','.Set CabinetNameTemplate=App.cab','.Set CompressionType=MSZIP','.Set Cabinet=on','.Set Compress=on','.Set MaxDiskSize=0','.Set DiskDirectoryTemplate=.','.Set FolderSizeThreshold=0')
foreach($key in $files.Keys){
    $inputPath=Join-Path $folder $files[$key]
    Copy-Item -LiteralPath $inputPath -Destination (Join-Path $work $key)
    $directives+=$key
}
Set-Content -Path package.ddf -Encoding ascii -Value $directives
& makecab.exe /F package.ddf | Out-Null
if($LASTEXITCODE -or !(Test-Path -LiteralPath 'App.cab')){throw 'Cabinet creation failed.'}
$installer=New-Object -ComObject WindowsInstaller.Installer
$db=$installer.OpenDatabase((Join-Path $work 'Install.msi'),3)
function Invoke-PackageSql([string]$sql){
    $view=$db.OpenView($sql)
    $view.Execute()
    $view.Close()
}
function New-PackageTable([string]$name,[string]$fields,[string]$keys){
    $def=($fields.Split(',')|ForEach-Object {$k,$v=$_.Trim().Split(' ',2); $q+$k+$q+' '+$v}) -join ','
    $primary=($keys.Split(',')|ForEach-Object {$q+$_+$q}) -join ','
    Invoke-PackageSql ("CREATE TABLE "+$q+$name+$q+" ("+$def+" PRIMARY KEY "+$primary+")")
}
function Add-PackageRow([string]$name,[object[]]$values){
    $v=$db.OpenView('SELECT * FROM '+$q+$name+$q)
    $v.Execute()
    $record=$installer.CreateRecord($values.Length)
    for($i=0;$i -lt $values.Length;$i++){
        $x=$values[$i]
        if($null -eq $x){continue}
        if($x -is [int]){$record.IntegerData($i+1)=$x}
        elseif($x -is [IO.FileInfo]){$record.SetStream($i+1,$x.FullName)}
        else{$record.StringData($i+1)=[string]$x}
    }
    try{$v.Modify(1,$record)}catch{throw "Insert into $name ($($values -join ', ')) failed. $_"}
    $v.Close()
}
$q=[string][char]96
New-PackageTable 'Property' 'Property CHAR(72) NOT NULL,Value CHAR(0) NOT NULL LOCALIZABLE' 'Property'
$upgrade='{77EBDF8E-6810-4663-B677-377B7F6B3FE0}'
$properties=[ordered]@{
  ProductCode='{32E69D00-73C7-44C9-8621-9129D118CF1F}';ProductVersion='2.1.6';UpgradeCode=$upgrade
  ProductName='Splitcast';ProductLanguage='1033';Manufacturer='Splitcast';INSTALLLEVEL='1'
  ARPNOMODIFY='1';ARPPRODUCTICON='App.exe';SecureCustomProperties='OLDERAPP;NEWERAPP'
  DefaultUIFont='Body'
}
foreach($key in $properties.Keys){Add-PackageRow 'Property' @($key,$properties[$key])}
New-PackageTable 'Directory' 'Directory CHAR(72) NOT NULL,Directory_Parent CHAR(72),DefaultDir CHAR(255) NOT NULL LOCALIZABLE' 'Directory'
Add-PackageRow 'Directory' @('TARGETDIR',$null,'SourceDir')
foreach($key in 'LocalAppDataFolder','DesktopFolder','ProgramMenuFolder'){Add-PackageRow 'Directory' @($key,'TARGETDIR','.')}
Add-PackageRow 'Directory' @('ProgramsRoot','LocalAppDataFolder','Programs')
Add-PackageRow 'Directory' @('INSTALLDIR','ProgramsRoot','SPLITCAS|Splitcast')
New-PackageTable 'Feature' 'Feature CHAR(38) NOT NULL,Feature_Parent CHAR(38),Title CHAR(64) LOCALIZABLE,Description CHAR(255) LOCALIZABLE,Display SHORT,Level SHORT NOT NULL,Directory_ CHAR(72),Attributes SHORT NOT NULL' 'Feature'
Add-PackageRow 'Feature' @('Player',$null,'Splitcast','Multiview sports player',1,1,'INSTALLDIR',8)
New-PackageTable 'Component' 'Component CHAR(72) NOT NULL,ComponentId CHAR(38),Directory_ CHAR(72) NOT NULL,Attributes SHORT NOT NULL,Condition CHAR(255),KeyPath CHAR(72)' 'Component'
New-PackageTable 'FeatureComponents' 'Feature_ CHAR(38) NOT NULL,Component_ CHAR(72) NOT NULL' 'Feature_,Component_'
New-PackageTable 'Registry' 'Registry CHAR(72) NOT NULL,Root SHORT NOT NULL,Key CHAR(255) NOT NULL LOCALIZABLE,Name CHAR(255) LOCALIZABLE,Value CHAR(0) LOCALIZABLE,Component_ CHAR(72) NOT NULL' 'Registry'
Add-PackageRow 'Component' @('Application','{4F4F7755-3935-402C-9496-1D5874E62516}','INSTALLDIR',260,$null,'UserInstall')
Add-PackageRow 'Registry' @('UserInstall',1,'Software\Splitcast','InstallFolder','[INSTALLDIR]','Application')
Add-PackageRow 'FeatureComponents' @('Player','Application')
New-PackageTable 'File' 'File CHAR(72) NOT NULL,Component_ CHAR(72) NOT NULL,FileName CHAR(255) NOT NULL LOCALIZABLE,FileSize LONG NOT NULL,Version CHAR(72),Language CHAR(20),Attributes SHORT,Sequence SHORT NOT NULL' 'File'
$seq=0
foreach($key in $files.Keys){
   $seq++
   $file=Get-Item -LiteralPath (Join-Path $folder $files[$key])
   $version=$null
   if($key -ne 'GuideFile'){$version=$installer.FileVersion($file.FullName,$false)}
   Add-PackageRow 'File' @($key,'Application',($short[$key]+'|'+$files[$key]),[int]$file.Length,$version,$null,512,$seq)
}
New-PackageTable 'Media' 'DiskId SHORT NOT NULL,LastSequence SHORT NOT NULL,DiskPrompt CHAR(64) LOCALIZABLE,Cabinet CHAR(255),VolumeLabel CHAR(32),Source CHAR(72)' 'DiskId'
Add-PackageRow 'Media' @(1,$seq,$null,'#App.cab',$null,$null)
Add-PackageRow '_Streams' @('App.cab',(Get-Item -LiteralPath 'App.cab'))
New-PackageTable 'Icon' 'Name CHAR(72) NOT NULL,Data OBJECT NOT NULL' 'Name'
Add-PackageRow 'Icon' @('App.exe',(Get-Item -LiteralPath (Join-Path $folder 'Splitcast.exe')))
New-PackageTable 'Shortcut' 'Shortcut CHAR(72) NOT NULL,Directory_ CHAR(72) NOT NULL,Name CHAR(128) NOT NULL LOCALIZABLE,Component_ CHAR(72) NOT NULL,Target CHAR(72) NOT NULL,Arguments CHAR(255),Description CHAR(255) LOCALIZABLE,Hotkey SHORT,Icon_ CHAR(72),IconIndex SHORT,ShowCmd SHORT,WkDir CHAR(72)' 'Shortcut'
foreach($dest in 'DesktopFolder','ProgramMenuFolder'){
    Add-PackageRow 'Shortcut' @(('Link'+$dest),$dest,'SPLITCAS|Splitcast','Application','[#AppFile]',$null,'Watch up to four games together',$null,'App.exe',0,1,'INSTALLDIR')
}
New-PackageTable 'Upgrade' 'UpgradeCode CHAR(38) NOT NULL,VersionMin CHAR(20),VersionMax CHAR(20),Language CHAR(255),Attributes LONG NOT NULL,Remove CHAR(255),ActionProperty CHAR(72) NOT NULL' 'UpgradeCode,VersionMin,VersionMax,Language,Attributes'
Add-PackageRow 'Upgrade' @($upgrade,$null,'2.1.6',$null,1,$null,'OLDERAPP')
Add-PackageRow 'Upgrade' @($upgrade,'2.1.6',$null,$null,2,$null,'NEWERAPP')
New-PackageTable 'LaunchCondition' 'Condition CHAR(255) NOT NULL,Description CHAR(255) NOT NULL LOCALIZABLE' 'Condition'
Add-PackageRow 'LaunchCondition' @('Installed OR (VersionNT64 AND VersionNT >= 603)','Splitcast requires 64-bit Windows 10 or later.')
Add-PackageRow 'LaunchCondition' @('Installed OR NOT NEWERAPP','A newer version of Splitcast is already installed.')

# Native MSI dialogs. Basic and silent modes use the standard Windows Installer UI.
New-PackageTable 'TextStyle' 'TextStyle CHAR(72) NOT NULL,FaceName CHAR(32) NOT NULL LOCALIZABLE,Size SHORT NOT NULL,Color LONG,StyleBits SHORT' 'TextStyle'
Add-PackageRow 'TextStyle' @('Body','Segoe UI',9,$null,0)
Add-PackageRow 'TextStyle' @('Heading','Segoe UI',16,$null,1)
New-PackageTable 'Dialog' 'Dialog CHAR(72) NOT NULL,HCentering SHORT NOT NULL,VCentering SHORT NOT NULL,Width SHORT NOT NULL,Height SHORT NOT NULL,Attributes LONG,Title CHAR(128) LOCALIZABLE,Control_First CHAR(50) NOT NULL,Control_Default CHAR(50),Control_Cancel CHAR(50)' 'Dialog'
New-PackageTable 'Control' 'Dialog_ CHAR(72) NOT NULL,Control CHAR(50) NOT NULL,Type CHAR(20) NOT NULL,X SHORT NOT NULL,Y SHORT NOT NULL,Width SHORT NOT NULL,Height SHORT NOT NULL,Attributes LONG,Property CHAR(50),Text CHAR(0) LOCALIZABLE,Control_Next CHAR(50),Help CHAR(50) LOCALIZABLE' 'Dialog_,Control'
New-PackageTable 'ControlEvent' 'Dialog_ CHAR(72) NOT NULL,Control_ CHAR(50) NOT NULL,Event CHAR(50) NOT NULL,Argument CHAR(255) NOT NULL,Condition CHAR(255),Ordering SHORT' 'Dialog_,Control_,Event,Argument,Condition'
foreach($id in 'Welcome','Complete'){
    $first=$id -eq 'Welcome'
    $heading=if($first){'Install Splitcast 2.1.6'}else{'Splitcast is ready'}
    $summary=if($first){'Watch up to four games in one window. Setup will install Splitcast for your Windows account and add shortcuts to the desktop and Start menu.'}else{'Open Splitcast from the desktop or Start menu. Your previous bookmarks and viewing preferences stay on this computer.'}
    $hint=if($first){'Close any running copy first. Microsoft Edge WebView2 Runtime is required to play games.'}else{'Pick your games in the guide. Select the arrow beside the screen counts to try a different layout.'}
    $action=if($first){'&Install'}else{'&Finish'}
    $back=if($first){'Cancel'}else{'Go'}
    $x=if($first){192}else{271}
    Add-PackageRow 'Dialog' @($id,50,50,360,212,3,'Splitcast Setup','Go','Go',$back)
    Add-PackageRow 'Control' @($id,'Title','Text',20,16,320,31,3,$null,('{'+[char]92+'Heading}'+$heading),$null,$null)
    Add-PackageRow 'Control' @($id,'Intro','Text',20,58,320,51,3,$null,$summary,$null,$null)
    Add-PackageRow 'Control' @($id,'Hint','Text',20,115,320,40,3,$null,$hint,$null,$null)
    Add-PackageRow 'Control' @($id,'Divider','Line',0,162,360,1,1,$null,$null,$null,$null)
    Add-PackageRow 'Control' @($id,'Go','PushButton',$x,176,70,21,3,$null,$action,$back,$null)
    Add-PackageRow 'ControlEvent' @($id,'Go','EndDialog','Return','1',1)
    if($first){
        Add-PackageRow 'Control' @($id,'Cancel','PushButton',271,176,70,21,3,$null,'&Cancel','Go',$null)
        Add-PackageRow 'ControlEvent' @($id,'Cancel','EndDialog','Exit','1',1)
    }
}
$cost='CostInitialize:800 FileCost:900 CostFinalize:1000'
$init='FindRelatedProducts:25 LaunchConditions:100 ValidateProductID:700 '+$cost+' MigrateFeatureStates:1200'
$execute=$init+' InstallValidate:1400 InstallInitialize:1500 RemoveExistingProducts:1510 ProcessComponents:1600 UnpublishFeatures:1800 RemoveShortcuts:3200 RemoveRegistryValues:3400 RemoveFiles:3500 InstallFiles:4000 CreateShortcuts:4500 WriteRegistryValues:5000 RegisterUser:6000 RegisterProduct:6100 PublishFeatures:6300 PublishProduct:6400 InstallFinalize:6600'
$ui=$init+' Welcome:1290 ExecuteAction:1300 Complete:-1'
$sequences=[ordered]@{
    InstallExecuteSequence=$execute;InstallUISequence=$ui
    AdminExecuteSequence=($cost+' InstallValidate:1400 InstallInitialize:1500 InstallAdminPackage:3900 InstallFiles:4000 InstallFinalize:6600')
    AdminUISequence=($cost+' ExecuteAction:1300')
}
foreach($name in $sequences.Keys){
    New-PackageTable $name 'Action CHAR(72) NOT NULL,Condition CHAR(255),Sequence SHORT' 'Action'
    foreach($entry in $sequences[$name].Split(' ')){
        $action,$pos=$entry.Split(':')
        $cond=if($action -in 'Welcome','Complete'){'NOT Installed AND NOT REMOVE'}elseif($action -eq 'RemoveExistingProducts'){'OLDERAPP'}else{$null}
        Add-PackageRow $name @($action,$cond,[int]$pos)
    }
}
$info=$db.SummaryInformation(12)
$info.Property(1)=1252
$info.Property(2)='Installation Database'
$info.Property(3)='Splitcast 2.1.6'
$info.Property(4)='Splitcast'
$info.Property(5)='Installer, MSI, Splitcast'
$info.Property(7)='x64;1033'
$info.Property(9)=[Guid]::NewGuid().ToString('B').ToUpperInvariant()
$info.Property(14)=500
$info.Property(15)=10
$info.Property(18)='Windows Installer'
$info.Property(19)=2
$info.Persist()
$db.Commit()
[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($info)
[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($db)
[GC]::Collect()
[GC]::WaitForPendingFinalizers()
Copy-Item -LiteralPath (Join-Path $work 'Install.msi') -Destination $Destination
Write-Output $Destination
} finally {Pop-Location}
