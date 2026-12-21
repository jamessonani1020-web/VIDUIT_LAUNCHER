// Controls Manager - Desktop PC Keybindings (Syncs directly with Minecraft options.txt)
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

class ControlsManager {
  constructor(defaultGameDir) {
    this.defaultGameDir = defaultGameDir;
  }

  getOptionsFilePath(gameDir) {
    const base = gameDir || this.defaultGameDir;
    return path.join(base, 'options.txt');
  }

  // Read all keybindings from options.txt
  getKeybinds(gameDir) {
    const optPath = this.getOptionsFilePath(gameDir);
    const keybinds = { ...DEFAULT_KEYBINDS };

    if (fs.existsSync(optPath)) {
      try {
        const content = fs.readFileSync(optPath, 'utf8');
        const lines = content.split(/\r?\n/);
        lines.forEach((line) => {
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

  // Save modified keybinds into options.txt cleanly preserving all other Minecraft options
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
    lines.forEach((line) => {
      const idx = line.indexOf(':');
      if (idx > 0) {
        optionsMap[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    });

    Object.keys(updatedKeybinds || {}).forEach((k) => {
      if (k.startsWith('key_key.') && typeof updatedKeybinds[k] === 'string') {
        optionsMap[k] = updatedKeybinds[k];
      }
    });

    const newContent = Object.entries(optionsMap)
      .map(([k, v]) => `${k}:${v}`)
      .join('\n') + '\n';

    fs.writeFileSync(optPath, newContent, 'utf8');
    return { success: true, count: Object.keys(updatedKeybinds || {}).length, path: optPath };
  }

  getAllControls(gameDir) {
    return {
      keybinds: this.getKeybinds(gameDir)
    };
  }

  // Import from another launcher's options.txt (Lunar, Badlion, TLauncher, Prism, Feather, Vanilla)
  importFromOtherLauncherOptions(sourceOptionsPath, targetGameDir) {
    if (!fs.existsSync(sourceOptionsPath)) {
      throw new Error(`Source options.txt file not found at: ${sourceOptionsPath}`);
    }

    const content = fs.readFileSync(sourceOptionsPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const importedKeybinds = {};
    let count = 0;

    lines.forEach((line) => {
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

  // Import from exported VIDUIT JSON backup
  importFromJson(sourceJsonPath, targetGameDir) {
    if (!fs.existsSync(sourceJsonPath)) {
      throw new Error(`Controls JSON file not found at: ${sourceJsonPath}`);
    }

    let data = null;
    try {
      data = JSON.parse(fs.readFileSync(sourceJsonPath, 'utf8'));
    } catch (e) {
      throw new Error('Invalid JSON format in the controls backup file.');
    }

    const keybindsObj = data?.keybinds || (Object.keys(data || {}).some((k) => k.startsWith('key_key.')) ? data : null);
    if (!keybindsObj) {
      throw new Error('No valid keybindings found in the JSON file.');
    }

    const imported = {};
    let count = 0;
    Object.entries(keybindsObj).forEach(([k, v]) => {
      if (k.startsWith('key_key.') && typeof v === 'string') {
        imported[k] = v;
        count++;
      }
    });

    if (count === 0) {
      throw new Error('No valid keybindings found in the JSON file.');
    }

    this.saveKeybinds(targetGameDir, imported);
    return { success: true, importedCount: count, importedKeybinds: imported };
  }

  exportControlsBackup(targetFilePath, gameDir) {
    const full = this.getAllControls(gameDir);
    fs.writeFileSync(targetFilePath, JSON.stringify(full, null, 2), 'utf8');
    return { success: true, path: targetFilePath };
  }

  resetToDefault(gameDir) {
    this.saveKeybinds(gameDir, DEFAULT_KEYBINDS);
    return { success: true };
  }
}

module.exports = {
  ControlsManager,
  DEFAULT_KEYBINDS
};
