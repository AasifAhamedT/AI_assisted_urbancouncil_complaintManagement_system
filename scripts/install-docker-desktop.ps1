# Local Windows setup helper. Version/hash were checked against the official
# Docker.DockerDesktop winget manifest on 2026-11-22. Does not restart Windows.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$setupDirectory = Join-Path $projectRoot 'storage\docker-setup'
New-Item -ItemType Directory -Path $setupDirectory -Force | Out-Null
$setupLog = Join-Path $setupDirectory 'install.log'
$setupStatus = Join-Path $setupDirectory 'status.json'
$dockerInstallerPath = Join-Path $env:TEMP 'DockerDesktop-4.100.0-codex.exe'
$expectedBytes = 625266608
$expectedSha256 = 'CF205D1EBC269F1114BEB03924ED5FDB3763B38732115E3729A791488C3BDE5D'
$installerUrl = 'https://desktop.docker.com/win/main/amd64/246961/Docker%20Desktop%20Installer.exe'

function Set-SetupStatus([string]$state, [string]$message) {
    $downloaded = 0
    if (Test-Path -LiteralPath $dockerInstallerPath) {
        $downloaded = (Get-Item -LiteralPath $dockerInstallerPath).Length
    }
    [ordered]@{
        state = $state
        message = $message
        processId = $PID
        updatedAt = (Get-Date).ToString('o')
        downloadedBytes = $downloaded
        totalBytes = $expectedBytes
    } | ConvertTo-Json | Set-Content -LiteralPath $setupStatus -Encoding utf8
    Add-Content -LiteralPath $setupLog -Value "$(Get-Date -Format o) [$state] $message"
}

try {
    $dockerDesktopPath = Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'
    $dockerCliPath = Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin\docker.exe'
    if (-not (Test-Path -LiteralPath $dockerDesktopPath)) {
        # Resume the verified URL in bounded attempts. A failed/partial transfer
        # is retained; it is never executed. No global winget settings are changed.
        for ($attempt = 1; $attempt -le 24; $attempt++) {
            $existingBytes = 0
            if (Test-Path -LiteralPath $dockerInstallerPath) {
                $existingBytes = (Get-Item -LiteralPath $dockerInstallerPath).Length
            }
            if ($existingBytes -eq $expectedBytes) { break }
            if ($existingBytes -gt $expectedBytes) { throw 'Installer size exceeds the expected size.' }
            Set-SetupStatus 'downloading' "Resuming official Docker installer (attempt $attempt of 24)."
            & curl.exe --fail --location --continue-at - --connect-timeout 30 --max-time 600 --silent --show-error --output $dockerInstallerPath $installerUrl 2>> $setupLog
            $downloadExitCode = $LASTEXITCODE
            if ($downloadExitCode -eq 0) { break }
            Add-Content -LiteralPath $setupLog -Value "Download attempt returned $downloadExitCode; partial file retained."
            Start-Sleep -Seconds 10
        }
        if (-not (Test-Path -LiteralPath $dockerInstallerPath) -or
            (Get-Item -LiteralPath $dockerInstallerPath).Length -ne $expectedBytes) {
            throw 'Download remains incomplete. Partial file is preserved for a later retry.'
        }
        Set-SetupStatus 'verifying' 'Checking the published SHA256 and Windows signing certificate.'
        if ((Get-FileHash -LiteralPath $dockerInstallerPath -Algorithm SHA256).Hash -ne $expectedSha256) {
            throw 'Installer checksum does not match the official manifest; installation stopped.'
        }
        $signature = Get-AuthenticodeSignature -LiteralPath $dockerInstallerPath
        if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Docker') {
            throw 'Installer signature could not be verified as Docker; installation stopped.'
        }
        Set-SetupStatus 'installing' 'Installing Docker Desktop for the current user using WSL 2.'
        $installerProcess = Start-Process -FilePath $dockerInstallerPath -ArgumentList @(
            'install', '--user', '--quiet', '--accept-license', '--backend=wsl-2'
        ) -WindowStyle Hidden -Wait -PassThru
        if ($installerProcess.ExitCode -eq 3010) {
            Set-SetupStatus 'restart_required' 'Docker installation requires a Windows restart. No restart was performed.'
            exit 0
        }
        if ($installerProcess.ExitCode -ne 0) {
            throw "Docker installer returned exit code $($installerProcess.ExitCode)."
        }
    }
    if (-not (Test-Path -LiteralPath $dockerDesktopPath) -or -not (Test-Path -LiteralPath $dockerCliPath)) {
        throw 'Expected per-user Docker Desktop files are not present after installation.'
    }
    Set-SetupStatus 'starting' 'Starting Docker Desktop. Application container verification has not run yet.'
    Start-Process -FilePath $dockerDesktopPath -WindowStyle Hidden | Out-Null
    Set-SetupStatus 'installed' 'Docker Desktop installed and launch requested. Engine readiness and project container verification remain pending.'
} catch {
    Set-SetupStatus 'needs_attention' $_.Exception.Message
    exit 1
}
