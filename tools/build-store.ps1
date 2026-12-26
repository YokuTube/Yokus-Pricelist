<#
  Baut die kleine Datei data/store.json (nur verkaufte Items) und data/changes.json (Plaketten "neu"/"billiger").
  (Datei bewusst ohne Umlaute: Windows PowerShell 5.1 liest sonst falsch.)

  Wird von sync-data.ps1 bei jedem Hochladen aufgerufen. Von Hand (z. B. nach einer Aenderung an StoreItems.json):
    powershell -ExecutionPolicy Bypass -File tools\build-store.ps1

  Die Seite nutzt store.json nur, wenn "stamp" zu data/meta.json passt - sonst laedt sie die grossen Dateien.
  Eine fehlende oder alte store.json macht also nichts kaputt, nur langsamer.
#>
[CmdletBinding()]
param(
  [string]$RepoDir = '',
  [string]$OldRef = 'HEAD',     # Vergleichsstand fuer changes.json: der letzte Commit
  [int]$Keep = 10               # so viele Uploads merkt sich changes.json
)

$ErrorActionPreference = 'Stop'
if (-not $RepoDir) { $RepoDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path) }
$dataDir = Join-Path $RepoDir 'data'

function Read-Json($name) {
  $p = Join-Path $dataDir $name
  if (-not (Test-Path -LiteralPath $p)) { return $null }
  Get-Content -LiteralPath $p -Raw -Encoding UTF8 | ConvertFrom-Json
}
function Write-Json($name, $value) {
  $text = $value | ConvertTo-Json -Compress -Depth 8
  [System.IO.File]::WriteAllText((Join-Path $dataDir $name), $text + "`n", (New-Object System.Text.UTF8Encoding $false))
}
# Alter Stand einer Datei aus git. Umlaute koennen dabei verfaelscht sein - gebraucht werden nur DefNames, Preise und Schalter.
function Read-Old($name) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  Push-Location $RepoDir
  try { $lines = & git 'show' "${OldRef}:data/$name" 2>&1 | Where-Object { $_ -isnot [System.Management.Automation.ErrorRecord] }; $ok = $LASTEXITCODE -eq 0 }
  finally { Pop-Location; $ErrorActionPreference = $old }
  if (-not $ok -or -not $lines) { return $null }
  $text = $lines -join "`n"
  $text.Substring($text.IndexOf('{')) | ConvertFrom-Json
}
function Get-Props($obj) { if ($null -eq $obj) { @() } else { @($obj.PSObject.Properties) } }
function Get-Items($file) { if ($file -and $file.PSObject.Properties['items']) { $file.items } else { $file } }

# Gleiche Regeln wie assets/js/shop/data.js: Mod aktiv, Preis > 0 und kaufbar/benutzbar/ausruestbar/anziehbar
function Test-Sold($d) { $d.modactive -eq $true -and $d.BasePrice -gt 0 -and ($d.Enabled -ne $false -or $d.IsUsable -or $d.IsEquippable -or $d.IsWearable) }
function Test-Active($d) { $d.modactive -eq $true -and $d.Enabled -ne $false -and $d.BaseCost -gt 0 }

# DefName -> Preis (nur, was es zu kaufen gibt)
function Get-Prices($entries, $test, $priceField) {
  $out = @{}
  foreach ($p in Get-Props $entries) { if (& $test $p.Value) { $out[$p.Name] = $p.Value.$priceField } }
  $out
}
# { DefName: [alter Preis, neuer Preis] }, $null = gab es nicht / gibt es nicht mehr
function Compare-Prices($old, $new) {
  $out = [ordered]@{}
  foreach ($k in ($new.Keys | Sort-Object)) { if (-not $old.ContainsKey($k)) { $out[$k] = @($null, $new[$k]) } elseif ($old[$k] -ne $new[$k]) { $out[$k] = @($old[$k], $new[$k]) } }
  foreach ($k in ($old.Keys | Sort-Object)) { if (-not $new.ContainsKey($k)) { $out[$k] = @($old[$k], $null) } }
  $out
}

$stamp = [string](Read-Json 'meta.json').updatedAt
if ((Get-Content -LiteralPath (Join-Path $dataDir 'meta.json') -Raw -Encoding UTF8) -match '"updatedAt":"([^"]+)"') { $stamp = $Matches[1] }   # PowerShell 7 macht sonst ein Datum daraus
$items = Get-Items (Read-Json 'StoreItems.json')
$labels = Read-Json 'RICSExtras_Labels.json'

# ---------- changes.json ----------
$changes = Read-Json 'changes.json'
$uploads = @(if ($changes) { $changes.uploads })
$sets = @(
  @{ key = 'items'; file = 'StoreItems.json'; test = ${function:Test-Sold}; price = 'BasePrice' },
  @{ key = 'events'; file = 'Incidents.json'; test = ${function:Test-Active}; price = 'BaseCost' },
  @{ key = 'weather'; file = 'Weather.json'; test = ${function:Test-Active}; price = 'BaseCost' }
)
$entry = [ordered]@{ at = $stamp }
$count = 0
foreach ($s in $sets) {
  $oldFile = Get-Items (Read-Old $s.file)
  $diff = [ordered]@{}
  if ($oldFile) { $diff = Compare-Prices (Get-Prices $oldFile $s.test $s.price) (Get-Prices (Get-Items (Read-Json $s.file)) $s.test $s.price) }
  $entry[$s.key] = $diff
  $count += $diff.Count
}
if ($count -gt 0) {
  $rest = @($uploads | Where-Object { $_ -and [string]$_.at -ne $stamp -and (Get-Date $_.at) -ne (Get-Date $stamp) })
  $uploads = @($entry) + $rest | Select-Object -First $Keep
}
foreach ($u in $uploads) { if ($u.at -is [datetime]) { $u.at = $u.at.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') } }
Write-Json 'changes.json' ([ordered]@{ uploads = @($uploads | Where-Object { $_ }) })

# ---------- store.json ----------
$sold = [ordered]@{}; $names = [ordered]@{}; $descs = [ordered]@{}; $byName = @{}
foreach ($p in Get-Props $items) {
  $d = $p.Value
  if (-not ($d.modactive -eq $true -and $d.BasePrice -gt 0)) { continue }
  # Gleicher Name bei mehreren Items (auch nicht verkauften)? Dann muss der Befehl den DefName benutzen.
  $label = if ($labels.items.($p.Name)) { $labels.items.($p.Name) } elseif ($d.CustomName) { $d.CustomName } else { $p.Name }
  $plain = (($label -replace '<[^>]*>', '') -replace '\s+', '').ToLowerInvariant()
  if (-not $byName.ContainsKey($plain)) { $byName[$plain] = @() }
  $byName[$plain] += $p.Name
  if (-not (Test-Sold $d)) { continue }
  $sold[$p.Name] = $d
  if ($labels.items.($p.Name)) { $names[$p.Name] = $labels.items.($p.Name) }
  if ($labels.itemdesc.($p.Name)) { $descs[$p.Name] = $labels.itemdesc.($p.Name) }
}
$double = @($byName.Values | Where-Object { $_.Count -gt 1 } | ForEach-Object { $_ } | Where-Object { $sold.Contains($_) } | Sort-Object)
Write-Json 'store.json' ([ordered]@{
  stamp = $stamp
  items = $sold
  double = $double
  labels = [ordered]@{
    items = $names; itemdesc = $descs; events = $labels.events; weather = $labels.weather; xenotypes = $labels.xenotypes; races = $labels.races
    icons = @(Get-Props $labels.icons | ForEach-Object { $_.Name })
  }
})
Write-Host ("store.json: {0} von {1} Items, {2} Aenderungen seit dem letzten Upload" -f $sold.Count, @(Get-Props $items).Count, $count)
