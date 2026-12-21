// Secure Preload Bridge for Aetheris Launcher
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aetherisAPI', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  openExternal: (url) => ipcRenderer.invoke('open-external-url', url),

  // Game Launch
  launchGame: (options) => ipcRenderer.invoke('launch-game', options),
  getLastLogs: () => ipcRenderer.invoke('get-last-logs'),
  
  // Accounts & Skins/Capes (No Restrictions)
  getAccounts: () => ipcRenderer.invoke('get-accounts'),
  setActiveAccount: (id) => ipcRenderer.invoke('set-active-account', id),
  createCrackedAccount: (username, skinUrl, capeUrl) => ipcRenderer.invoke('create-cracked-account', username, skinUrl, capeUrl),
  updateAccountSkin: (id, skinUrl, gameDir) => ipcRenderer.invoke('update-account-skin', id, skinUrl, gameDir),
  updateAccountCape: (id, capeUrl, capePreset, gameDir) => ipcRenderer.invoke('update-account-cape', id, capeUrl, capePreset, gameDir),
  updateAccountSkinType: (id, skinType, gameDir) => ipcRenderer.invoke('update-account-skin-type', id, skinType, gameDir),
  getCapePresets: () => ipcRenderer.invoke('get-cape-presets'),
  uploadSkinFile: (id, gameDir) => ipcRenderer.invoke('upload-skin-file', id, gameDir),
  uploadCapeFile: (id, gameDir) => ipcRenderer.invoke('upload-cape-file', id, gameDir),
  syncSkinAndCapeInGame: (id, gameDir) => ipcRenderer.invoke('sync-skin-and-cape-in-game', id, gameDir),
  deleteAccount: (id) => ipcRenderer.invoke('delete-account', id),
  startMicrosoftLogin: () => ipcRenderer.invoke('start-microsoft-login'),
  pollMicrosoftLogin: () => ipcRenderer.invoke('poll-microsoft-login'),

  // Custom Vault (Saved Custom Skins & Capes)
  getSavedVault: () => ipcRenderer.invoke('get-saved-vault'),
  addSavedSkin: (name, url) => ipcRenderer.invoke('add-saved-skin', name, url),
  removeSavedSkin: (id) => ipcRenderer.invoke('remove-saved-skin', id),
  addSavedCape: (name, url, presetId) => ipcRenderer.invoke('add-saved-cape', name, url, presetId),
  removeSavedCape: (id) => ipcRenderer.invoke('remove-saved-cape', id),

  // Versions
  getVersions: (forceRefresh) => ipcRenderer.invoke('get-versions', forceRefresh),
  installVanilla: (gameVersion) => ipcRenderer.invoke('install-vanilla', gameVersion),
  installFabric: (gameVersion, loaderVersion) => ipcRenderer.invoke('install-fabric', gameVersion, loaderVersion),
  installQuilt: (gameVersion, loaderVersion) => ipcRenderer.invoke('install-quilt', gameVersion, loaderVersion),
  installForge: (gameVersion, loaderVersion) => ipcRenderer.invoke('install-forge', gameVersion, loaderVersion),
  installNeoForge: (gameVersion, loaderVersion) => ipcRenderer.invoke('install-neoforge', gameVersion, loaderVersion),
  getLoaderVersions: (loader, gameVersion) => ipcRenderer.invoke('get-loader-versions', loader, gameVersion),
  openInstanceFolder: (gameDir) => ipcRenderer.invoke('open-instance-folder', gameDir),

  // Mods
  searchMods: (options) => ipcRenderer.invoke('search-mods', options),
  installMod: (slugOrId, gameVersion, loader, projectType, gameDir) => ipcRenderer.invoke('install-mod', slugOrId, gameVersion, loader, projectType, gameDir),
  importModpackFile: (filePath) => ipcRenderer.invoke('import-modpack-file', filePath),
  installFPSPack: (gameVersion, loader, gameDir) => ipcRenderer.invoke('install-fps-pack', gameVersion, loader, gameDir),
  getInstalledMods: (gameDir) => ipcRenderer.invoke('get-installed-mods', gameDir),
  toggleMod: (filename, gameDir) => ipcRenderer.invoke('toggle-mod', filename, gameDir),
  deleteMod: (filename, gameDir) => ipcRenderer.invoke('delete-mod', filename, gameDir),
  getProjectVersions: (slugOrId) => ipcRenderer.invoke('get-project-versions', slugOrId),
  openModsFolder: (gameDir) => ipcRenderer.invoke('open-mods-folder', gameDir),
  openConfigFolder: (gameDir) => ipcRenderer.invoke('open-config-folder', gameDir),

  // Optimization & System
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  getInstalledJavas: () => ipcRenderer.invoke('get-installed-javas'),
  getFPSProfiles: () => ipcRenderer.invoke('get-fps-profiles'),
  getRecommendedJava: (version) => ipcRenderer.invoke('get-recommended-java', version),
  ensureJavaRuntime: (major) => ipcRenderer.invoke('ensure-java-runtime', major),
  optimizeOptions: (mode, gameDir) => ipcRenderer.invoke('optimize-options', mode, gameDir),

  // VIDUIT Apex Client & Real FPS Engine
  getClientConfig: (gameDir) => ipcRenderer.invoke('get-client-config', gameDir),
  saveClientConfig: (config, gameDir) => ipcRenderer.invoke('save-client-config', config, gameDir),
  switchClientEngine: (engineId, gameDir) => ipcRenderer.invoke('switch-client-engine', engineId, gameDir),
  flushClientRam: () => ipcRenderer.invoke('flush-client-ram'),
  downloadAssetFile: (payload) => ipcRenderer.invoke('download-asset-file', payload),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

  // Controls & Keybindings (Editable & Importable from other launchers)
  getControls: (gameDir) => ipcRenderer.invoke('get-controls', gameDir),
  saveControls: (payload, gameDir) => ipcRenderer.invoke('save-controls', payload, gameDir),
  importControlsFile: (customFilePath, gameDir) => ipcRenderer.invoke('import-controls-file', customFilePath, gameDir),
  exportControlsFile: (targetPath, gameDir) => ipcRenderer.invoke('export-controls-file', targetPath, gameDir),
  resetControls: (gameDir) => ipcRenderer.invoke('reset-controls', gameDir),

  // Content & Files
  getScreenshots: () => ipcRenderer.invoke('get-screenshots'),
  getWorlds: () => ipcRenderer.invoke('get-worlds'),
  getResourcePacks: () => ipcRenderer.invoke('get-resource-packs'),
  openGameFolder: (subfolder) => ipcRenderer.invoke('open-game-folder', subfolder),
  selectDirectoryDialog: () => ipcRenderer.invoke('select-directory-dialog'),
  selectFileDialog: (filters) => ipcRenderer.invoke('select-file-dialog', filters),

  // Event Listeners from Main process
  onLaunchStatus: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('launch-status', sub);
    return () => ipcRenderer.removeListener('launch-status', sub);
  },
  onLaunchProgress: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('launch-progress', sub);
    return () => ipcRenderer.removeListener('launch-progress', sub);
  },
  onLaunchDownload: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('launch-download', sub);
    return () => ipcRenderer.removeListener('launch-download', sub);
  },
  onLaunchLog: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('launch-log', sub);
    return () => ipcRenderer.removeListener('launch-log', sub);
  },
  onLaunchClosed: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('launch-closed', sub);
    return () => ipcRenderer.removeListener('launch-closed', sub);
  },
  onLaunchError: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('launch-error', sub);
    return () => ipcRenderer.removeListener('launch-error', sub);
  },
  onModProgress: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('mod-progress', sub);
    return () => ipcRenderer.removeListener('mod-progress', sub);
  },

  // In-Game Apex Client Overlay & Keybinds
  toggleTestOverlay: () => ipcRenderer.invoke('toggle-test-overlay'),
  isOverlayOpen: () => ipcRenderer.invoke('is-overlay-open'),
  getOverlayData: () => ipcRenderer.invoke('get-overlay-data'),
  overlayCloseMenu: () => ipcRenderer.send('overlay-close-menu'),
  overlaySwitchEngine: (engineId) => ipcRenderer.send('overlay-switch-engine', engineId),
  overlaySaveModules: (modules) => ipcRenderer.send('overlay-save-modules', modules),
  overlayFlushRam: () => ipcRenderer.send('overlay-flush-ram'),
  onSetMenuOpen: (cb) => {
    const sub = (e, open) => cb(open);
    ipcRenderer.on('set-menu-open', sub);
    return () => ipcRenderer.removeListener('set-menu-open', sub);
  },
  onToggleHudVisibility: (cb) => {
    const sub = (e, visible) => cb(visible);
    ipcRenderer.on('toggle-hud-visibility', sub);
    return () => ipcRenderer.removeListener('toggle-hud-visibility', sub);
  },
  onOverlayNotification: (cb) => {
    const sub = (e, notif) => cb(notif);
    ipcRenderer.on('overlay-notification', sub);
    return () => ipcRenderer.removeListener('overlay-notification', sub);
  },
  onMemoryTick: (cb) => {
    const sub = (e, data) => cb(data);
    ipcRenderer.on('memory-tick', sub);
    return () => ipcRenderer.removeListener('memory-tick', sub);
  }
});

