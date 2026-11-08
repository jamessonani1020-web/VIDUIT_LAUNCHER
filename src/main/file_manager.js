// File & Content Manager: Worlds, Screenshots, Resource Packs, Logs
const fs = require('fs');
const path = require('path');
const { shell } = require('electron');

class FileManager {
  constructor(gameDir) {
    this.gameDir = gameDir;
  }

  getGameDir() {
    return this.gameDir;
  }

  setGameDir(newDir) {
    this.gameDir = newDir;
  }

  openFolder(subfolder = '') {
    // Sanitize subfolder to prevent directory traversal escape
    const safeSubfolder = (subfolder || '').replace(/[\/\\]\.\.[\/\\]/g, '').replace(/^\.\.[\/\\]?/, '').trim();
    const resolvedGameDir = path.resolve(this.gameDir);
    const target = safeSubfolder ? path.resolve(resolvedGameDir, safeSubfolder) : resolvedGameDir;

    // Strict containment check: target must start with resolvedGameDir
    if (!target.startsWith(resolvedGameDir)) {
      console.warn('Blocked path traversal attempt in openFolder:', subfolder);
      return;
    }

    if (!fs.existsSync(target)) {
      fs.mkdirSync(target, { recursive: true });
    }
    if (shell && shell.openPath) {
      shell.openPath(target);
    }
  }

  // Get screenshots list
  getScreenshots() {
    const ssDir = path.join(this.gameDir, 'screenshots');
    if (!fs.existsSync(ssDir)) return [];

    try {
      const files = fs.readdirSync(ssDir);
      return files
        .filter((f) => /\.(png|jpe?g)$/i.test(f))
        .map((filename) => {
          const filePath = path.join(ssDir, filename);
          const stat = fs.statSync(filePath);
          return {
            filename,
            path: filePath,
            createdAt: stat.mtime,
            sizeBytes: stat.size
          };
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } catch (e) {
      console.error('Error reading screenshots:', e);
      return [];
    }
  }

  // Get worlds/saves list
  getWorlds() {
    const savesDir = path.join(this.gameDir, 'saves');
    if (!fs.existsSync(savesDir)) return [];

    try {
      const subdirs = fs.readdirSync(savesDir);
      const worlds = [];
      for (const dirName of subdirs) {
        const full = path.join(savesDir, dirName);
        if (fs.statSync(full).isDirectory()) {
          const iconPath = path.join(full, 'icon.png');
          const hasIcon = fs.existsSync(iconPath);
          const stat = fs.statSync(full);
          worlds.push({
            folderName: dirName,
            path: full,
            hasIcon,
            iconPath: hasIcon ? iconPath : null,
            lastPlayed: stat.mtime
          });
        }
      }
      return worlds.sort((a, b) => b.lastPlayed.getTime() - a.lastPlayed.getTime());
    } catch (e) {
      return [];
    }
  }

  // Get resource packs
  getResourcePacks() {
    const rpDir = path.join(this.gameDir, 'resourcepacks');
    if (!fs.existsSync(rpDir)) return [];

    try {
      const entries = fs.readdirSync(rpDir);
      return entries.map((name) => {
        const full = path.join(rpDir, name);
        const stat = fs.statSync(full);
        return {
          name,
          path: full,
          isDirectory: stat.isDirectory(),
          sizeBytes: stat.size
        };
      });
    } catch (e) {
      return [];
    }
  }

  // Get latest crash reports or logs
  getLatestLogs() {
    const logPath = path.join(this.gameDir, 'logs', 'latest.log');
    if (fs.existsSync(logPath)) {
      try {
        const content = fs.readFileSync(logPath, 'utf8');
        return content.slice(-50000); // last 50KB
      } catch (e) {
        return '';
      }
    }
    return '';
  }
}

module.exports = {
  FileManager
};
