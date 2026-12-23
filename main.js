// Aetheris Launcher - Electron Main Process
const fs = require('fs');
const path = require('path');

const { app, BrowserWindow, ipcMain, dialog, shell, nativeImage } = require('electron');

const { AccountsManager } = require('./src/main/accounts');
const { VersionManager } = require('./src/main/versions');
const { ModManager } = require('./src/main/mods');
const { FileManager } = require('./src/main/file_manager');
const { SettingsManager } = require('./src/main/settings');
const { MinecraftLauncherEngine } = require('./src/main/launcher');
const { getSystemMemoryInfo, FPS_PROFILES, optimizeMinecraftOptions } = require('./src/main/fps_optimizer');
const { findInstalledJavas, pickBestJavaForMC, ensureJavaRuntime } = require('./src/main/java_detector');
const { UniversalSkinSync, CAPE_PRESETS } = require('./src/main/skin_sync');
const { ClientManager } = require('./src/main/client_manager');
const { ControlsManager } = require('./src/main/controls_manager');
// In-Game overlay disabled to eliminate 2-3s freezing
const { DiscordRpcManager } = require('./src/main/discord_rpc');

let mainWindow = null;
let accountsManager = null;
let versionManager = null;
let modManager = null;
let fileManager = null;
let settingsManager = null;
let launcherEngine = null;
let skinSync = null;
let clientManager = null;
let controlsManager = null;
let discordRpc = null;

// Ensure hardware acceleration and smooth rendering
if (app) {
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
  app.setAppUserModelId('com.viduit.launcher.app');

  // Fix canonical persistent data directory to guarantee zero data loss across updates
  app.setName('VIDUIT_LAUNCHER');
  try {
    const canonicalUserData = path.join(app.getPath('appData'), 'VIDUIT_LAUNCHER');
    app.setPath('userData', canonicalUserData);
  } catch (e) {
    console.warn('Could not set custom userData path:', e);
  }
}

function createWindow() {
  const icoPath = path.join(__dirname, 'src', 'renderer', 'assets', 'icon.ico');
  const pngPath = path.join(__dirname, 'src', 'renderer', 'assets', 'icon.png');
  const logoPath = path.join(__dirname, 'src', 'renderer', 'assets', 'logo.png');

  let appIcon = null;
  for (const candidate of [icoPath, pngPath, logoPath]) {
    if (fs.existsSync(candidate)) {
      const img = nativeImage.createFromPath(candidate);
      if (img && !img.isEmpty()) {
        appIcon = img;
        break;
      }
    }
  }
  const windowIcon = appIcon || (fs.existsSync(icoPath) ? icoPath : pngPath);

  mainWindow = new BrowserWindow({
    title: 'VIDUIT Launcher 1.1.0',
    width: 1240,
    height: 760,
    minWidth: 1024,
    minHeight: 640,
    frame: false, // Frameless custom Minecraft window
    titleBarStyle: 'hidden',
    backgroundColor: '#bbf2f6',
    icon: windowIcon,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (appIcon && typeof mainWindow.setIcon === 'function') {
    try { mainWindow.setIcon(appIcon); } catch (_) {}
  }

  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[RENDERER-CONSOLE] ${message}`);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
        if (discordRpc) {
      discordRpc.destroy();
    }
  });
}

function emitEvent(eventName, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(eventName, payload);
  }
}

if (app) {
  app.whenReady().then(() => {
  const dataDir = path.join(app.getPath('userData'), 'aetheris_data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // Automatic Migration: Preserve all user accounts, settings, skins, and capes across installer updates
  try {
    const legacyDirs = [
      path.join(app.getPath('appData'), 'VIDUIT_LAUUUUNCHER', 'aetheris_data'),
      path.join(app.getPath('appData'), 'viduit_launcher', 'aetheris_data'),
      path.join(app.getPath('appData'), 'aetheris_launcher', 'aetheris_data')
    ];
    for (const legacyDir of legacyDirs) {
      if (fs.existsSync(legacyDir) && legacyDir !== dataDir) {
        // 1. Copy over skins & capes
        ['skins', 'capes'].forEach((sub) => {
          const srcSub = path.join(legacyDir, sub);
          const dstSub = path.join(dataDir, sub);
          if (fs.existsSync(srcSub)) {
            if (!fs.existsSync(dstSub)) fs.mkdirSync(dstSub, { recursive: true });
            fs.readdirSync(srcSub).forEach((f) => {
              const srcF = path.join(srcSub, f);
              const dstF = path.join(dstSub, f);
              if (!fs.existsSync(dstF)) {
                try { fs.copyFileSync(srcF, dstF); } catch (_) {}
              }
            });
          }
        });

        // 2. Preserve accounts
        const legacyAcc = path.join(legacyDir, 'accounts.json');
        const dstAcc = path.join(dataDir, 'accounts.json');
        if (fs.existsSync(legacyAcc)) {
          if (!fs.existsSync(dstAcc)) {
            try { fs.copyFileSync(legacyAcc, dstAcc); } catch (_) {}
          } else {
            // Merge accounts without losing any saved user
            try {
              const oldData = JSON.parse(fs.readFileSync(legacyAcc, 'utf8'));
              const curData = JSON.parse(fs.readFileSync(dstAcc, 'utf8'));
              const curIds = new Set((curData.accounts || []).map((a) => a.id));
              let added = false;
              (oldData.accounts || []).forEach((a) => {
                if (!curIds.has(a.id)) {
                  curData.accounts.push(a);
                  curIds.add(a.id);
                  added = true;
                }
              });
              if (added) fs.writeFileSync(dstAcc, JSON.stringify(curData, null, 2));
            } catch (_) {}
          }
        }

        // 3. Preserve settings if fresh
        const legacySet = path.join(legacyDir, 'settings.json');
        const dstSet = path.join(dataDir, 'settings.json');
        if (fs.existsSync(legacySet) && !fs.existsSync(dstSet)) {
          try { fs.copyFileSync(legacySet, dstSet); } catch (_) {}
        }
      }
    }
  } catch (migErr) {
    console.warn('Auto-migration warning:', migErr);
  }

  // Initialize managers
  settingsManager = new SettingsManager(dataDir);
  const settings = settingsManager.get();

  accountsManager = new AccountsManager(dataDir);
  versionManager = new VersionManager(settings.gameDir, dataDir);
  modManager = new ModManager(settings.gameDir);
  fileManager = new FileManager(settings.gameDir);
  clientManager = new ClientManager(settings.gameDir);
  controlsManager = new ControlsManager(settings.gameDir);
  
  discordRpc = new DiscordRpcManager();
  if (settings.discordRpc !== false) {
    discordRpc.init();
    discordRpc.setInLauncher();
  }

  const GAME_READY_PATTERNS = [
    'sound engine started',
    'openal initialized',
    'textures/atlas/gui',
    'textures/atlas/blocks',
    'backend library: lwjgl',
    'reloading resourcemanager',
    'setting user:',
    'minecraft client initialized',
    'created: 1024x',
    'created: 2048x',
    'opengl 3.2',
    'lwjgl version'
  ];

  launcherEngine = new MinecraftLauncherEngine(settings.gameDir, (event, data) => {
    emitEvent(event, data);

    // Track launch start time and broadcast playing to Discord
    if (event === 'launch-status' && data.phase === 'launched') {
      launcherEngine._launchStartTime = Date.now();

      const currentSettings = settingsManager.get();
      if (discordRpc && currentSettings.discordRpc !== false) {
        discordRpc.setPlaying({
          version: currentSettings.selectedVersion || '1.21.4',
          loader: currentSettings.selectedLoader || 'Fabric',
          engine: currentSettings.fpsProfile || 'Apex HyperSpeed'
        });
      }
    }

    if (event === 'launch-closed' || event === 'launch-error') {
      launcherEngine._gameConfirmedAlive = false;
      
      if (discordRpc && settingsManager.get().discordRpc !== false) {
        discordRpc.setInLauncher();
      }

      // Restore launcher window if it was hidden
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    }

    // Only hide launcher AFTER game is confirmed genuinely ready and active on screen
    if (event === 'launch-log' && data.text && !launcherEngine._gameConfirmedAlive) {
      const lower = data.text.toLowerCase();
      const isReadyMarker = GAME_READY_PATTERNS.some((p) => lower.includes(p));
      const hasElapsedSafetyWindow = launcherEngine._launchStartTime && (Date.now() - launcherEngine._launchStartTime > 35000);

      if (isReadyMarker || hasElapsedSafetyWindow) {
        launcherEngine._gameConfirmedAlive = true;
        emitEvent('launch-status', {
          phase: 'running',
          message: 'Minecraft is now running!'
        });

        const currentSettings = settingsManager.get();
        if (currentSettings.closeOnLaunch !== false) {
          // Give 2.5 seconds for game window to fully appear on screen, then hide (preserve process)
          setTimeout(() => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.hide();
            }
          }, 2500);
        }
      }
    }
  });
  skinSync = new UniversalSkinSync(settings.gameDir, dataDir);

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
}

function registerIpcHandlers() {
  // Window controls
  ipcMain.on('window-minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('window-maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.on('window-close', () => {
        if (discordRpc) discordRpc.destroy();
    if (mainWindow) mainWindow.close();
    app.quit();
  });

  // Settings
  ipcMain.handle('get-settings', async () => {
    return settingsManager.get();
  });

  ipcMain.handle('save-settings', async (e, newSettings) => {
    const updated = settingsManager.update(newSettings);
    if (newSettings.gameDir) {
      versionManager = new VersionManager(newSettings.gameDir, path.join(app.getPath('userData'), 'aetheris_data'));
      modManager = new ModManager(newSettings.gameDir);
      fileManager = new FileManager(newSettings.gameDir);
      clientManager = new ClientManager(newSettings.gameDir);
      controlsManager = new ControlsManager(newSettings.gameDir);
      launcherEngine.setGameDir(newSettings.gameDir);
    }

    if (newSettings.discordRpc !== undefined && discordRpc) {
      discordRpc.setEnabled(newSettings.discordRpc !== false);
    }

    return updated;
  });

  // Controls & Keybindings Management (Desktop options.txt sync)
  ipcMain.handle('get-controls', async (e, gameDir) => {
    const resolvedDir = gameDir || settingsManager.get().gameDir;
    return controlsManager.getAllControls(resolvedDir);
  });

  ipcMain.handle('save-controls', async (e, payload, gameDir) => {
    const resolvedDir = gameDir || settingsManager.get().gameDir;
    const keybinds = payload?.keybinds || payload;
    if (keybinds) controlsManager.saveKeybinds(resolvedDir, keybinds);
    return { success: true };
  });

  ipcMain.handle('import-controls-file', async (e, customFilePath, gameDir) => {
    const resolvedDir = gameDir || settingsManager.get().gameDir;
    let filePath = customFilePath;
    if (!filePath && mainWindow) {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Import Keybindings from Another Launcher (options.txt or VIDUIT JSON)',
        properties: ['openFile'],
        filters: [
          { name: 'Controls Config (options.txt or JSON)', extensions: ['txt', 'json'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });
      if (res.canceled || !res.filePaths[0]) return { success: false, canceled: true };
      filePath = res.filePaths[0];
    }

    if (!filePath || !fs.existsSync(filePath)) {
      return { success: false, error: 'File does not exist or import was canceled.' };
    }

    try {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.json') {
        const res = controlsManager.importFromJson(filePath, resolvedDir);
        return { success: true, type: 'json', ...res };
      } else {
        const res = controlsManager.importFromOtherLauncherOptions(filePath, resolvedDir);
        return { success: true, type: 'options_txt', ...res };
      }
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('export-controls-file', async (e, targetPath, gameDir) => {
    const resolvedDir = gameDir || settingsManager.get().gameDir;
    let destPath = targetPath;
    if (!destPath && mainWindow) {
      const res = await dialog.showSaveDialog(mainWindow, {
        title: 'Export VIDUIT Controls Backup',
        defaultPath: 'viduit_controls_backup.json',
        filters: [
          { name: 'VIDUIT Controls JSON', extensions: ['json'] }
        ]
      });
      if (res.canceled || !res.filePath) return { success: false, canceled: true };
      destPath = res.filePath;
    }

    if (!destPath) return { success: false, error: 'No path specified.' };
    return controlsManager.exportControlsBackup(destPath, resolvedDir);
  });

  ipcMain.handle('reset-controls', async (e, gameDir) => {
    const resolvedDir = gameDir || settingsManager.get().gameDir;
    return controlsManager.resetToDefault(resolvedDir);
  });


  // System & Optimizations
  ipcMain.handle('get-system-info', async () => {
    return getSystemMemoryInfo();
  });

  ipcMain.handle('get-installed-javas', async () => {
    return findInstalledJavas();
  });

  ipcMain.handle('get-fps-profiles', async () => {
    return FPS_PROFILES;
  });

  ipcMain.handle('get-recommended-java', async (e, version) => {
    return pickBestJavaForMC(version);
  });

  ipcMain.handle('ensure-java-runtime', async (e, major = 21) => {
    return ensureJavaRuntime(major, (prog) => {
      emitEvent('launch-download', {
        type: 'java',
        name: `Adoptium OpenJDK ${major}`,
        current: prog.current,
        total: prog.total,
        percent: prog.percent
      });
    });
  });

  // Accounts
  ipcMain.handle('get-accounts', async () => {
    // Automatically ensure all remote skins are cached locally so WebGL 3D viewer never encounters CORS
    const accounts = accountsManager.getAll();
    for (const acc of accounts) {
      if (acc.skinUrl && (acc.skinUrl.startsWith('http://') || acc.skinUrl.startsWith('https://'))) {
        try {
          const axios = require('axios');
          const cleanName = (acc.name || acc.username || 'player').toLowerCase();
          const dest = path.join(dataDir, 'skins', `${cleanName}_skin.png`);
          if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });
          if (!fs.existsSync(dest)) {
            const resp = await axios.get(acc.skinUrl, { responseType: 'arraybuffer', timeout: 5000 });
            if (resp && resp.data) {
              fs.writeFileSync(dest, Buffer.from(resp.data));
            }
          }
          if (fs.existsSync(dest)) {
            acc.skinUrl = `file:///${dest.replace(/\\/g, '/')}`;
            accountsManager.updateSkin(acc.id, acc.skinUrl);
          }
        } catch (_) {}
      }
    }
    return {
      accounts: accountsManager.getAll(),
      activeAccount: accountsManager.getActiveAccount()
    };
  });

  ipcMain.handle('set-active-account', async (e, id) => {
    return accountsManager.setActiveAccount(id);
  });

  ipcMain.handle('create-cracked-account', async (e, username, skinUrl, capeUrl) => {
    return accountsManager.createCrackedAccount(username, skinUrl, capeUrl);
  });

  async function syncCosmeticsAcrossGameDirs(acc, extraGameDir = null) {
    if (!skinSync || !acc) return false;
    const defaultDir = settingsManager.get().gameDir;
    const dirs = new Set([defaultDir]);
    if (extraGameDir) dirs.add(extraGameDir);
    const savedInsts = settingsManager.get().installations || [];
    savedInsts.forEach((inst) => {
      if (inst && inst.useSeparateDir && inst.gameDir) dirs.add(inst.gameDir);
    });
    for (const dir of dirs) {
      if (dir && fs.existsSync(dir)) {
        await skinSync.configureInGameSync(acc, dir);
      } else if (dir === defaultDir || dir === extraGameDir) {
        await skinSync.configureInGameSync(acc, dir);
      }
    }
    return true;
  }

  ipcMain.handle('update-account-skin', async (e, id, skinUrl, extraGameDir = null) => {
    let finalSkinUrl = skinUrl;
    const acc = (accountsManager?.accounts || []).find((a) => a.id === id) || accountsManager?.getActiveAccount();
    const rawName = acc ? (acc.name || acc.username || 'player') : 'player';
    const cleanName = rawName.toLowerCase();

    // If skin is a data URL (e.g. drag-and-drop PNG), write to disk and cache locally
    if (skinUrl && skinUrl.startsWith('data:image/')) {
      try {
        const dest = path.join(dataDir, 'skins', `${cleanName}_skin.png`);
        if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });
        const b64 = skinUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
        fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
        finalSkinUrl = `file:///${dest.replace(/\\/g, '/')}?t=${Date.now()}`;
      } catch (err) {
        console.warn('Could not save dropped skin data URL:', err.message);
      }
    } else if (skinUrl && (skinUrl.startsWith('http://') || skinUrl.startsWith('https://'))) {
      try {
        const axios = require('axios');
        const dest = path.join(dataDir, 'skins', `${cleanName}_skin.png`);
        if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });
        const resp = await axios.get(skinUrl, { responseType: 'arraybuffer', timeout: 8000 });
        if (resp && resp.data) {
          fs.writeFileSync(dest, Buffer.from(resp.data));
          finalSkinUrl = `file:///${dest.replace(/\\/g, '/')}?t=${Date.now()}`;
        }
      } catch (err) {
        console.warn('Could not cache remote skin locally:', err.message);
      }
    }

    accountsManager.updateSkin(id, finalSkinUrl);
    await syncCosmeticsAcrossGameDirs(accountsManager.getActiveAccount(), extraGameDir);
    return finalSkinUrl;
  });

  ipcMain.handle('update-account-cape', async (e, id, capeUrl, capePreset, extraGameDir = null) => {
    let finalCapeUrl = capeUrl;
    const acc = (accountsManager?.accounts || []).find((a) => a.id === id) || accountsManager?.getActiveAccount();
    const rawName = acc ? (acc.name || acc.username || 'player') : 'player';
    const cleanName = rawName.toLowerCase();

    if (capeUrl && capeUrl.startsWith('data:image/')) {
      try {
        const dest = path.join(dataDir, 'capes', `${cleanName}_cape.png`);
        if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });
        const b64 = capeUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
        fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
        finalCapeUrl = `file:///${dest.replace(/\\/g, '/')}?t=${Date.now()}`;
      } catch (err) {
        console.warn('Could not save dropped cape data URL:', err.message);
      }
    } else if (capeUrl && (capeUrl.startsWith('http://') || capeUrl.startsWith('https://'))) {
      try {
        const axios = require('axios');
        const dest = path.join(dataDir, 'capes', `${cleanName}_cape.png`);
        if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });
        const resp = await axios.get(capeUrl, { responseType: 'arraybuffer', timeout: 8000 });
        if (resp && resp.data) {
          fs.writeFileSync(dest, Buffer.from(resp.data));
          finalCapeUrl = `file:///${dest.replace(/\\/g, '/')}?t=${Date.now()}`;
        }
      } catch (err) {
        console.warn('Could not cache remote cape locally:', err.message);
      }
    }

    const res = accountsManager.updateCape(id, finalCapeUrl, capePreset);
    await syncCosmeticsAcrossGameDirs(accountsManager.getActiveAccount(), extraGameDir);
    return finalCapeUrl || res;
  });

  ipcMain.handle('update-account-skin-type', async (e, id, skinType, extraGameDir = null) => {
    const res = accountsManager.updateSkinType(id, skinType);
    await syncCosmeticsAcrossGameDirs(accountsManager.getActiveAccount(), extraGameDir);
    return res;
  });

  ipcMain.handle('get-cape-presets', async () => {
    return CAPE_PRESETS;
  });

  ipcMain.handle('upload-skin-file', async (e, id, extraGameDir = null) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Skin PNG (No Restrictions)',
      properties: ['openFile'],
      filters: [{ name: 'Minecraft Skin Image', extensions: ['png'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const acc = (accountsManager.accounts || []).find(a => a.id === id) || accountsManager.getActiveAccount();
    const saved = skinSync.saveUploadedSkin(acc?.name || 'player', filePath);
    const skinUrl = `file:///${saved.replace(/\\/g, '/')}?t=${Date.now()}`;
    accountsManager.updateSkin(id, skinUrl);
    await syncCosmeticsAcrossGameDirs(accountsManager.getActiveAccount(), extraGameDir);
    return skinUrl;
  });

  ipcMain.handle('upload-cape-file', async (e, id, extraGameDir = null) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Custom Cape PNG (No Restrictions)',
      properties: ['openFile'],
      filters: [{ name: 'Minecraft Cape Image', extensions: ['png'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const acc = (accountsManager.accounts || []).find(a => a.id === id) || accountsManager.getActiveAccount();
    const saved = skinSync.saveUploadedCape(acc?.name || 'player', filePath);
    const capeUrl = `file:///${saved.replace(/\\/g, '/')}?t=${Date.now()}`;
    accountsManager.updateCape(id, capeUrl, 'custom');
    await syncCosmeticsAcrossGameDirs(accountsManager.getActiveAccount(), extraGameDir);
    return capeUrl;
  });

  ipcMain.handle('sync-skin-and-cape-in-game', async (e, id, extraGameDir = null) => {
    const acc = accountsManager.getActiveAccount();
    return await syncCosmeticsAcrossGameDirs(acc, extraGameDir);
  });

  ipcMain.handle('delete-account', async (e, id) => {
    return accountsManager.deleteAccount(id);
  });

  // Custom Skin & Cape Vault (Save & Manage Segment)
  ipcMain.handle('get-saved-vault', async () => {
    return accountsManager.getSavedVault();
  });

  ipcMain.handle('add-saved-skin', async (e, name, url) => {
    return accountsManager.addSavedSkin(name, url);
  });

  ipcMain.handle('remove-saved-skin', async (e, id) => {
    return accountsManager.removeSavedSkin(id);
  });

  ipcMain.handle('add-saved-cape', async (e, name, url, presetId) => {
    return accountsManager.addSavedCape(name, url, presetId);
  });

  ipcMain.handle('remove-saved-cape', async (e, id) => {
    return accountsManager.removeSavedCape(id);
  });

  // Versions
  ipcMain.handle('get-versions', async (e, forceRefresh) => {
    const mojang = await versionManager.getMojangVersions(forceRefresh);
    const local = versionManager.getLocalInstalledVersions();
    return {
      latest: mojang.latest,
      versions: mojang.versions,
      localVersions: local
    };
  });

  ipcMain.handle('install-vanilla', async (e, gameVersion) => {
    return await versionManager.installVanillaProfile(gameVersion);
  });

  ipcMain.handle('install-fabric', async (e, gameVersion, loaderVersion) => {
    return await versionManager.installFabricProfile(gameVersion, loaderVersion);
  });

  ipcMain.handle('install-quilt', async (e, gameVersion, loaderVersion) => {
    return await versionManager.installQuiltProfile(gameVersion, loaderVersion);
  });

  ipcMain.handle('install-forge', async (e, gameVersion, loaderVersion) => {
    return await versionManager.installForgeProfile(gameVersion, loaderVersion);
  });

  ipcMain.handle('install-neoforge', async (e, gameVersion, loaderVersion) => {
    return await versionManager.installNeoForgeProfile(gameVersion, loaderVersion);
  });

  ipcMain.handle('open-instance-folder', async (e, gameDir = null) => {
    const target = gameDir || settingsManager.get().gameDir;
    if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
    shell.openPath(target);
    return true;
  });

  ipcMain.handle('get-loader-versions', async (e, loader, gameVersion) => {
    try {
      if (loader === 'fabric') {
        const list = await versionManager.getFabricLoaders(gameVersion);
        return list.map((item) => item.loaderVersion);
      } else if (loader === 'quilt') {
        const list = await versionManager.getQuiltLoaders(gameVersion);
        return list.map((item) => item.loaderVersion);
      } else if (loader === 'forge') {
        return await versionManager.getForgeLoaders(gameVersion);
      } else if (loader === 'neoforge') {
        return await versionManager.getNeoForgeLoaders(gameVersion);
      }
    } catch (err) {
      console.warn('Error fetching loader versions for ' + loader + ' ' + gameVersion + ':', err.message);
    }
    return [];
  });

  // Mods & Modrinth
  ipcMain.handle('search-mods', async (e, options) => {
    return await modManager.searchMods(options);
  });

  ipcMain.handle('install-mod', async (e, slugOrId, gameVersion, loader, projectType = 'mod', gameDir = null) => {
    const res = await modManager.installMod(slugOrId, gameVersion, loader, (p) => {
      emitEvent('mod-progress', p);
    }, projectType, gameDir || settingsManager.get().gameDir);

    // If a modpack was extracted with a loader, auto-install its loader profile JSON
    if (res?.installedInstance && res.installedInstance.loader === 'fabric') {
      try {
        const fab = await versionManager.installFabricProfile(res.installedInstance.version, res.installedInstance.loaderVersion);
        if (fab?.versionId) res.installedInstance.displayName = fab.versionId;
      } catch (_) {}
    } else if (res?.installedInstance && res.installedInstance.loader === 'quilt') {
      try {
        const q = await versionManager.installQuiltProfile(res.installedInstance.version, res.installedInstance.loaderVersion);
        if (q?.versionId) res.installedInstance.displayName = q.versionId;
      } catch (_) {}
    }
    return res;
  });

  ipcMain.handle('import-modpack-file', async (e, filePath) => {
    const inst = await modManager.installMrpackFile(filePath, (p) => {
      emitEvent('mod-progress', p);
    });
    if (inst && inst.loader === 'fabric') {
      try {
        const fab = await versionManager.installFabricProfile(inst.version, inst.loaderVersion);
        if (fab?.versionId) inst.displayName = fab.versionId;
      } catch (_) {}
    } else if (inst && inst.loader === 'quilt') {
      try {
        const q = await versionManager.installQuiltProfile(inst.version, inst.loaderVersion);
        if (q?.versionId) inst.displayName = q.versionId;
      } catch (_) {}
    }
    return inst;
  });

  ipcMain.handle('install-fps-pack', async (e, gameVersion, loader, gameDir = null) => {
    return await modManager.installFPSBoosterPack(gameVersion, loader, (p) => {
      emitEvent('mod-progress', p);
    }, gameDir || settingsManager.get().gameDir);
  });

  ipcMain.handle('get-installed-mods', async (e, gameDir = null) => {
    return modManager.getInstalledMods(gameDir || settingsManager.get().gameDir);
  });

  ipcMain.handle('toggle-mod', async (e, filename, gameDir = null) => {
    return modManager.toggleMod(filename, gameDir || settingsManager.get().gameDir);
  });

  ipcMain.handle('delete-mod', async (e, filename, gameDir = null) => {
    return modManager.deleteMod(filename, gameDir || settingsManager.get().gameDir);
  });

  ipcMain.handle('get-project-versions', async (e, slugOrId) => {
    return await modManager.getProjectVersions(slugOrId);
  });

  ipcMain.handle('open-mods-folder', async (e, gameDir = null) => {
    const base = gameDir || settingsManager.get().gameDir;
    const modsFolder = path.join(base, 'mods');
    if (!fs.existsSync(modsFolder)) fs.mkdirSync(modsFolder, { recursive: true });
    shell.openPath(modsFolder);
    return true;
  });

  ipcMain.handle('open-config-folder', async (e, gameDir = null) => {
    const base = gameDir || settingsManager.get().gameDir;
    const configFolder = path.join(base, 'config');
    if (!fs.existsSync(configFolder)) fs.mkdirSync(configFolder, { recursive: true });
    shell.openPath(configFolder);
    return true;
  });

  // VIDUIT Apex Client & Real FPS Engine Handlers
  ipcMain.handle('get-client-config', async (e, gameDir) => {
    return clientManager.getClientConfig(gameDir);
  });

  ipcMain.handle('save-client-config', async (e, config, gameDir) => {
    return clientManager.saveClientConfig(gameDir, config);
  });

  ipcMain.handle('switch-client-engine', async (e, engineId, gameDir) => {
    const res = clientManager.switchEngine(gameDir, engineId);
    settingsManager.update({ fpsProfile: engineId });
    return res;
  });

  ipcMain.handle('flush-client-ram', async () => {
    return await clientManager.flushRam();
  });

  ipcMain.handle('optimize-options', async (e, mode, gameDir) => {
    const targetDir = gameDir || settingsManager.get().gameDir;
    return optimizeMinecraftOptions(targetDir, mode);
  });

  // Download asset (Skin or Cape PNG) directly to user's selected file path
  ipcMain.handle('download-asset-file', async (e, { url, defaultFilename = 'minecraft_asset.png', title = 'Save Minecraft Asset' }) => {
    if (!mainWindow) return { success: false, error: 'No main window' };
    const result = await dialog.showSaveDialog(mainWindow, {
      title,
      defaultPath: path.join(app.getPath('downloads'), defaultFilename),
      filters: [{ name: 'PNG Image', extensions: ['png'] }]
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }

    try {
      const dest = result.filePath;
      if (url.startsWith('data:image/')) {
        const base64Data = url.replace(/^data:image\/[a-z]+;base64,/, '');
        fs.writeFileSync(dest, Buffer.from(base64Data, 'base64'));
      } else if (url.startsWith('file://')) {
        const localPath = url.split('?')[0].replace(/^file:\/\/\/?/, '').replace(/^\/([A-Za-z]:)/, '$1');
        fs.copyFileSync(decodeURIComponent(localPath), dest);
      } else if (url.startsWith('http://') || url.startsWith('https://')) {
        const axios = require('axios');
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 });
        fs.writeFileSync(dest, Buffer.from(resp.data));
      } else {
        const cleanUrl = url.split('?')[0];
        const candidates = [
          cleanUrl,
          path.join(__dirname, 'src', 'renderer', cleanUrl),
          path.join(__dirname, cleanUrl),
          path.join(app.getAppPath(), 'src', 'renderer', cleanUrl),
          path.join(app.getAppPath(), cleanUrl)
        ];
        let found = false;
        for (const cand of candidates) {
          if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            fs.copyFileSync(cand, dest);
            found = true;
            break;
          }
        }
        if (!found) {
          throw new Error('Asset source not found: ' + url);
        }
      }
      return { success: true, savedPath: dest };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Game Launcher
  ipcMain.handle('launch-game', async (e, launchOverrides = {}) => {
    const currentSettings = settingsManager.get();
    const activeAccount = accountsManager.getActiveAccount();

    if (!activeAccount) {
      throw new Error('No Minecraft account found. Please create a cracked/offline account first.');
    }

    const authPayload = accountsManager.getLaunchAuth(activeAccount);

    // Auto-sync custom skin & cape without restrictions to in-game client
    if (skinSync) {
      await skinSync.configureInGameSync(activeAccount, launchOverrides.gameDir || currentSettings.gameDir);
    }

    // Reset game-alive flag for this launch
    launcherEngine._gameConfirmedAlive = false;

    // Pass the live Mojang manifest latest versions for proper resolution
    let latestRelease = currentSettings.selectedVersion || '1.21.5';
    let latestSnapshot = '25w17a';
    try {
      const manifest = await versionManager.getMojangVersions(false);
      if (manifest && manifest.latest) {
        latestRelease = manifest.latest.release || latestRelease;
        latestSnapshot = manifest.latest.snapshot || latestSnapshot;
      }
    } catch (e) {
      console.warn('Could not fetch live manifest for latest version resolution:', e.message);
    }

    const mergedOptions = {
      version: launchOverrides.version || currentSettings.selectedVersion,
      gameDir: launchOverrides.gameDir || currentSettings.gameDir,
      auth: authPayload,
      memory: {
        min: launchOverrides.minRam || currentSettings.minRam || 2048,
        max: launchOverrides.maxRam || currentSettings.maxRam || 4096
      },
      fpsProfile: launchOverrides.fpsProfile || currentSettings.fpsProfile || 'zgc_generational',
      customFlags: currentSettings.customFlags || '',
      javaPath: currentSettings.javaPath || null,
      resolution: currentSettings.resolution || { width: 1280, height: 720, fullscreen: false },
      server: currentSettings.quickConnectServer || null,
      useDedicatedGpu: currentSettings.useDedicatedGpu !== false,
      dnsOverride: currentSettings.dnsOverride !== false,
      allowXmx: currentSettings.allowXmx !== false,
      _latestRelease: latestRelease,
      _latestSnapshot: latestSnapshot,
      _versionManager: versionManager,
      _modManager: modManager
    };

    // Do NOT close here — let the emitEvent callback handle close
    // only after the game process actually outputs stdout data
    const res = await launcherEngine.launch(mergedOptions);
    return res;
  });

  ipcMain.handle('get-last-logs', async () => {
    return launcherEngine ? launcherEngine.getLastLogs() : [];
  });

  ipcMain.handle('open-external-url', async (e, url) => {
    if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });

  // Files & Content
  ipcMain.handle('get-screenshots', async () => {
    return fileManager.getScreenshots();
  });

  ipcMain.handle('get-worlds', async () => {
    return fileManager.getWorlds();
  });

  ipcMain.handle('get-resource-packs', async () => {
    return fileManager.getResourcePacks();
  });

  ipcMain.handle('open-game-folder', async (e, subfolder) => {
    fileManager.openFolder(subfolder);
    return true;
  });

  ipcMain.handle('select-directory-dialog', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('select-file-dialog', async (e, filters = []) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: filters.length > 0 ? filters : [{ name: 'All Files', extensions: ['*'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });
}
