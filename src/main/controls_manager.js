// Controls Manager - PC Keybinds & Mobile Onscreen Touch Controls
// Supports in-launcher editing and importing from other launchers (Vanilla, Lunar, Badlion, TLauncher, Prism, PojavLauncher, FCL)
const fs = require('fs');
const path = require('path');

const DEFAULT_KEYBINDS = {
  'key_key.forward': 'key.keyboard.w',
  'key_key.left': 'key.keyboard.a',
  'key_key.back': 'key.keyboard.s',
  'key_key.right': 'key.keyboard.d',
  'key_key.jump': 'key.keyboard.space',
  'key_key.sneak': 'key.keyboard.left.shift',
  'key_key.sprint': 'key.keyboard.left.control',
  'key_key.drop': 'key.keyboard.q',
  'key_key.inventory': 'key.keyboard.e',
  'key_key.chat': 'key.keyboard.t',
  'key_key.playerlist': 'key.keyboard.tab',
  'key_key.pickItem': 'key.mouse.middle',
  'key_key.attack': 'key.mouse.left',
  'key_key.use': 'key.mouse.right',
  'key_key.command': 'key.keyboard.slash',
  'key_key.screenshot': 'key.keyboard.f2',
  'key_key.togglePerspective': 'key.keyboard.f5',
  'key_key.smoothCamera': 'key.keyboard.f6',
  'key_key.fullscreen': 'key.keyboard.f11',
  'key_key.spectatorOutlines': 'key.keyboard.none',
  'key_key.swapOffhand': 'key.keyboard.f',
  'key_key.saveToolbarActivator': 'key.keyboard.c',
  'key_key.loadToolbarActivator': 'key.keyboard.x',
  'key_key.advancements': 'key.keyboard.l'
};

const DEFAULT_MOBILE_LAYOUT = {
  version: 1,
  opacity: 0.65,
  scale: 1.0,
  vibration: true,
  stickType: 'dpad', // 'dpad' or 'joystick'
  buttons: [
    { id: 'btn_up', name: 'Forward', label: '▲', key: 'key.keyboard.w', xPct: 15, yPct: 68, width: 65, height: 65 },
    { id: 'btn_down', name: 'Back', label: '▼', key: 'key.keyboard.s', xPct: 15, yPct: 86, width: 65, height: 65 },
    { id: 'btn_left', name: 'Left', label: '◀', key: 'key.keyboard.a', xPct: 7, yPct: 77, width: 65, height: 65 },
    { id: 'btn_right', name: 'Right', label: '▶', key: 'key.keyboard.d', xPct: 23, yPct: 77, width: 65, height: 65 },
    { id: 'btn_jump', name: 'Jump', label: 'JUMP', key: 'key.keyboard.space', xPct: 88, yPct: 75, width: 85, height: 85 },
    { id: 'btn_sneak', name: 'Sneak', label: 'SHFT', key: 'key.keyboard.left.shift', xPct: 77, yPct: 82, width: 65, height: 65 },
    { id: 'btn_attack', name: 'Attack / Mine', label: 'HIT', key: 'key.mouse.left', xPct: 79, yPct: 62, width: 70, height: 70 },
    { id: 'btn_use', name: 'Use / Place', label: 'USE', key: 'key.mouse.right', xPct: 90, yPct: 62, width: 70, height: 70 },
    { id: 'btn_inv', name: 'Inventory', label: 'INV', key: 'key.keyboard.e', xPct: 50, yPct: 88, width: 65, height: 50 },
    { id: 'btn_chat', name: 'Chat', label: 'CHAT', key: 'key.keyboard.t', xPct: 40, yPct: 8, width: 60, height: 40 },
    { id: 'btn_f3', name: 'Debug (F3)', label: 'F3', key: 'key.keyboard.f3', xPct: 10, yPct: 8, width: 50, height: 40 },
    { id: 'btn_f5', name: 'Perspective (F5)', label: 'F5', key: 'key.keyboard.f5', xPct: 20, yPct: 8, width: 50, height: 40 },
    { id: 'btn_pause', name: 'Pause (ESC)', label: 'ESC', key: 'key.keyboard.escape', xPct: 90, yPct: 8, width: 55, height: 40 }
  ]
};

class ControlsManager {
  constructor(defaultGameDir) {
    this.defaultGameDir = defaultGameDir;
  }

  getOptionsFilePath(gameDir) {
    const base = gameDir || this.defaultGameDir;
    return path.join(base, 'options.txt');
  }

  getMobileControlsFilePath(gameDir) {
    const base = gameDir || this.defaultGameDir;
    return path.join(base, 'viduit_controls.json');
  }

  // Read all keybindings from options.txt
  getKeybinds(gameDir) {
    const optPath = this.getOptionsFilePath(gameDir);
    const keybinds = { ...DEFAULT_KEYBINDS };

    if (fs.existsSync(optPath)) {
      try {
        const content = fs.readFileSync(optPath, 'utf8');
        const lines = content.split(/\r?\n/);
        lines.forEach(line => {
          const idx = line.indexOf(':');
          if (idx > 0) {
            const key = line.slice(0, idx).trim();
            const val = line.slice(idx + 1).trim();
            if (key.startsWith('key_key.')) {
              keybinds[key] = val;
            }
          }
        });
      } catch (e) {
        console.warn('Error reading keybinds from options.txt:', e.message);
      }
    }

    return keybinds;
  }

  // Save modified keybinds into options.txt
  saveKeybinds(gameDir, updatedKeybinds) {
    const optPath = this.getOptionsFilePath(gameDir);
    const dir = path.dirname(optPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    let existingContent = '';
    if (fs.existsSync(optPath)) {
      try {
        existingContent = fs.readFileSync(optPath, 'utf8');
      } catch (e) {}
    }

    const lines = existingContent.split(/\r?\n/).filter(Boolean);
    const optionsMap = {};
    lines.forEach(line => {
      const idx = line.indexOf(':');
      if (idx > 0) {
        optionsMap[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    });

    // Update with new keybindings
    Object.keys(updatedKeybinds).forEach(k => {
      if (k.startsWith('key_key.')) {
        optionsMap[k] = updatedKeybinds[k];
      }
    });

    const newContent = Object.entries(optionsMap)
      .map(([k, v]) => `${k}:${v}`)
      .join('\n') + '\n';

    fs.writeFileSync(optPath, newContent, 'utf8');
    return { success: true, count: Object.keys(updatedKeybinds).length };
  }

  // Read mobile on-screen controls configuration
  getMobileLayout(gameDir) {
    const mobilePath = this.getMobileControlsFilePath(gameDir);
    if (fs.existsSync(mobilePath)) {
      try {
        const raw = fs.readFileSync(mobilePath, 'utf8');
        const parsed = JSON.parse(raw);
        return { ...DEFAULT_MOBILE_LAYOUT, ...parsed };
      } catch (e) {
        console.warn('Could not parse viduit_controls.json:', e.message);
      }
    }
    return { ...DEFAULT_MOBILE_LAYOUT };
  }

  // Save mobile on-screen controls
  saveMobileLayout(gameDir, layout) {
    const mobilePath = this.getMobileControlsFilePath(gameDir);
    const dir = path.dirname(mobilePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const merged = { ...DEFAULT_MOBILE_LAYOUT, ...layout };
    fs.writeFileSync(mobilePath, JSON.stringify(merged, null, 2), 'utf8');
    return { success: true };
  }

  // Get full combined controls
  getAllControls(gameDir) {
    return {
      keybinds: this.getKeybinds(gameDir),
      mobile: this.getMobileLayout(gameDir)
    };
  }

  // IMPORT from ANY other Minecraft launcher's options.txt (Lunar, Badlion, TLauncher, Prism, Feather, Vanilla)
  importFromOtherLauncherOptions(sourceOptionsPath, targetGameDir) {
    if (!fs.existsSync(sourceOptionsPath)) {
      throw new Error(`Source options.txt file not found at: ${sourceOptionsPath}`);
    }

    const content = fs.readFileSync(sourceOptionsPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const importedKeybinds = {};
    let count = 0;

    lines.forEach(line => {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim();
        if (key.startsWith('key_key.')) {
          importedKeybinds[key] = val;
          count++;
        }
      }
    });

    if (count === 0) {
      throw new Error('No valid keybindings found in the imported options.txt file.');
    }

    this.saveKeybinds(targetGameDir, importedKeybinds);
    return { success: true, importedCount: count, importedKeybinds };
  }

  // IMPORT from PojavLauncher / FCL control layout JSON (default.json, custom.json, control.json)
  importFromPojavOrFCL(sourceJsonPath, targetGameDir) {
    if (!fs.existsSync(sourceJsonPath)) {
      throw new Error(`PojavLauncher / FCL layout file not found at: ${sourceJsonPath}`);
    }

    const raw = fs.readFileSync(sourceJsonPath, 'utf8');
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      throw new Error('Invalid JSON format in the control layout file.');
    }

    // PojavLauncher format uses mControlDataList or buttons array
    const rawButtons = data.mControlDataList || data.buttons || data.controlList || [];
    if (!Array.isArray(rawButtons) || rawButtons.length === 0) {
      throw new Error('No button layout data recognized in the Pojav/FCL file.');
    }

    const newButtons = [];
    rawButtons.forEach((btn, index) => {
      // Pojav uses 0.0-1.0 percentages or pixel coordinates
      const xPct = btn.x <= 1.0 ? Math.round(btn.x * 100) : Math.round((btn.x / 1280) * 100);
      const yPct = btn.y <= 1.0 ? Math.round(btn.y * 100) : Math.round((btn.y / 720) * 100);

      // Keycode mapping
      let keyVal = 'key.keyboard.unknown';
      if (btn.keycodes && btn.keycodes.length > 0) {
        const code = btn.keycodes[0];
        keyVal = this.glfwCodeToKeyName(code);
      } else if (btn.key) {
        keyVal = btn.key;
      }

      newButtons.push({
        id: `pojav_btn_${index}`,
        name: btn.name || `Button ${index + 1}`,
        label: btn.name || 'BTN',
        key: keyVal,
        xPct: Math.max(0, Math.min(95, xPct)),
        yPct: Math.max(0, Math.min(95, yPct)),
        width: Math.min(120, Math.max(35, btn.width || 60)),
        height: Math.min(120, Math.max(35, btn.height || 60))
      });
    });

    const updatedMobile = {
      version: 1,
      opacity: data.opacity || 0.65,
      scale: data.scale || 1.0,
      vibration: true,
      stickType: 'dpad',
      buttons: newButtons
    };

    this.saveMobileLayout(targetGameDir, updatedMobile);
    return { success: true, importedButtonCount: newButtons.length, layout: updatedMobile };
  }

  // Convert GLFW / AWT / Android keycodes to Minecraft key strings
  glfwCodeToKeyName(code) {
    const map = {
      87: 'key.keyboard.w',
      65: 'key.keyboard.a',
      83: 'key.keyboard.s',
      68: 'key.keyboard.d',
      32: 'key.keyboard.space',
      340: 'key.keyboard.left.shift',
      341: 'key.keyboard.left.control',
      81: 'key.keyboard.q',
      69: 'key.keyboard.e',
      84: 'key.keyboard.t',
      258: 'key.keyboard.tab',
      256: 'key.keyboard.escape',
      290: 'key.keyboard.f1',
      291: 'key.keyboard.f2',
      292: 'key.keyboard.f3',
      293: 'key.keyboard.f4',
      294: 'key.keyboard.f5',
      300: 'key.keyboard.f11',
      '-100': 'key.mouse.left',
      '-99': 'key.mouse.right',
      '-98': 'key.mouse.middle'
    };
    return map[code] || `key.keyboard.${code}`;
  }

  // Export full controls backup
  exportControlsBackup(targetFilePath, gameDir) {
    const full = this.getAllControls(gameDir);
    fs.writeFileSync(targetFilePath, JSON.stringify(full, null, 2), 'utf8');
    return { success: true, path: targetFilePath };
  }

  // Reset controls to factory defaults
  resetToDefault(gameDir) {
    this.saveKeybinds(gameDir, DEFAULT_KEYBINDS);
    this.saveMobileLayout(gameDir, DEFAULT_MOBILE_LAYOUT);
    return { success: true };
  }
}

module.exports = {
  ControlsManager,
  DEFAULT_KEYBINDS,
  DEFAULT_MOBILE_LAYOUT
};
