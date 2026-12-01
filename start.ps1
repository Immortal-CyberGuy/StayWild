[CmdletBinding()]
param([switch]$Check)

$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    Get-Command docker -CommandType Application -ErrorAction Stop | Out-Null
    docker compose version --short
    if ($LASTEXITCODE -ne 0) { throw 'Install the Docker Compose plugin to start Staywild.' }

    $envPath = Join-Path $PSScriptRoot '.env'
    if (-not $env:JWT_SECRET -and -not (Test-Path -LiteralPath $envPath)) {
        $bytes = New-Object byte[] 32
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $secret = [Convert]::ToBase64String($bytes)
        $line = [Text.Encoding]::ASCII.GetBytes("JWT_SECRET=$secret" + [Environment]::NewLine)
        $stream = [IO.File]::Open($envPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        try { $stream.Write($line, 0, $line.Length) } finally { $stream.Dispose() }
        Write-Host 'Created the root .env with a private signing key.'
    }

    docker compose -f docker-compose.yml config --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Check the root .env and Docker Compose configuration.' }
    if ($Check) {
        Write-Host 'Compose configuration validated.'
        return
    }

    docker compose -f docker-compose.yml up --build --wait
    if ($LASTEXITCODE -ne 0) { throw 'Startup failed. Inspect docker compose ps and docker compose logs.' }
    Write-Host 'Open Staywild at http://localhost:3000'
} finally {
    Pop-Location
}
