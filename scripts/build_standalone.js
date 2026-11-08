// Standalone Windows App Bundler for VIDUIT Launcher
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('>>> Building VIDUIT_LAUNCHER 1.0.0 Standalone Distribution Package...');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist', 'VIDUIT_LAUNCHER-win32-x64');
const electronDist = path.join(rootDir, 'node_modules', 'electron', 'dist');

function copyDirRecursive(src, dest, ignoreList = []) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  for (const item of fs.readdirSync(src)) {
    if (ignoreList.includes(item)) continue;
    const srcPath = path.join(src, item);
    const destPath = path.join(dest, item);
    const stat = fs.statSync(srcPath);
    if (stat.isDirectory()) {
      copyDirRecursive(srcPath, destPath, ignoreList);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 1. Clean and re-create dist folder
console.log('1. Preparing destination directory:', distDir);
if (fs.existsSync(distDir)) {
  try {
    fs.rmSync(distDir, { recursive: true, force: true });
  } catch (err) {
    console.warn('Note: Could not clean distDir entirely, overwriting in place:', err.message);
  }
}
if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

// 2. Copy Electron binaries
console.log('2. Copying Electron runtime binaries from', electronDist);
copyDirRecursive(electronDist, distDir, ['default_app.asar']);

// 3. Rename executable to VIDUIT_LAUNCHER.exe
const originalExe = path.join(distDir, 'electron.exe');
const targetExe = path.join(distDir, 'VIDUIT_LAUNCHER.exe');
if (fs.existsSync(originalExe)) {
  fs.renameSync(originalExe, targetExe);
  console.log('3. Renamed executable to VIDUIT_LAUNCHER.exe');
}

// 4. Create resources/app
const appDir = path.join(distDir, 'resources', 'app');
fs.mkdirSync(appDir, { recursive: true });
console.log('4. Copying launcher source code into', appDir);

fs.copyFileSync(path.join(rootDir, 'main.js'), path.join(appDir, 'main.js'));
fs.copyFileSync(path.join(rootDir, 'preload.js'), path.join(appDir, 'preload.js'));
fs.copyFileSync(path.join(rootDir, 'package.json'), path.join(appDir, 'package.json'));
if (fs.existsSync(path.join(rootDir, 'versions_cache.json'))) {
  fs.copyFileSync(path.join(rootDir, 'versions_cache.json'), path.join(appDir, 'versions_cache.json'));
}
copyDirRecursive(path.join(rootDir, 'src'), path.join(appDir, 'src'));

// 5. Copy production node_modules
console.log('5. Copying node_modules dependencies into resources/app/node_modules...');
const targetModules = path.join(appDir, 'node_modules');
fs.mkdirSync(targetModules, { recursive: true });
const srcModules = path.join(rootDir, 'node_modules');
copyDirRecursive(srcModules, targetModules, ['electron', 'electron-packager', '.bin', '.package-lock.json']);

// 6. Write Install_VIDUIT_Launcher.bat, Play_VIDUIT_Launcher.bat, and README_INSTRUCTIONS.txt
console.log('6. Adding Windows Installer and helper scripts...');

const installerBat = `@echo off
title Installing VIDUIT Launcher...
setlocal enabledelayedexpansion

echo ========================================================
echo         VIDUIT LAUNCHER 1.0.0 - QUICK INSTALLER
echo   Ultimate High-FPS Minecraft Launcher with Apex Engine
echo ========================================================
echo.

set "TARGET_DIR=%LOCALAPPDATA%\\VIDUIT_LAUUUUNCHER"
set "SRC_DIR=%~dp0"

echo [1/3] Installing launcher to %TARGET_DIR%...
if not exist "%TARGET_DIR%" mkdir "%TARGET_DIR%"
robocopy "%SRC_DIR%\\" "%TARGET_DIR%\\" /E /NP /NFL /NDL /NJH /NJS >nul 2>&1
if %ERRORLEVEL% GEQ 8 (
    xcopy /E /I /Y /Q "%SRC_DIR%*" "%TARGET_DIR%\\" >nul
)

echo [2/3] Creating Desktop Shortcut...
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $d = [System.Environment]::GetFolderPath('Desktop'); $s = $ws.CreateShortcut([System.IO.Path]::Combine($d, 'VIDUIT Launcher.lnk')); $s.TargetPath = '%TARGET_DIR%\\VIDUIT_LAUUUUNCHER.exe'; $s.WorkingDirectory = '%TARGET_DIR%'; $s.Description = 'VIDUIT Launcher - ApexFPS Minecraft'; $s.Save()"

powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $sm = [System.IO.Path]::Combine([System.Environment]::GetFolderPath('StartMenu'), 'Programs'); $s = $ws.CreateShortcut([System.IO.Path]::Combine($sm, 'VIDUIT Launcher.lnk')); $s.TargetPath = '%TARGET_DIR%\\VIDUIT_LAUUUUNCHER.exe'; $s.WorkingDirectory = '%TARGET_DIR%'; $s.Save()"

echo [3/3] Installation Succeeded!
echo.
echo Launching VIDUIT Launcher...
start "" "%TARGET_DIR%\\VIDUIT_LAUUUUNCHER.exe"
exit /b 0
`;

const playBat = `@echo off
cd /d "%~dp0"
start "" "%~dp0VIDUIT_LAUUUUNCHER.exe"
`;

const readmeTxt = `=======================================================
VIDUIT_LAUUUUNCHER 1.0.0 (Official Windows Edition)
Cracked & Offline-First Minecraft Launcher
Owner: jamessonani1020@gmail.com
Discord: https://discord.gg/D32M9KZ6xx
=======================================================

HOW TO PLAY:
1. Portable Mode:
   - Double-click "VIDUIT_LAUUUUNCHER.exe" or "Play_VIDUIT_Launcher.bat".
   - Runs directly without installation.

2. Full PC Installation Mode:
   - Double-click "Install_VIDUIT_Launcher.bat".
   - Automatically installs to your PC and creates a Desktop shortcut!

KEY HIGHLIGHTS:
- Free offline cracked accounts & unrestricted skins/capes
- Full 3D Skin, Cape & Elytra wings synchronizer
- ApexFPS Engine (ZGC Generational Java 21+ zero-stutter optimizations)
- Complete chronological Minecraft version selector with all official releases
- Dynamic Fabric & Quilt modloaders with customizable loader versions
- 1-Click Modpack, Mod & Shaderpack downloader directly from Modrinth
- Live error diagnostics console with auto-troubleshooting

DISCORD SUPPORT: https://discord.gg/D32M9KZ6xx
EMAIL: jamessonani1020@gmail.com
`;

fs.writeFileSync(path.join(distDir, 'Install_VIDUIT_Launcher.bat'), installerBat);
fs.writeFileSync(path.join(distDir, 'Play_VIDUIT_Launcher.bat'), playBat);
fs.writeFileSync(path.join(distDir, 'README_INSTRUCTIONS.txt'), readmeTxt);

// 7. Compress into standalone zip archive
console.log('7. Compressing entire bundle into standalone ZIP distribution archive...');
const zipName = 'VIDUIT_LAUUUUNCHER-v1.0.0-Windows-x64.zip';
const rootZipPath = path.join(rootDir, zipName);
const distZipPath = path.join(rootDir, 'dist', zipName);

try {
  // Use tar.exe which is native on Windows
  execSync(`tar.exe -a -c -f "${rootZipPath}" -C "${path.join(rootDir, 'dist')}" VIDUIT_LAUUUUNCHER-win32-x64`, { stdio: 'inherit' });
  fs.copyFileSync(rootZipPath, distZipPath);
  const stat = fs.statSync(rootZipPath);
  console.log(`>>> SUCCESS! Created ${zipName} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
} catch (zipErr) {
  console.error('Failed to create zip via tar.exe:', zipErr);
}

console.log('>>> Distribution build complete!');
