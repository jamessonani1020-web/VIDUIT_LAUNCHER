// VIDUIT Apex In-Game Client - Transparent Overlay & Global Hotkeys Manager
const { BrowserWindow, globalShortcut, screen, ipcMain, app } = require('electron');
const path = require('path');
const os = require('os');
const { optimizeMinecraftOptions } = require('./fps_optimizer');

class OverlayManager {
  constructor(clientManager, settingsManager, getGameDir) {
    this.clientManager = clientManager;
    this.settingsManager = settingsManager;
    this.getGameDir = getGameDir;
    this.overlayWindow = null;
    this.isMenuOpen = false;
    this.isHudVisible = true;
    this.hotkeysRegistered = false;
    this.pollInterval = null;

    this.registerIpc();
  }

  registerIpc() {
    ipcMain.handle('toggle-test-overlay', async () => {
      if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
        this.stopOverlay();
        return { active: false };
      } else {
        this.startOverlay();
        return { active: true };
      }
    });

    ipcMain.handle('is-overlay-open', async () => {
      return Boolean(this.overlayWindow && !this.overlayWindow.isDestroyed());
    });

    ipcMain.handle('get-overlay-data', async () => {
      const gameDir = this.getGameDir();
      const config = this.clientManager.getClientConfig(gameDir);
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;

      return {
        config,
        systemMem: {
          totalMB: Math.round(totalMem / (1024 * 1024)),
          usedMB: Math.round(usedMem / (1024 * 1024)),
          freeMB: Math.round(freeMem / (1024 * 1024)),
          percent: Math.round((usedMem / totalMem) * 100)
        },
        isMenuOpen: this.isMenuOpen,
        isHudVisible: this.isHudVisible
      };
    });

    ipcMain.on('overlay-close-menu', () => {
      this.setMenuOpen(false);
    });

    ipcMain.on('overlay-switch-engine', (e, engineId) => {
      const gameDir = this.getGameDir();
      this.clientManager.switchEngine(gameDir, engineId);
      this.settingsManager.update({ fpsProfile: engineId });

      this.notifyOverlay('engine_changed', {
        engineId,
        message: `Engine active: ${engineId.replace('_', ' ').toUpperCase()}`
      });
    });

    ipcMain.on('overlay-save-modules', (e, modules) => {
      const gameDir = this.getGameDir();
      const current = this.clientManager.getClientConfig(gameDir);
      current.modules = { ...current.modules, ...modules };
      this.clientManager.saveClientConfig(gameDir, current);
    });

    ipcMain.on('overlay-flush-ram', async () => {
      await this.triggerRamFlush();
    });
  }

  startOverlay() {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.show();
      this.registerGlobalHotkeys();
      return;
    }

    const primaryDisplay = screen.getPrimaryDisplay();
    const { x, y, width, height } = primaryDisplay.bounds;

    this.overlayWindow = new BrowserWindow({
      x,
      y,
      width,
      height,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      resizable: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '..', '..', 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    });

    // Keep on top of full-screen games on Windows
    this.overlayWindow.setAlwaysOnTop(true, 'screen-saver');
    this.overlayWindow.setIgnoreMouseEvents(true, { forward: true });

    const overlayHtml = path.join(__dirname, '..', 'renderer', 'overlay.html');
    this.overlayWindow.loadFile(overlayHtml);

    this.overlayWindow.once('ready-to-show', () => {
      if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
        this.overlayWindow.showInactive();
        this.registerGlobalHotkeys();
        this.startMemoryTicker();
      }
    });

    this.overlayWindow.on('closed', () => {
      this.overlayWindow = null;
      this.isMenuOpen = false;
      this.unregisterGlobalHotkeys();
      this.stopMemoryTicker();
    });
  }

  stopOverlay() {
    this.unregisterGlobalHotkeys();
    this.stopMemoryTicker();
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.close();
      this.overlayWindow = null;
    }
    this.isMenuOpen = false;
  }

  registerGlobalHotkeys() {
    if (this.hotkeysRegistered) return;

    try {
      // F7: Toggle in-game Client Menu
      globalShortcut.register('F7', () => {
        this.toggleMenu();
      });

      // Shift+F7: Secondary hotkey in case F7 is mapped in-game
      globalShortcut.register('Shift+F7', () => {
        this.toggleMenu();
      });

      // CommandOrControl+Shift+C: Universal fallback hotkey
      globalShortcut.register('CommandOrControl+Shift+C', () => {
        this.toggleMenu();
      });

      // F8: Instant in-game RAM cleaner flush
      globalShortcut.register('F8', () => {
        this.triggerRamFlush();
      });

      // F9: Toggle HUD visibility
      globalShortcut.register('F9', () => {
        this.toggleHud();
      });

      this.hotkeysRegistered = true;
      console.log('[CLIENT] In-Game Apex Client hotkeys registered (F7=Menu, F8=RAM Flush, F9=Toggle HUD)');
    } catch (e) {
      console.warn('Notice while registering global hotkeys:', e.message);
    }
  }

  unregisterGlobalHotkeys() {
    if (!this.hotkeysRegistered) return;
    try {
      globalShortcut.unregister('F7');
      globalShortcut.unregister('Shift+F7');
      globalShortcut.unregister('CommandOrControl+Shift+C');
      globalShortcut.unregister('F8');
      globalShortcut.unregister('F9');
    } catch (e) {
      console.warn('Error unregistering shortcuts:', e.message);
    }
    this.hotkeysRegistered = false;
  }

  toggleMenu() {
    this.setMenuOpen(!this.isMenuOpen);
  }

  setMenuOpen(open) {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;

    this.isMenuOpen = open;
    this.overlayWindow.webContents.send('set-menu-open', open);

    if (open) {
      // Allow user to click and interact with in-game menu
      this.overlayWindow.setIgnoreMouseEvents(false);
      this.overlayWindow.setFocusable(true);
      this.overlayWindow.focus();
    } else {
      // Pass all mouse clicks through back to Minecraft
      this.overlayWindow.setIgnoreMouseEvents(true, { forward: true });
      this.overlayWindow.setFocusable(false);
      this.overlayWindow.blur();
    }
  }

  toggleHud() {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;
    this.isHudVisible = !this.isHudVisible;
    this.overlayWindow.webContents.send('toggle-hud-visibility', this.isHudVisible);

    this.notifyOverlay('hud_toggle', {
      visible: this.isHudVisible,
      message: this.isHudVisible ? 'Apex HUD: Visible' : 'Apex HUD: Hidden'
    });
  }

  async triggerRamFlush() {
    const res = await this.clientManager.flushRam();
    this.notifyOverlay('ram_flush', {
      freedMb: res.freedMb,
      timestamp: res.timestamp,
      message: `Cleaned ${res.freedMb} MB RAM with 0 Freeze!`
    });
  }

  notifyOverlay(type, payload) {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send('overlay-notification', { type, ...payload });
    }
  }

  startMemoryTicker() {
    this.stopMemoryTicker();
    this.pollInterval = setInterval(() => {
      if (!this.overlayWindow || this.overlayWindow.isDestroyed()) {
        this.stopMemoryTicker();
        return;
      }
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      this.overlayWindow.webContents.send('memory-tick', {
        totalMB: Math.round(totalMem / (1024 * 1024)),
        usedMB: Math.round(usedMem / (1024 * 1024)),
        percent: Math.round((usedMem / totalMem) * 100)
      });
    }, 1500);
  }

  stopMemoryTicker() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

module.exports = {
  OverlayManager
};
