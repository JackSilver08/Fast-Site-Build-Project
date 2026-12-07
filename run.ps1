$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  AI Website Builder - One-Click Runner   " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Ensure .env exists
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "[1/6] Da tao file .env tu .env.example" -ForegroundColor Green
    } else {
        Write-Host "[ERROR] Khong tim thay .env hoac .env.example" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[1/6] File .env da san sang." -ForegroundColor Gray
}

# 2. Check Node.js and pnpm
if (-not (Get-Command "node" -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Chua cai dat Node.js (>= 22). Vui long cai Node.js truoc." -ForegroundColor Red
    exit 1
}

if (-not (Get-Command "pnpm" -ErrorAction SilentlyContinue)) {
    Write-Host "[2/6] Chua thay pnpm, dang tu dong cai dat pnpm@9.15.4..." -ForegroundColor Yellow
    npm install -g pnpm@9.15.4
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] Khong the cai pnpm. Thu chay: corepack enable pnpm" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[2/6] pnpm da san sang." -ForegroundColor Gray
}

# 3. Install dependencies if node_modules missing
if (-not (Test-Path "node_modules") -or -not (Test-Path "apps/web/node_modules") -or -not (Test-Path "apps/web/node_modules/three") -or -not (Test-Path "apps/worker/node_modules/@builder/document-engine") -or -not (Test-Path "apps/worker/node_modules/tailwindcss")) {
    Write-Host "[3/6] Dang cai dat dependencies (pnpm install)..." -ForegroundColor Yellow
    pnpm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] pnpm install that bai." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[3/6] Dependencies da duoc cai dat." -ForegroundColor Gray
}

# 4. Ensure Docker daemon is running
function Test-DockerReady {
    try {
        $null = docker info 2>&1
        return ($LASTEXITCODE -eq 0)
    } catch {
        return $false
    }
}

if (-not (Test-DockerReady)) {
    $dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (Test-Path $dockerDesktop) {
        Write-Host "[4/6] Docker Desktop chua bat, dang khoi dong Docker Desktop..." -ForegroundColor Yellow
        Start-Process $dockerDesktop
        $waited = 0
        while (-not (Test-DockerReady) -and $waited -lt 90) {
            Start-Sleep -Seconds 3
            $waited += 3
            Write-Host "      Dang cho Docker Engine san sang ($waited/90s)..." -ForegroundColor DarkGray
        }
    }
    if (-not (Test-DockerReady)) {
        Write-Host "[ERROR] Docker chua san sang. Hay mo Docker Desktop roi chay lai .\run.ps1" -ForegroundColor Red
        exit 1
    }
}

Write-Host "[4/6] Dang khoi dong PostgreSQL, Redis, MinIO bang Docker..." -ForegroundColor Yellow
docker compose up -d postgres redis minio minio-init
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] docker compose up that bai." -ForegroundColor Red
    exit 1
}

# Wait for PostgreSQL & Redis containers to report healthy
$maxWait = 45
$elapsed = 0
while ($elapsed -lt $maxWait) {
    $pgHealth = (docker inspect --format "{{.State.Health.Status}}" aiwb-postgres 2>$null)
    $rdHealth = (docker inspect --format "{{.State.Health.Status}}" aiwb-redis 2>$null)
    if ($pgHealth -eq "healthy" -and $rdHealth -eq "healthy") {
        break
    }
    Start-Sleep -Seconds 2
    $elapsed += 2
}

if ($pgHealth -ne "healthy") {
    Write-Host "[ERROR] PostgreSQL container chua healthy sau ${maxWait}s." -ForegroundColor Red
    exit 1
}
Write-Host "      Docker containers (postgres, redis, minio) da healthy." -ForegroundColor Green

# 5. Push database schema & seed demo account
Write-Host "[5/6] Dang dong bo schema PostgreSQL & du lieu mau..." -ForegroundColor Yellow
pnpm db:push
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] pnpm db:push that bai." -ForegroundColor Red
    exit 1
}

pnpm db:seed
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] pnpm db:seed that bai." -ForegroundColor Red
    exit 1
}

# 6. Check if port 3000 is already serving this app
$appUrl = "http://localhost:3000"
$alreadyRunning = $false
try {
    $resp = Invoke-WebRequest -Uri "$appUrl/api/health" -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
    if ($resp.StatusCode -eq 200) {
        $alreadyRunning = $true
    }
} catch {
    $alreadyRunning = $false
}

if ($alreadyRunning) {
    Write-Host "[6/6] Ung dung dang chay san tren $appUrl. Dang mo trinh duyet..." -ForegroundColor Green
    Start-Process $appUrl
    exit 0
}

Write-Host "[6/6] Dang khoi dong server (pnpm dev) va tu dong mo trinh duyet..." -ForegroundColor Green
Write-Host "      Nhan Ctrl+C de dung server khi xong." -ForegroundColor DarkGray
Write-Host ""

# Background watcher: wait until Next.js responds on port 3000, then open default browser
$browserJob = Start-Job -ScriptBlock {
    param($url)
    for ($i = 0; $i -lt 90; $i++) {
        Start-Sleep -Seconds 1
        try {
            $res = Invoke-WebRequest -Uri "$url/login" -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
            if ($res.StatusCode -ge 200 -and $res.StatusCode -lt 400) {
                Start-Process $url
                return
            }
        } catch {
            # Server still booting
        }
    }
} -ArgumentList $appUrl

try {
    pnpm dev
} finally {
    if ($browserJob) {
        Stop-Job -Job $browserJob -ErrorAction SilentlyContinue
        Remove-Job -Job $browserJob -Force -ErrorAction SilentlyContinue
    }
}
