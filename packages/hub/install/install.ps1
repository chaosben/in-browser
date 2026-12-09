# Installs the in-browser hub for this user (Windows):
#   irm __ORIGIN__/hub/install.ps1 | iex
# Puts the starter into %LOCALAPPDATA%\in-browser-hub and the command in-browser-hub into the user's PATH.
# The starter writes the command (it looks for the newest Node.js at every start), loads the sync process from the
# site itself (signed) and keeps both up to date. "in-browser-hub remove" takes it all off again.
$ErrorActionPreference = 'Stop'

$Origin = if ($env:IN_BROWSER_ORIGIN) { $env:IN_BROWSER_ORIGIN } else { '__ORIGIN__' }
$Data = if ($env:IN_BROWSER_HUB_HOME) { $env:IN_BROWSER_HUB_HOME } else { Join-Path $env:LOCALAPPDATA 'in-browser-hub' }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 26 or newer is needed (https://nodejs.org).' }
if ([int](& node -p 'process.versions.node.split(".")[0]') -lt 26) { throw "Node.js 26 or newer is needed (this is $(& node --version))." }

New-Item -ItemType Directory -Force -Path $Data | Out-Null
Invoke-WebRequest -UseBasicParsing -Uri "$Origin/hub/starter.js" -OutFile (Join-Path $Data 'starter.js.tmp')
Move-Item -Force (Join-Path $Data 'starter.js.tmp') (Join-Path $Data 'starter.js')
Set-Content -Encoding ascii -Path (Join-Path $Data 'config.json') -Value "{`"origin`":`"$Origin`"}"

$UserPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if (-not (($UserPath -split ';') -contains $Data)) {
	[Environment]::SetEnvironmentVariable('Path', ($UserPath.TrimEnd(';') + ";$Data").TrimStart(';'), 'User')
	$env:Path += ";$Data"
}
# The starter writes the command (in-browser-hub.cmd, launch.ps1) into the data folder, which is in the PATH
$env:IN_BROWSER_HUB_HOME = $Data
& node (Join-Path $Data 'starter.js') update

Write-Host ''
Write-Host 'Installed. Next: in Files open the sync dialog, choose "Add device" and copy the link, then:'
Write-Host '  in-browser-hub pair home "<link>"'
Write-Host '  in-browser-hub install home'
