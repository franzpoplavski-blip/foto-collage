<#
.SYNOPSIS
  Führt die Browser-Tests der Foto-Collage aus (Edge oder Chrome ohne sichtbares Fenster).

.DESCRIPTION
  Jede Datei tests\*.test.js wird in eine Kopie von index.html eingesetzt (vor </body>).
  Der Test schreibt seine Ergebnisse als Zeilen "PASS ..." / "FAIL ..." / "ERROR ..."
  in <pre id="testout">. Das Skript liest sie über das DevTools-Protokoll aus.
  Benötigt nur PowerShell und Edge, kein Node/Python.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only zoom -Screenshots
#>
param(
  [string]$Only = '',          # nur Tests, deren Dateiname dies enthält
  [switch]$Screenshots,        # Screenshot je Test in den Arbeitsordner schreiben
  [int]$TimeoutSec = 60
)
$ErrorActionPreference = 'Stop'

$root  = Split-Path $PSScriptRoot -Parent
$work  = Join-Path ([IO.Path]::GetTempPath()) 'foto-collage-tests'
New-Item -ItemType Directory -Force $work | Out-Null
$utf8  = New-Object Text.UTF8Encoding $false

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $browser) { throw 'Weder Edge noch Chrome gefunden.' }

$indexHtml = [IO.File]::ReadAllText((Join-Path $root 'index.html'), $utf8)
$cut = $indexHtml.LastIndexOf('</body>')
if ($cut -lt 0) { throw 'index.html enthält kein </body>.' }
# The test pages are in the temp folder. <base> makes them load css, js and lang from the project.
$base = '<base href="' + ([Uri]"$root\").AbsoluteUri + '">'
$head = $indexHtml.IndexOf('<head>') + 6
$indexHtml = $indexHtml.Insert($head, $base)
$cut += $base.Length

function Send-Cdp($ws, [int]$id, [string]$method, $params) {
  $json = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Compress -Depth 6
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  [void]$ws.SendAsync([ArraySegment[byte]]$bytes, 'Text', $true, [Threading.CancellationToken]::None).Wait(10000)
  while ($true) {
    $buf = New-Object byte[] 8388608
    $sb = New-Object Text.StringBuilder
    do {
      $task = $ws.ReceiveAsync([ArraySegment[byte]]$buf, [Threading.CancellationToken]::None)
      if (-not $task.Wait(30000)) { throw "Keine Antwort auf $method" }
      [void]$sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $task.Result.Count))
    } while (-not $task.Result.EndOfMessage)
    $msg = $sb.ToString() | ConvertFrom-Json
    if ($msg.id -eq $id) { return $msg }
  }
}

$tests = Get-ChildItem (Join-Path $PSScriptRoot '*.test.js') | Where-Object { $_.Name -like "*$Only*" } | Sort-Object Name
if (-not $tests) { throw "Keine Tests gefunden (Filter: '$Only')." }

$totalPass = 0; $totalFail = 0; $port = 9400
foreach ($t in $tests) {
  $name = $t.BaseName -replace '\.test$', ''
  $page = Join-Path $work "$name.html"
  $js = [IO.File]::ReadAllText($t.FullName, $utf8)
  [IO.File]::WriteAllText($page, $indexHtml.Substring(0, $cut) + "<script>`n$js`n</script>`n" + $indexHtml.Substring($cut), $utf8)

  $port++
  $profile = Join-Path $work "profil-$name"
  if (Test-Path $profile) { Remove-Item -Recurse -Force $profile }
  $url = 'file:///' + ($page -replace '\\', '/')
  $proc = Start-Process $browser -PassThru -ArgumentList @(
    '--headless', '--disable-gpu', '--no-first-run', '--disable-sync', '--disable-extensions',
    "--user-data-dir=$profile", "--remote-debugging-port=$port", '--window-size=1280,860', $url)
  $lines = @()
  try {
    $target = $null
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while (-not $target -and (Get-Date) -lt $deadline) {
      Start-Sleep -Milliseconds 500
      try { $target = (Invoke-RestMethod "http://127.0.0.1:$port/json") | Where-Object { $_.url -like "*$name.html*" } | Select-Object -First 1 } catch { }
    }
    if (-not $target) { throw 'Browser hat die Testseite nicht geöffnet.' }
    $ws = New-Object System.Net.WebSockets.ClientWebSocket
    [void]$ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait(10000)
    $id = 0; $text = ''
    while (-not $text -and (Get-Date) -lt $deadline) {
      Start-Sleep -Milliseconds 500
      $r = Send-Cdp $ws (++$id) 'Runtime.evaluate' @{ expression = "(document.getElementById('testout')||{}).textContent||''"; returnByValue = $true }
      $text = $r.result.result.value
    }
    if (-not $text) { throw "Zeitüberschreitung nach $TimeoutSec s (Test nicht fertig geworden)." }
    $lines = $text -split "`n"
    if ($Screenshots) {
      $shot = Send-Cdp $ws (++$id) 'Page.captureScreenshot' @{ format = 'png' }
      $shotFile = Join-Path $work "$name.png"
      [IO.File]::WriteAllBytes($shotFile, [Convert]::FromBase64String($shot.result.data))
    }
  } catch {
    $lines = @("ERROR $($_.Exception.Message)")
  } finally {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  }

  $pass = @($lines | Where-Object { $_ -like 'PASS*' }).Count
  $fail = @($lines | Where-Object { $_ -like 'FAIL*' -or $_ -like 'ERROR*' })
  $totalPass += $pass; $totalFail += $fail.Count
  $color = if ($fail.Count) { 'Red' } else { 'Green' }
  Write-Host ("{0,-12} {1,3} bestanden, {2} fehlgeschlagen" -f $name, $pass, $fail.Count) -ForegroundColor $color
  $fail | ForEach-Object { Write-Host "   $_" -ForegroundColor Red }
  if ($Screenshots -and $shotFile) { Write-Host "   Screenshot: $shotFile" }
}

Write-Host ''
Write-Host "Gesamt: $totalPass bestanden, $totalFail fehlgeschlagen" -ForegroundColor $(if ($totalFail) { 'Red' } else { 'Green' })
if ($totalFail) { exit 1 }
