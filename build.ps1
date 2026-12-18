<#
  NeuroSim build - produces a portable app folder + zip + Desktop shortcut:
    dist\app\NeuroSim.exe     <- double-click to launch (keep the folder together)
    dist\NeuroSim.zip         <- the same app, zipped for sharing / USB sticks
    Desktop\NeuroSim.lnk      <- single-click launch from the Desktop

  Why .NET Framework 4.8? It is built into every Windows 10/11 PC, so student
  machines need no runtime install and stay fast/light (~1 MB total).
  The UI is HTML/CSS/JS rendered by Microsoft Edge WebView2 (also inbox).

  Requirements to BUILD: .NET SDK on Windows (6.0 or newer).
  Internet is only needed the first time, to fetch the WebView2 NuGet package.

  By default this does not touch your Desktop. Pass -Shortcut to create the
  single-click NeuroSim shortcut (BUILD.bat does this for you).
#>
param([switch]$Shortcut)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$proj = Join-Path $root 'src\NeuroSim\NeuroSim.csproj'
$dist = Join-Path $root 'dist'
$app  = Join-Path $dist 'app'

if (Test-Path $dist) { Remove-Item $dist -Recurse -Force }
New-Item -ItemType Directory -Force $app | Out-Null

Write-Host 'Building NeuroSim (net48, x64)...' -ForegroundColor Cyan
dotnet build $proj -c Release -o $app | Select-Object -Last 4

# Trim the output to the essential portable set.
Remove-Item (Join-Path $app '*.pdb') -ErrorAction SilentlyContinue
Remove-Item (Join-Path $app 'runtimes') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $app 'Microsoft.Web.WebView2.Wpf.dll') -Force -ErrorAction SilentlyContinue

$exe = Join-Path $app 'NeuroSim.exe'
if (-not (Test-Path $exe)) { throw "Build failed: $exe not found." }
$files = Get-ChildItem $app -File
$totalMB = [math]::Round(($files | Measure-Object Length -Sum).Sum / 1MB, 2)
Write-Host "Built portable app: $app ($totalMB MB, $($files.Count) files)" -ForegroundColor Green

# Web version: identical UI, just open index.html in any browser.
$web = Join-Path $dist 'web'
New-Item -ItemType Directory -Force $web | Out-Null
Copy-Item (Join-Path $root 'src\NeuroSim\wwwroot\*') $web -Force
Write-Host "Web version: $web (double-click index.html)" -ForegroundColor Green

$zip = Join-Path $dist 'NeuroSim.zip'
Compress-Archive -Path (Join-Path $app '*') -DestinationPath $zip -Force
Write-Host "Zip: $zip ($([math]::Round((Get-Item $zip).Length/1KB)) KB)" -ForegroundColor Green

$webZip = Join-Path $dist 'NeuroSim-web.zip'
Compress-Archive -Path (Join-Path $web '*') -DestinationPath $webZip -Force
Write-Host "Web zip: $webZip ($([math]::Round((Get-Item $webZip).Length/1KB)) KB)" -ForegroundColor Green

if ($Shortcut) {
    $desktop = [Environment]::GetFolderPath('Desktop')
    $lnk = Join-Path $desktop 'NeuroSim.lnk'
    $ws = New-Object -ComObject WScript.Shell
    $s = $ws.CreateShortcut($lnk)
    $s.TargetPath = $exe
    $s.WorkingDirectory = $app
    $s.IconLocation = "$exe,0"
    $s.Description = 'NeuroSim - learn neural networks by seeing them'
    $s.Save()
    Write-Host "Desktop shortcut created: $lnk" -ForegroundColor Green
}
Write-Host 'Done. Run dist\app\NeuroSim.exe, or open dist\web\index.html in a browser.' -ForegroundColor Cyan
