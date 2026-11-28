<#
.SYNOPSIS
    DueTrack local development helper.

.DESCRIPTION
    Builds the backend, starts or stops the backend and the Vite dev server, and reports
    their status. This file contains no credentials and no machine-specific paths.
    Machine-specific toolchain overrides belong in scripts/env.local.ps1 (git-ignored),
    which is loaded automatically when present.

.EXAMPLE
    scripts\dev.cmd build
    scripts\dev.cmd start
    scripts\dev.cmd status
    scripts\dev.cmd stop
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet('build', 'backend', 'frontend', 'start', 'stop', 'status', 'help')]
    [string] $Command = 'help',

    [switch] $Help
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$RepoRoot     = Split-Path -Parent $PSScriptRoot
$BackendDir   = Join-Path $RepoRoot 'backend'
$FrontendDir  = Join-Path $RepoRoot 'frontend'
$RunDir       = Join-Path $RepoRoot '.run'
$JarPath      = Join-Path $BackendDir 'duetrack-web/target/duetrack-web-0.0.1-SNAPSHOT.jar'
$BackendPort  = 8080
$FrontendPort = 5173

$LocalEnv = Join-Path $PSScriptRoot 'env.local.ps1'
if (Test-Path -LiteralPath $LocalEnv) {
    . $LocalEnv
}

function Write-Step { param([string] $Message) Write-Host "[duetrack] $Message" -ForegroundColor Cyan }
function Write-Good { param([string] $Message) Write-Host "[duetrack] $Message" -ForegroundColor Green }
function Write-Note { param([string] $Message) Write-Host "[duetrack] $Message" -ForegroundColor Yellow }
function Fail { param([string] $Message) Write-Host "[duetrack] ERROR: $Message" -ForegroundColor Red; exit 1 }

function Show-Usage {
    @'
DueTrack development helper

Usage:
  scripts\dev.cmd <command>

Commands:
  build       Compile and package the backend (mvn -B -ntp -DskipTests package)
  backend     Start the backend jar only (requires a prior build)
  frontend    Start the Vite dev server only
  start       Build the backend, then start backend and frontend
  stop        Stop backend and frontend processes
  status      Show whether backend (8080) and frontend (5173) are listening
  help        Show this message

The backend must run with 'backend' as its working directory so that Spring Boot
loads the optional ./config/ overrides. This script does that automatically.

Optional machine-local toolchain overrides (scripts/env.local.ps1, git-ignored):
  $env:JAVA_HOME = 'C:\path\to\jdk-21'
  $env:MAVEN_CMD = 'C:\path\to\mvn.cmd'

Logs and PID files are written to .run/ (git-ignored).
'@
}

function Resolve-JavaExe {
    if ($env:JAVA_HOME) {
        $candidate = Join-Path $env:JAVA_HOME 'bin/java.exe'
        if (Test-Path -LiteralPath $candidate) { return $candidate }
    }
    $found = Get-Command java -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }
    Fail 'Java 21 not found. Set JAVA_HOME in scripts\env.local.ps1 or add java to PATH.'
}

function Resolve-MavenCmd {
    if ($env:MAVEN_CMD -and (Test-Path -LiteralPath $env:MAVEN_CMD)) { return $env:MAVEN_CMD }
    $found = Get-Command mvn -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }
    Fail 'Maven not found. Set MAVEN_CMD in scripts\env.local.ps1 or add mvn to PATH.'
}

function Test-Listening {
    param([int] $Port)
    $connections = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
    return ($connections.Count -gt 0)
}

function Initialize-RunDir {
    if (-not (Test-Path -LiteralPath $RunDir)) {
        New-Item -ItemType Directory -Force -Path $RunDir | Out-Null
    }
}

function Invoke-Build {
    $maven = Resolve-MavenCmd
    $java = Resolve-JavaExe
    if (-not $env:JAVA_HOME) {
        $env:JAVA_HOME = Split-Path -Parent (Split-Path -Parent $java)
        $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
    }
    Write-Step 'Building backend: mvn -B -ntp -DskipTests package'
    & $maven -B -ntp -f (Join-Path $BackendDir 'pom.xml') -DskipTests package
    if ($LASTEXITCODE -ne 0) { Fail "Backend build failed (exit code $LASTEXITCODE)." }
    if (-not (Test-Path -LiteralPath $JarPath)) { Fail "Expected jar was not produced: $JarPath" }
    Write-Good "Backend jar ready: $JarPath"
}

function Start-BackendProcess {
    if (Test-Listening $BackendPort) {
        Write-Note "Backend port $BackendPort is already in use; nothing to start."
        return
    }
    if (-not (Test-Path -LiteralPath $JarPath)) { Fail "Jar not found: $JarPath. Run 'dev.cmd build' first." }
    $java = Resolve-JavaExe
    Initialize-RunDir
    $out = Join-Path $RunDir 'backend.out.log'
    $err = Join-Path $RunDir 'backend.err.log'
    Write-Step 'Starting backend (working directory: backend, for ./config/ overrides)'
    $process = Start-Process -FilePath $java `
        -ArgumentList @('-jar', ('"' + $JarPath + '"')) `
        -WorkingDirectory $BackendDir `
        -RedirectStandardOutput $out `
        -RedirectStandardError $err `
        -PassThru -WindowStyle Hidden
    Set-Content -LiteralPath (Join-Path $RunDir 'backend.pid') -Value $process.Id
    Write-Good "Backend started (PID $($process.Id)). Log: $out"
}

function Start-FrontendProcess {
    if (Test-Listening $FrontendPort) {
        Write-Note "Frontend port $FrontendPort is already in use; nothing to start."
        return
    }
    $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npm) { $npm = Get-Command npm -ErrorAction SilentlyContinue }
    if (-not $npm) { Fail 'npm not found. Install Node.js and make sure npm is on PATH.' }
    Initialize-RunDir
    $out = Join-Path $RunDir 'frontend.out.log'
    $err = Join-Path $RunDir 'frontend.err.log'
    Write-Step 'Starting frontend: npm run dev'
    $process = Start-Process -FilePath $npm.Source `
        -ArgumentList @('run', 'dev') `
        -WorkingDirectory $FrontendDir `
        -RedirectStandardOutput $out `
        -RedirectStandardError $err `
        -PassThru -WindowStyle Hidden
    Set-Content -LiteralPath (Join-Path $RunDir 'frontend.pid') -Value $process.Id
    Write-Good "Frontend started (PID $($process.Id)). Log: $out"
}

function Stop-ServiceProcess {
    param([int] $Port, [string] $Name)

    $ids = @()
    $pidFile = Join-Path $RunDir "$Name.pid"
    if (Test-Path -LiteralPath $pidFile) {
        $raw = (Get-Content -LiteralPath $pidFile -Raw).Trim()
        $parsed = 0
        if ([int]::TryParse($raw, [ref] $parsed)) { $ids += $parsed }
        Remove-Item -LiteralPath $pidFile -Force
    }
    $listeners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
    foreach ($listener in $listeners) { $ids += $listener.OwningProcess }
    $ids = @($ids | Sort-Object -Unique)

    if ($ids.Count -eq 0) {
        Write-Note "$Name is not running."
        return
    }
    foreach ($id in $ids) {
        $process = Get-Process -Id $id -ErrorAction SilentlyContinue
        if ($process) {
            Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
            Write-Good "Stopped $Name (PID $id)."
        }
    }
}

function Show-Status {
    $services = @(
        @{ Name = 'backend'; Port = $BackendPort },
        @{ Name = 'frontend'; Port = $FrontendPort }
    )
    foreach ($service in $services) {
        if (Test-Listening $service.Port) {
            Write-Good "$($service.Name): listening on port $($service.Port)"
        } else {
            Write-Note "$($service.Name): not running (port $($service.Port))"
        }
    }
}

if ($Help) { $Command = 'help' }

switch ($Command) {
    'build'    { Invoke-Build }
    'backend'  { Start-BackendProcess }
    'frontend' { Start-FrontendProcess }
    'start'    {
        if (Test-Listening $BackendPort) {
            Write-Note 'Backend already running; skipping rebuild to avoid replacing an in-use jar. Run stop + build to rebuild.'
        } else {
            Invoke-Build
        }
        Start-BackendProcess
        Start-FrontendProcess
        Show-Status
    }
    'stop'     {
        Stop-ServiceProcess -Port $BackendPort -Name 'backend'
        Stop-ServiceProcess -Port $FrontendPort -Name 'frontend'
    }
    'status'   { Show-Status }
    'help'     { Show-Usage }
}
