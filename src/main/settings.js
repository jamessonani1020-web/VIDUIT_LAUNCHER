// Settings & Preferences Manager
const fs = require('fs');
const path = require('path');
const os = require('os');
const { getSystemMemoryInfo } = require('./fps_optimizer');

class SettingsManager {
  constructor(storageDir) {
    this.storagePath = path.join(storageDir, 'settings.json');
    this.defaultGameDir = process.platform === 'win32'
      ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), '.minecraft')
      : path.join(os.homedir(), '.minecraft');

    const memInfo = getSystemMemoryInfo();

    this.defaults = {
      gameDir: this.defaultGameDir,
      selectedVersion: '1.21.11',
      versionFilter: 'release',
      fpsProfile: memInfo.recommendedEngine || 'aikar_g1gc',
      minRam: memInfo.recommendedMinRAM || 1024,
      maxRam: memInfo.recommendedRAM || 4096,
      customFlags: '',
      javaPath: '',
      resolution: {
        width: 1280,
        height: 720,
        fullscreen: false
      },
      language: 'en',
      accentColor: '#cbd5e1',
      darkTheme: true,
      instSorting: 'name',
      hideDefault: false,
      showConsole: false,
      nativeTitlebar: false,
      allowXmx: true,
      useDedicatedGpu: true,
      discordRpc: true,
      dnsOverride: false,
      lanOffline: false,
      modernForge: true,
      closeOnLaunch: true,
      theme: 'voxel_lush',
      soundEffects: true,
      quickConnectServer: ''
    };

    this.settings = { ...this.defaults };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.storagePath)) {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.settings = { ...this.defaults, ...parsed };
      } else {
        this.save();
      }
    } catch (e) {
      console.error('Error loading settings:', e);
      this.settings = { ...this.defaults };
    }
  }

  save() {
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.storagePath, JSON.stringify(this.settings, null, 2));
    } catch (e) {
      console.error('Error saving settings:', e);
    }
  }

  get() {
    return { ...this.settings };
  }

  update(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.save();
    return this.settings;
  }
}

module.exports = {
  SettingsManager
};
