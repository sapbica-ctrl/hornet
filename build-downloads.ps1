# Builds the real download files for hornet-site.
#
# Usage (from anywhere):
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\build-downloads.ps1
#
# Produces:
#   downloads\HORNET-Core-<version>-setup.exe
#   downloads\HORNET-Core-<version>-portable.exe
#   downloads\SHA256SUMS.txt
#   downloads\VERSION.txt
#   downloads\latest.json   (cloud update manifest read by the app)

$ErrorActionPreference = 'Stop'

$site = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $site
$downloads = Join-Path $site 'downloads'

Write-Host ''
Write-Host '  HORNET download builder' -ForegroundColor Yellow
Write-Host "  project : $root"
Write-Host "  output  : $downloads"
Write-Host ''

Set-Location $root
New-Item -ItemType Directory -Force -Path $downloads | Out-Null

$builder = Join-Path $root 'node_modules\.bin\electron-builder.cmd'
if (-not (Test-Path $builder)) {
    Write-Host '  electron-builder missing - installing dev dependency...' -ForegroundColor DarkYellow
    npm install --save-dev electron-builder
}

Write-Host '  Building Windows targets (nsis + portable)...' -ForegroundColor DarkYellow
# --publish never: never try to upload anywhere.
npx electron-builder --win nsis portable --publish never

$dist = Join-Path $root 'dist'
if (-not (Test-Path $dist)) {
    throw "electron-builder finished but no dist folder was produced at $dist"
}

$setup = Get-ChildItem $dist -Filter '*setup*.exe' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$portable = Get-ChildItem $dist -Filter '*portable*.exe' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1

if ($setup) {
    Copy-Item $setup.FullName (Join-Path $downloads $setup.Name) -Force
    Write-Host "  setup    -> $($setup.Name)" -ForegroundColor Green
} else {
    Write-Warning 'No setup .exe found in dist.'
}

if ($portable) {
    Copy-Item $portable.FullName (Join-Path $downloads $portable.Name) -Force
    Write-Host "  portable -> $($portable.Name)" -ForegroundColor Green
} else {
    Write-Warning 'No portable .exe found in dist.'
}

$version = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
Set-Content -Path (Join-Path $downloads 'VERSION.txt') -Value $version -Encoding ascii

$artifacts = Get-ChildItem $downloads -Filter '*.exe' -File
if ($artifacts.Count -gt 0) {
    $lines = foreach ($file in $artifacts) {
        $hash = (Get-FileHash $file.FullName -Algorithm SHA256).Hash.ToLower()
        "$hash  $($file.Name)"
    }
    Set-Content -Path (Join-Path $downloads 'SHA256SUMS.txt') -Value $lines -Encoding ascii
    Write-Host "  hashes   -> SHA256SUMS.txt ($($artifacts.Count) file(s))" -ForegroundColor Green
}

# Cloud update manifest. The app reads this file, compares its version with
# the running build, downloads the setup .exe, and verifies the SHA-256.
# HORNET_DOWNLOAD_BASE_URL must be the public HTTPS folder that serves the
# downloads (defaults to the local preview server).
if ($setup) {
    $base = $env:HORNET_DOWNLOAD_BASE_URL
    if ([string]::IsNullOrWhiteSpace($base)) {
        $base = 'http://127.0.0.1:8080/downloads'
    }
    $base = $base.TrimEnd('/')

    $notes = $env:HORNET_UPDATE_NOTES
    if ([string]::IsNullOrWhiteSpace($notes)) {
        $notes = "HORNET Core $version - stability, performance, and update pipeline."
    }

    $setupHash = (Get-FileHash $setup.FullName -Algorithm SHA256).Hash.ToLower()
    $manifest = [ordered]@{
        version  = $version
        notes    = $notes
        released = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        url      = "$base/$($setup.Name)"
        file     = $setup.Name
        size     = $setup.Length
        sha256   = $setupHash
    }

    $manifestPath = Join-Path $downloads 'latest.json'
    $manifest | ConvertTo-Json -Depth 4 | Set-Content -Path $manifestPath -Encoding ascii
    Write-Host "  manifest -> latest.json (v$version)" -ForegroundColor Green
    Write-Host "  update   -> $($manifest.url)" -ForegroundColor DarkGray
}

Write-Host ''
Write-Host '  Done. Serve the site:' -ForegroundColor Yellow
Write-Host '    python -m http.server 8080 --directory "' -NoNewline
Write-Host $site -NoNewline
Write-Host '"'
Write-Host ''
