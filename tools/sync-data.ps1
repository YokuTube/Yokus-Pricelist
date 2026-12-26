<#
  Yokus Store - Daten automatisch aktualisieren
  (Datei bewusst ohne Umlaute: Windows PowerShell 5.1 liest sonst falsch.)

  Kopiert die RICS-JSON-Dateien aus dem Spiel nach data/, prueft sie und laedt sie hoch,
  wenn sich etwas geaendert hat. Aendert sich nichts, passiert nichts.

  Normal:          powershell -ExecutionPolicy Bypass -File tools\sync-data.ps1
  Nur testen:      ... -DryRun   (zeigt, was passieren wuerde, aendert nichts)
  Ohne Hochladen:  ... -NoPush   (kopiert und committet nur lokal)

  Es werden NUR die unten genannten Dateien kopiert (keine Zuschauerdaten, keine Zugangsdaten).
#>
[CmdletBinding()]
param(
  [string]$ConfigDir = "$env:USERPROFILE\AppData\LocalLow\Ludeon Studios\RimWorld by Ludeon Studios\Config\CAP_ChatInteractive",
  [string]$RepoDir = '',
  [switch]$DryRun,
  [switch]$NoPush
)

$ErrorActionPreference = 'Stop'
if (-not $RepoDir) { $RepoDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path) }

# Ausschliesslich diese Dateien duerfen aus dem Spielordner auf die Seite.
$Allowed = 'StoreItems.json', 'Incidents.json', 'Traits.json', 'RaceSettings.json', 'Weather.json', 'ActiveMods.json', 'CommandSettings.json', 'RICSExtras_Labels.json'
# Von Hand gepflegte Dateien in data/: Aenderungen daran gehen beim Hochladen mit.
$HandMade = 'commands.json', 'event-notes.json', 'choices.json', 'picks.json', 'site-config.json'
# Vom Skript erzeugt
$Built = 'meta.json', 'store.json', 'changes.json'

function Log($m) { Write-Host ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) }

# Git aufrufen: Meldungen von git duerfen das Skript nicht abbrechen (Windows PowerShell 5.1 macht sonst aus jeder
# Zeile auf stderr einen Fehler). Ergebnis steht danach in $LASTEXITCODE.
function Git-Quiet([string[]]$GitArgs) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { & git $GitArgs 2>&1 | Where-Object { $_ -isnot [System.Management.Automation.ErrorRecord] } } finally { $ErrorActionPreference = $old }
}

if (-not (Test-Path -LiteralPath $ConfigDir)) { Log "Config-Ordner nicht gefunden: $ConfigDir"; exit 2 }
if (-not (Test-Path -LiteralPath (Join-Path $RepoDir '.git'))) { Log "Kein Git-Repo: $RepoDir"; exit 2 }

$dataDir = Join-Path $RepoDir 'data'
$changed = @()

foreach ($name in $Allowed) {
  $src = Join-Path $ConfigDir $name
  $dst = Join-Path $dataDir $name
  if (-not (Test-Path -LiteralPath $src)) { Log "Uebersprungen (fehlt): $name"; continue }

  # RimWorld schreibt die Dateien manchmal gerade: nur nehmen, wenn sie sich kurz nicht aendern und gueltiges JSON sind.
  $len1 = (Get-Item -LiteralPath $src).Length
  Start-Sleep -Milliseconds 1500
  if ((Get-Item -LiteralPath $src).Length -ne $len1) { Log "Wird gerade geschrieben, spaeter wieder: $name"; continue }
  try { $null = Get-Content -LiteralPath $src -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Log "Kein gueltiges JSON, uebersprungen: $name"; continue }

  $same = (Test-Path -LiteralPath $dst) -and ((Get-FileHash -LiteralPath $src).Hash -eq (Get-FileHash -LiteralPath $dst).Hash)
  if ($same) { continue }
  $changed += $name
  if (-not $DryRun) {
    Copy-Item -LiteralPath $src -Destination $dst -Force
    (Get-Item -LiteralPath $dst).LastWriteTime = Get-Date   # sonst kann git eine gleich grosse Datei fuer unveraendert halten
  }
}

# Schon kopiert, aber nie hochgeladen (frueherer Lauf abgebrochen)? Dann jetzt mitnehmen.
Push-Location $RepoDir
try {
  foreach ($name in $Allowed) {
    if (($changed -notcontains $name) -and (Git-Quiet 'status', '--porcelain', '--', "data/$name")) { $changed += $name }
  }
}
finally { Pop-Location }

# Symbole (data/icons/*.png) schreibt das Spiel direkt ins Repo: neue/geaenderte/geloeschte PNGs zaehlen als Aenderung.
$iconDir = Join-Path $dataDir 'icons'
if (Test-Path -LiteralPath $iconDir) {
  Push-Location $RepoDir
  try { $st = Git-Quiet 'status', '--porcelain', '--', 'data/icons/*.png'; if ($st) { $changed += 'icons' } }
  finally { Pop-Location }
}

# Passt die kleine store.json nicht zum letzten Upload (z. B. kam er noch vom alten Skript)? Dann neu bauen und mit hochladen.
$stampOf = { param($file, $key) $p = Join-Path $dataDir $file; if ((Test-Path -LiteralPath $p) -and ((Get-Content -LiteralPath $p -Raw -Encoding UTF8) -match ('"' + $key + '":"([^"]+)"'))) { $Matches[1] } }
if (($changed.Count -eq 0) -and ((& $stampOf 'store.json' 'stamp') -ne (& $stampOf 'meta.json' 'updatedAt'))) { $changed += 'store.json' }

if ($changed.Count -eq 0) {
  # Keine neuen Daten - aber falls ein frueherer Upload gescheitert ist, offene Commits jetzt nachholen.
  Push-Location $RepoDir
  try {
    $ahead = 0
    $up = Git-Quiet 'rev-parse', '--abbrev-ref', '@{u}'
    if ($LASTEXITCODE -eq 0 -and $up) { $ahead = [int](git rev-list --count '@{u}..HEAD') }
    if ($ahead -gt 0 -and -not $DryRun -and -not $NoPush) {
      Git-Quiet 'push', '--quiet'
      if ($LASTEXITCODE -eq 0) { Log "Offene Aenderungen nachgeladen ($ahead)." } else { Log "Nachladen fehlgeschlagen, naechster Versuch folgt." }
    } else { Log "Nichts geaendert." }
  }
  finally { Pop-Location }
  exit 0
}
Log ("Geaendert: " + ($changed -join ', '))
if ($DryRun) { Log "DryRun - nichts kopiert oder hochgeladen."; exit 0 }

# Zeitstempel fuer die Seite ("Stand: ...") und als Cache-Schluessel
$meta = [ordered]@{ updatedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'); files = $changed }
($meta | ConvertTo-Json -Compress) | Set-Content -LiteralPath (Join-Path $dataDir 'meta.json') -Encoding UTF8

# Kleine Datei fuer schnelles Laden und Liste der Aenderungen. Geht das schief, laedt die Seite einfach die grossen Dateien.
try { & (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'build-store.ps1') -RepoDir $RepoDir }
catch { Log "store.json konnte nicht gebaut werden (Upload geht trotzdem): $_" }

Push-Location $RepoDir
try {
  Git-Quiet 'pull', '--rebase', '--autostash', '--quiet' | Out-Null
  if ($LASTEXITCODE -ne 0) {
    # Kein Netz oder Konflikt: nichts halb stehen lassen. Der Commit unten geht trotzdem, der Upload folgt beim naechsten Mal.
    Git-Quiet 'rebase', '--abort' | Out-Null
    Log "Abgleich mit GitHub hat nicht geklappt, ich versuche es trotzdem."
  }
  # Nur die bekannten Dateien, nie alles, was sonst in data/ liegt
  foreach ($name in $Allowed + $HandMade + $Built) {
    if (Test-Path -LiteralPath (Join-Path $dataDir $name)) { Git-Quiet 'add', '--', "data/$name" | Out-Null }
  }
  if (Test-Path -LiteralPath $iconDir) { Git-Quiet 'add', '-A', '--', 'data/icons/*.png' | Out-Null }
  git diff --cached --quiet
  if ($LASTEXITCODE -eq 0) { Log "Git sieht keine Aenderung."; exit 0 }
  Git-Quiet 'commit', '--quiet', '-m', ("Daten aktualisiert: " + ($changed -join ', '))
  if ($NoPush) { Log "Lokal committet (NoPush)."; exit 0 }
  Git-Quiet 'push', '--quiet'
  if ($LASTEXITCODE -ne 0) { throw "git push fehlgeschlagen - beim naechsten Klick wird der Upload nachgeholt" }
  Log "Hochgeladen. Die Seite aktualisiert sich in 1-2 Minuten."
}
finally { Pop-Location }
