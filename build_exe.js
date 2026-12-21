// Automated Builder for VIDUIT_LAUNCHER Standalone Windows EXE
const fs = require('fs');
const path = require('path');
const rcedit = require('rcedit');

const ROOT_DIR = __dirname;
const ELECTRON_DIST = path.join(ROOT_DIR, 'node_modules', 'electron', 'dist');
const OUT_DIR = path.join(ROOT_DIR, 'dist', 'VIDUIT_LAUNCHER-win32-x64');
const APP_DIR = path.join(OUT_DIR, 'resources', 'app');
const ICON_ICO = path.join(ROOT_DIR, 'src', 'renderer', 'assets', 'icon.ico');

async function build() {
  console.log('Building VIDUIT_LAUNCHER 1.1.0 standalone Windows executable...');

  // 1. Ensure output and app directories
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }
  if (!fs.existsSync(APP_DIR)) {
    fs.mkdirSync(APP_DIR, { recursive: true });
  }

  // 2. Ensure Electron runtime binaries are in dist
  const targetExe = path.join(OUT_DIR, 'VIDUIT_LAUNCHER.exe');
  console.log('Copying runtime binaries from Electron distribution...');
  const distEntries = fs.readdirSync(ELECTRON_DIST);
  for (const entry of distEntries) {
    if (entry === 'resources') continue;
    const src = path.join(ELECTRON_DIST, entry);
    const dest = path.join(OUT_DIR, entry === 'electron.exe' ? 'VIDUIT_LAUNCHER.exe' : entry);
    if (fs.statSync(src).isDirectory()) {
      copyFolderRecursiveSync(src, dest);
    } else {
      fs.copyFileSync(src, dest);
    }
  }

  // Copy default resources
  const resSrc = path.join(ELECTRON_DIST, 'resources');
  if (fs.existsSync(resSrc)) {
    const resEntries = fs.readdirSync(resSrc);
    for (const entry of resEntries) {
      if (entry === 'default_app.asar') continue;
      const s = path.join(resSrc, entry);
      const d = path.join(OUT_DIR, 'resources', entry);
      if (fs.statSync(s).isDirectory()) {
        copyFolderRecursiveSync(s, d);
      } else {
        fs.copyFileSync(s, d);
      }
    }
  }

  // 3. Stamp Windows PE Icon and Version Metadata with rcedit
  if (fs.existsSync(ICON_ICO)) {
    console.log('Embedding custom modern icon and metadata into VIDUIT_LAUNCHER.exe...');
    try {
      await rcedit(targetExe, {
        icon: ICON_ICO,
        'version-string': {
          CompanyName: 'James Sonani',
          FileDescription: 'VIDUIT Launcher 1.1.0 - Highest FPS Cracked Minecraft Launcher',
          ProductName: 'VIDUIT_LAUNCHER',
          ProductVersion: '1.1.0',
          FileVersion: '1.1.0',
          LegalCopyright: 'Copyright 2026 James Sonani'
        }
      });
      console.log('[SUCCESS] Embedded modern icon.ico into VIDUIT_LAUNCHER.exe');
    } catch (err) {
      console.warn('rcedit warning:', err.message);
    }

    // Stamp local dev electron.exe so "npm start" also shows VIDUIT logo in Taskbar / Alt-Tab
    const devElectronExe = path.join(ELECTRON_DIST, 'electron.exe');
    if (fs.existsSync(devElectronExe)) {
      try {
        await rcedit(devElectronExe, { icon: ICON_ICO });
        console.log('[SUCCESS] Embedded modern icon.ico into dev electron.exe');
      } catch (_) {}
    }
  }

  // 4. Update application codebase inside resources/app/
  console.log('Updating application codebase in resources/app...');
  fs.copyFileSync(path.join(ROOT_DIR, 'package.json'), path.join(APP_DIR, 'package.json'));
  fs.copyFileSync(path.join(ROOT_DIR, 'main.js'), path.join(APP_DIR, 'main.js'));
  fs.copyFileSync(path.join(ROOT_DIR, 'preload.js'), path.join(APP_DIR, 'preload.js'));

  copyFolderRecursiveSync(path.join(ROOT_DIR, 'src'), path.join(APP_DIR, 'src'));

  // 5. Ensure node_modules inside resources/app
  console.log('Verifying production dependencies in resources/app...');
  const appNodeModules = path.join(APP_DIR, 'node_modules');
  if (!fs.existsSync(appNodeModules)) {
    fs.mkdirSync(appNodeModules, { recursive: true });
  }

  const srcNodeModules = path.join(ROOT_DIR, 'node_modules');
  const modulesList = fs.readdirSync(srcNodeModules);

  for (const mod of modulesList) {
    if (mod === 'electron' || mod === 'electron-packager' || mod === '.bin') continue;
    const s = path.join(srcNodeModules, mod);
    const d = path.join(appNodeModules, mod);
    if (!fs.existsSync(d) && fs.existsSync(s) && fs.statSync(s).isDirectory()) {
      copyFolderRecursiveSync(s, d);
    }
  }

  // Also sync to legacy dist folder if present so any existing shortcuts run updated code
  const legacyExeDir = path.join(ROOT_DIR, 'dist', 'VIDUIT_LAUUUUNCHER-win32-x64');
  const legacyDir = path.join(legacyExeDir, 'resources', 'app');
  if (fs.existsSync(path.dirname(legacyDir))) {
    console.log('Syncing updated codebase and icon to legacy distribution directory...');
    fs.copyFileSync(path.join(ROOT_DIR, 'package.json'), path.join(legacyDir, 'package.json'));
    fs.copyFileSync(path.join(ROOT_DIR, 'main.js'), path.join(legacyDir, 'main.js'));
    fs.copyFileSync(path.join(ROOT_DIR, 'preload.js'), path.join(legacyDir, 'preload.js'));
    copyFolderRecursiveSync(path.join(ROOT_DIR, 'src'), path.join(legacyDir, 'src'));

    const legacyExe = path.join(legacyExeDir, 'VIDUIT_LAUUUUNCHER.exe');
    if (fs.existsSync(legacyExe) && fs.existsSync(ICON_ICO)) {
      try {
        await rcedit(legacyExe, {
          icon: ICON_ICO,
          'version-string': {
            CompanyName: 'James Sonani',
            FileDescription: 'VIDUIT Launcher 1.1.0 - Highest FPS Cracked Minecraft Launcher',
            ProductName: 'VIDUIT_LAUNCHER',
            ProductVersion: '1.1.0',
            FileVersion: '1.1.0'
          }
        });
      } catch (_) {}
    }
  }

  // Also create a launcher batch file inside the dist folder
  const playBat = `@echo off\nstart "" "%~dp0VIDUIT_LAUNCHER.exe"\n`;
  fs.writeFileSync(path.join(OUT_DIR, 'Play_VIDUIT_Launcher.bat'), playBat, 'utf8');

  console.log('====================================================');
  console.log('SUCCESS: VIDUIT_LAUNCHER 1.1.0 built at:');
  console.log(targetExe);
  console.log('====================================================');
}

function copyFolderRecursiveSync(source, target) {
  if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
  const files = fs.readdirSync(source);
  for (const file of files) {
    const curSource = path.join(source, file);
    const curTarget = path.join(target, file);
    if (fs.statSync(curSource).isDirectory()) {
      copyFolderRecursiveSync(curSource, curTarget);
    } else {
      fs.copyFileSync(curSource, curTarget);
    }
  }
}

build();
