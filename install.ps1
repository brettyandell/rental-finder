# Installs the rental-finder skill into an agent's personal skills folder.
#   powershell -ExecutionPolicy Bypass -File .\install.ps1 [-Target <name>] [-Destination <skills folder>]
#
#   claude       ~\.claude\skills          Claude Code (terminal, or the Code tab of the Claude desktop app)
#   agents       ~\.agents\skills          ChatGPT desktop app, Codex; also read by Gemini CLI and GitHub Copilot CLI
#   gemini       ~\.gemini\skills          Gemini CLI
#   antigravity  ~\.gemini\config\skills   Google Antigravity
#   copilot      ~\.copilot\skills         GitHub Copilot
#   all          every folder above
#
# -Target picks one of those names (default: claude). -Destination overrides it with any skills folder.
[CmdletBinding(PositionalBinding = $false)]
param(
  [Parameter(Position = 0)][ValidateSet('claude', 'agents', 'gemini', 'antigravity', 'copilot', 'all')][string]$Target = 'claude',
  [string]$Destination,
  [Alias('h')][switch]$Help
)
$ErrorActionPreference = 'Stop'
if ($Help) { Get-Content -LiteralPath $PSCommandPath -TotalCount 11 | ForEach-Object { $_ -replace '^# ?', '' }; exit 0 }

$userHome = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
$known = [ordered]@{
  claude      = [IO.Path]::Combine($userHome, '.claude', 'skills')
  agents      = [IO.Path]::Combine($userHome, '.agents', 'skills')
  gemini      = [IO.Path]::Combine($userHome, '.gemini', 'skills')
  antigravity = [IO.Path]::Combine($userHome, '.gemini', 'config', 'skills')
  copilot     = [IO.Path]::Combine($userHome, '.copilot', 'skills')
}
if ($Destination) { $folders = @($Destination) }
elseif ($Target -eq 'all') { $folders = @($known.Values) }
else { $folders = @($known[$Target]) }

# Prints one plain line and stops, without PowerShell's error decoration.
function Stop-Install([string]$Message) { [Console]::Error.WriteLine($Message); exit 1 }

# True when both paths reach the same folder, however they are spelled (case, slashes, relative paths, links):
# a file made through one path is looked for through the other.
function Test-SameFolder([string]$First, [string]$Second) {
  $probe = Join-Path $First ('.rental-finder-install-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType File -Path $probe | Out-Null
  try { return (Test-Path -LiteralPath (Join-Path $Second (Split-Path $probe -Leaf))) }
  finally { Remove-Item -LiteralPath $probe -Force }
}

# The full path with every link or junction along it replaced by its target.
function Get-RealPath([string]$Path) {
  $p = [IO.Path]::GetFullPath($Path)
  for ($n = 0; $n -lt 40; $n++) {
    $root = [IO.Path]::GetPathRoot($p)
    $parts = $p.Substring($root.Length).Split([char[]]'\/', [StringSplitOptions]::RemoveEmptyEntries)
    $cur = $root
    $next = $null
    for ($i = 0; $i -lt $parts.Count; $i++) {
      $cur = Join-Path $cur $parts[$i]
      $item = Get-Item -LiteralPath $cur -Force -ErrorAction SilentlyContinue
      if (-not $item) { break }
      if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -and $item.Target) {
        $to = @($item.Target)[0]
        if (-not [IO.Path]::IsPathRooted($to)) { $to = Join-Path (Split-Path $cur -Parent) $to }
        foreach ($rest in $parts[($i + 1)..($parts.Count)]) { if ($rest) { $to = Join-Path $to $rest } }
        $next = [IO.Path]::GetFullPath($to)
        break
      }
    }
    if (-not $next) { return $p.TrimEnd('\', '/') }
    $p = $next
  }
  return $p.TrimEnd('\', '/')
}

# True when $Inner is $Outer or inside it. Compares real paths, ignoring case.
function Test-Within([string]$Inner, [string]$Outer) {
  $sep = [IO.Path]::DirectorySeparatorChar
  return ((Get-RealPath $Inner) + $sep).StartsWith((Get-RealPath $Outer) + $sep, [StringComparison]::OrdinalIgnoreCase)
}

# True when the folder $Outer is $Inner or one of the folders above it, for spellings the comparison above
# cannot see (short 8.3 names, substituted drives): a file made in $Outer is looked for through each of them.
function Test-Holds([string]$Outer, [string]$Inner) {
  if (-not (Test-Path -LiteralPath $Outer -PathType Container)) { return $false }
  $probe = Join-Path $Outer ('.rental-finder-install-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType File -Path $probe | Out-Null
  try {
    for ($p = $Inner; $p; $p = Split-Path $p -Parent) {
      if (Test-Path -LiteralPath (Join-Path $p (Split-Path $probe -Leaf))) { return $true }
    }
    return $false
  }
  finally { Remove-Item -LiteralPath $probe -Force }
}

# The real folder, so a link the installer was started through can be removed safely.
$src = Get-RealPath (Join-Path $PSScriptRoot 'skills\rental-finder')
if (-not (Test-Path -LiteralPath (Join-Path $src 'SKILL.md'))) { Stop-Install "Skill source not found at $src" }

foreach ($folder in $folders) {
  # Refuse a destination inside the skill before anything is created there.
  $near = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($folder)
  while ($near -and -not (Test-Path -LiteralPath $near -PathType Container)) { $near = Split-Path $near -Parent }
  if ($near -and (Test-Within $near $src)) { Stop-Install "$folder is inside the skill being installed; choose another folder." }
  if (Test-Path -LiteralPath $folder -PathType Leaf) { Stop-Install "$folder is a file, not a folder." }
  $folder = (New-Item -ItemType Directory -Force -Path $folder).FullName
  # Never remove the copy being installed from.
  if (Test-SameFolder $folder (Split-Path $src -Parent)) { Stop-Install "$folder is this repo's own skills folder; nothing to install there." }
  $dst = Join-Path $folder 'rental-finder'
  $old = Get-Item -LiteralPath $dst -Force -ErrorAction SilentlyContinue
  if ($old) {
    $isLink = [bool]($old.Attributes -band [IO.FileAttributes]::ReparsePoint)
    # Nor a folder that holds it, such as this repo cloned as <skills folder>\rental-finder.
    if (-not $isLink -and ((Test-Within $src $dst) -or (Test-Holds $dst $src))) { Stop-Install "$dst contains the copy being installed from (this repo); move the repo somewhere else, or install to another folder." }
    # A link is removed as a link, never followed into the folder it points to.
    if ($isLink) { $old.Delete() }
    else { Remove-Item -LiteralPath $dst -Recurse -Force }
  }
  Copy-Item -LiteralPath $src -Destination $dst -Recurse
  Write-Host "Installed to $dst"
}
$version = $null
try { $version = (Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '.claude-plugin\plugin.json') | ConvertFrom-Json).version } catch { }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host 'Note: Node.js 18+ not found; the date helper and report generator need it (https://nodejs.org). The search steps still work without it, and assets\report-viewer.html shows a report without Node.' -ForegroundColor Yellow }
Write-Host 'Start a new session to use it.'
if ($version) { Write-Host "rental-finder $version. Created by Brett Yandell" } else { Write-Host 'rental-finder. Created by Brett Yandell' }
