param([ValidateSet('Start','Stop')][string]$Action='Start',[switch]$NoBrowser)
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $projectRoot
$run=Join-Path $projectRoot '.runtime'
$null=New-Item -Force -ItemType Directory -Path $run
$record=Join-Path $run 'processes.json'
$front=Join-Path $projectRoot 'frontend'
$python=Join-Path $projectRoot '.venv\Scripts\python.exe'
if(Test-Path -LiteralPath '.env'){
 foreach($line in [IO.File]::ReadAllLines((Join-Path $projectRoot '.env'))){
  if($line -match '^([A-Za-z_][A-Za-z0-9_]*)=(.*)$'){[Environment]::SetEnvironmentVariable($matches[1],$matches[2].Trim().Trim('"').Trim("'"),'Process')}
 }
}
$apiPort=8173
$webPort=5173
if($env:TREASURE_API_PORT){$apiPort=[int]$env:TREASURE_API_PORT}
if($env:TREASURE_WEB_PORT){$webPort=[int]$env:TREASURE_WEB_PORT}
$env:TREASURE_API="http://127.0.0.1:$apiPort"
$address="http://localhost:$webPort/"
function Owned($r){
 $p=Get-Process -Id $r.id -ErrorAction SilentlyContinue
 $expected=$r.path
 if(!$expected -and $r.kind -eq 'web'){$expected=(Get-Command node.exe -ErrorAction SilentlyContinue).Source}
 if(!$expected -and $r.kind -eq 'api'){$expected=$python}
 if($p -and $expected -and $p.StartTime.ToUniversalTime().Ticks.ToString() -eq $r.born -and $p.Path -eq $expected){return $p}
}
$records=@()
if(Test-Path -LiteralPath $record){$existing=ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($record)); foreach($item in $existing){if($item.kind){$records+=@($item)}elseif($item.value){$records+=@($item.value)}}}
foreach($r in $records){
 if(!$r.port -and (Owned $r)){
  $commandLine=(Get-CimInstance Win32_Process -Filter ("ProcessId="+$r.id)).CommandLine
  if($commandLine -match '--port\s+(\d+)'){$r | Add-Member -NotePropertyName port -NotePropertyValue ([int]$matches[1])}
 }
}
function Stop-Owned($r){
 $p=Owned $r
 if($p){
  # Windows venv and Vite can launch child processes. The root is checked by PID, executable and start time.
  & taskkill.exe /PID $p.Id /T /F | Out-Null
 }
}
if($Action -eq 'Stop'){
 foreach($r in $records){Stop-Owned $r}
 [IO.File]::WriteAllText($record,'[]')
 Write-Host 'Game services stopped.'
 exit 0
}
function Ready($kind){
 try{
  $base=$env:TREASURE_API
  if($kind -eq 'web'){
   $base="http://127.0.0.1:$webPort"
   if(!(Invoke-WebRequest -UseBasicParsing -Uri "$base/" -TimeoutSec 2).Content.Contains('The Lost Treasure')){return $false}
  }
  $health=Invoke-RestMethod -Uri "$base/api/health" -TimeoutSec 2
  return $health.application -eq 'the-lost-treasure' -and $health.ranking -eq 'completion_time'
 }catch{return $false}
}
function Save-Records{[IO.File]::WriteAllText($record,(ConvertTo-Json -InputObject @($script:records) -Compress))}
$started=@()
function Launch($kind,$exe,$arguments,$cwd,$port){
 $prior=$script:records | Where-Object {$_.kind -eq $kind -and $_.port -eq $port -and (Owned $_)} | Select-Object -First 1
 if($prior){if(Ready $kind){return};throw "$kind has an owned process that is not ready. Check .runtime logs or run STOP_GAME.bat."}
 $tcp=New-Object Net.Sockets.TcpClient
 try{if($tcp.ConnectAsync('127.0.0.1',$port).Wait(350) -and $tcp.Connected){throw "Port $port is in use. Set the game's port in .env or close the conflicting service."}}catch [System.AggregateException]{}finally{$tcp.Dispose()}
 $process=Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $cwd -WindowStyle Hidden -RedirectStandardOutput (Join-Path $run "$kind-$port.out.log") -RedirectStandardError (Join-Path $run "$kind-$port.err.log") -PassThru
 $process.Refresh()
 $r=[pscustomobject]@{kind=$kind;port=$port;id=$process.Id;born=$process.StartTime.ToUniversalTime().Ticks.ToString();path=(Resolve-Path -LiteralPath $exe).Path}
 $script:records=@($script:records | Where-Object {($_.kind -ne $kind -or $_.port -ne $port) -and (Owned $_)})+@($r)
 $script:started+=@($r)
 Save-Records
 for($i=0;$i -lt 75;$i++){if(Ready $kind){return};if($process.HasExited){break};Start-Sleep -Milliseconds 400}
 throw "$kind failed to start. See $run\$kind-$port.err.log"
}
try{
 if(!(Get-Command node.exe -ErrorAction SilentlyContinue)){throw 'Install Node.js 22.12+ or Node.js 24 and run again.'}
 if(!(Test-Path -LiteralPath $python)){
  $py=Get-Command python.exe -ErrorAction Stop
  & $py.Source -m venv .venv
  if($LASTEXITCODE -ne 0){throw 'Could not create the Python environment. Install Python 3.12.'}
 }
 & $python -c "import sys,importlib.util as u;sys.exit(not all(u.find_spec(name) for name in ('fastapi','uvicorn','psycopg')))"
 if($LASTEXITCODE -ne 0){& $python -m pip install -r backend/requirements.txt;if($LASTEXITCODE -ne 0){throw 'Python dependency installation failed.'}}
 if(!(Test-Path -LiteralPath (Join-Path $front 'node_modules\vite\bin\vite.js'))){
  Push-Location $front
  try{& npm.cmd ci --no-audit --no-fund;if($LASTEXITCODE -ne 0){throw 'npm ci failed.'}}finally{Pop-Location}
 }
 Launch 'api' $python @('-m','uvicorn','app.main:app','--host','127.0.0.1','--port',"$apiPort",'--timeout-keep-alive','30') (Join-Path $projectRoot 'backend') $apiPort
 Launch 'web' (Get-Command node.exe).Source @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',"$webPort",'--strictPort') $front $webPort
 Write-Host "Play The Lost Treasure at $address"
 if(!$NoBrowser){Start-Process $address}
}catch{
 foreach($r in $started){Stop-Owned $r}
 Write-Host $_.Exception.Message -ForegroundColor Red
 exit 1
}

