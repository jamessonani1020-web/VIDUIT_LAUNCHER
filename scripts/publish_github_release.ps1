# One-click GitHub Visibility, Push & Release Publisher for VIDUIT_LAUNCHER
$ErrorActionPreference = "Stop"
$Repo = "jamessonani1020-web/VIDUIT_LAUNCHER"
$Tag = "v1.1.0"
$Exe = "dist\VIDUIT_LAUNCHER_v1.1.0_Setup.exe"
$Zip = "dist\VIDUIT_LAUNCHER-v1.1.0-Windows-x64.zip"

Write-Host "1. Checking GitHub CLI authentication..." -ForegroundColor Cyan
gh auth status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Token expired or missing. Opening GitHub login..." -ForegroundColor Yellow
    gh auth login -h github.com -p https -w
}

Write-Host "2. Making repository public: $Repo" -ForegroundColor Cyan
gh repo edit $Repo --visibility public --accept-visibility-change-consequences

Write-Host "3. Pushing latest main branch..." -ForegroundColor Cyan
gh auth setup-git
git push origin main

Write-Host "4. Creating/updating GitHub Release $Tag with installers..." -ForegroundColor Cyan
if (-not (Test-Path $Exe) -or -not (Test-Path $Zip)) {
    throw "Missing release files in dist\. Run node scripts\build_windows_installer.js first."
}

gh release view $Tag --repo $Repo 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) {
    gh release upload $Tag $Exe $Zip --repo $Repo --clobber
} else {
    gh release create $Tag $Exe $Zip --repo $Repo --title "VIDUIT Launcher v1.1.0" --notes "Official Windows x64 release with 3-4GB RAM Cool Mode, Universal Skin/Cape Sync, and fixed multi-loader support."
}

Write-Host "DONE! Repo & Release are live at: https://github.com/$Repo/releases/tag/$Tag" -ForegroundColor Green
