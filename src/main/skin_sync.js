// Universal Skin & Cape System (No Restrictions)
// Allows any skin and any cape to be rendered in launcher 3D viewer
// and synced to in-game Minecraft client & multiplayer servers via CustomSkinLoader & Ely.by & local injection.

const fs = require('fs');
const path = require('path');

let CAPE_PRESETS = [];
try {
  const capesJsonPath = path.join(__dirname, 'capes_data.json');
  if (fs.existsSync(capesJsonPath)) {
    CAPE_PRESETS = JSON.parse(fs.readFileSync(capesJsonPath, 'utf8'));
  }
} catch (e) {
  console.warn('Failed to load capes_data.json, fallback to basic list:', e);
}

if (!CAPE_PRESETS || CAPE_PRESETS.length === 0) {
  CAPE_PRESETS = [
    { id: 'minecon_2011', name: 'Minecon 2011 (Red Creeper)', filename: 'minecon_2011.png', url: 'assets/capes/minecon_2011.png', category: 'Minecon & Official' },
    { id: 'minecon_2012', name: 'Minecon 2012 (Golden Pickaxe)', filename: 'minecon_2012.png', url: 'assets/capes/minecon_2012.png', category: 'Minecon & Official' },
    { id: 'migrator', name: 'Migrator Cape (Official Mojang)', filename: 'migrator.png', url: 'assets/capes/migrator.png', category: 'Minecon & Official' },
    { id: 'optifine_red', name: 'OptiFine Classic Crimson OF', filename: 'optifine_red.png', url: 'assets/capes/optifine_red.png', category: 'OptiFine Series' }
  ];
}

class UniversalSkinSync {
  constructor(gameDir, storageDir) {
    this.gameDir = gameDir;
    this.storageDir = storageDir;
    this.skinsDir = path.join(storageDir, 'skins');
    this.capesDir = path.join(storageDir, 'capes');
    this.ensureDirs();
  }

  ensureDirs() {
    if (!fs.existsSync(this.skinsDir)) fs.mkdirSync(this.skinsDir, { recursive: true });
    if (!fs.existsSync(this.capesDir)) fs.mkdirSync(this.capesDir, { recursive: true });
  }

  // Save an uploaded local PNG skin
  saveUploadedSkin(accountName, sourceFilePath) {
    this.ensureDirs();
    const dest = path.join(this.skinsDir, `${accountName.toLowerCase()}_skin.png`);
    fs.copyFileSync(sourceFilePath, dest);
    return dest;
  }

  // Save an uploaded local PNG cape
  saveUploadedCape(accountName, sourceFilePath) {
    this.ensureDirs();
    const dest = path.join(this.capesDir, `${accountName.toLowerCase()}_cape.png`);
    fs.copyFileSync(sourceFilePath, dest);
    return dest;
  }

  // Helper: resolve clean local file path from file:// URI
  cleanFilePath(uri) {
    if (!uri) return null;
    let clean = uri.replace(/^file:\/\/\/?/, '');
    if (process.platform === 'win32') {
      clean = clean.replace(/^\/([a-zA-Z]:)/, '$1');
    }
    try {
      clean = decodeURIComponent(clean);
    } catch (_) {}
    return path.normalize(clean);
  }

  // Automatically configures in-game CustomSkinLoader & Offline Universal ResourcePack
  // so that both cracked & premium players see the skin & cape both ONLINE and OFFLINE!
  async configureInGameSync(account, customGameDir = null) {
    if (!account) return false;

    try {
      const activeGameDir = customGameDir || this.gameDir;
      const cslDir = path.join(activeGameDir, 'CustomSkinLoader');
      const cslLocalDir = path.join(cslDir, 'LocalSkin', 'skins');
      const cslCapesDir = path.join(cslDir, 'LocalSkin', 'capes');

      if (!fs.existsSync(cslLocalDir)) fs.mkdirSync(cslLocalDir, { recursive: true });
      if (!fs.existsSync(cslCapesDir)) fs.mkdirSync(cslCapesDir, { recursive: true });

      const rawName = (account.name || account.username || 'player');
      const cleanName = rawName.toLowerCase();

      // ==========================================
      // 1. Resolve & Write Player Skin (Online & Offline)
      // ==========================================
      let skinSource = null;
      let skinBuffer = null;

      if (account.skinUrl) {
        if (account.skinUrl.startsWith('data:image/')) {
          const match = account.skinUrl.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
          if (match) skinBuffer = Buffer.from(match[1], 'base64');
        } else if (account.skinUrl.startsWith('file://')) {
          const fp = this.cleanFilePath(account.skinUrl);
          if (fp && fs.existsSync(fp)) skinSource = fp;
        } else if (account.skinUrl.startsWith('http://') || account.skinUrl.startsWith('https://')) {
          // Asynchronously fetch remote skin texture or use cached version
          try {
            const axios = require('axios');
            const resp = await axios.get(account.skinUrl, { responseType: 'arraybuffer', timeout: 8000 });
            if (resp && resp.data && resp.data.length > 0) {
              skinBuffer = Buffer.from(resp.data);
            }
          } catch (netErr) {
            console.warn('Network error fetching remote skin, trying cached backup:', netErr.message);
          }
          if (!skinBuffer) {
            const cachedSkin = path.join(this.skinsDir, cleanName + '_skin.png');
            if (fs.existsSync(cachedSkin)) {
              skinSource = cachedSkin;
            }
          }
        } else {
          // Relative asset path
          const relPaths = [
            path.resolve(__dirname, '..', 'renderer', account.skinUrl),
            path.resolve(__dirname, '..', 'renderer', 'assets', 'skins', path.basename(account.skinUrl)),
            path.resolve(this.skinsDir, path.basename(account.skinUrl))
          ];
          for (const rp of relPaths) {
            if (fs.existsSync(rp)) { skinSource = rp; break; }
          }
        }
      }

      // Check persistent local backup in storageDir if not resolved yet
      if (!skinSource && !skinBuffer) {
        const localSkin = path.join(this.skinsDir, cleanName + '_skin.png');
        if (fs.existsSync(localSkin)) skinSource = localSkin;
      }

      // Write skin to LocalSkin folder and storage backup
      const outLocalSkinClean = path.join(cslLocalDir, cleanName + '.png');
      const outLocalSkinRaw = path.join(cslLocalDir, rawName + '.png');
      const outStorageSkin = path.join(this.skinsDir, cleanName + '_skin.png');

      if (skinBuffer) {
        fs.writeFileSync(outLocalSkinClean, skinBuffer);
        fs.writeFileSync(outLocalSkinRaw, skinBuffer);
        fs.writeFileSync(outStorageSkin, skinBuffer);
        skinSource = outStorageSkin;
      } else if (skinSource && fs.existsSync(skinSource)) {
        fs.copyFileSync(skinSource, outLocalSkinClean);
        fs.copyFileSync(skinSource, outLocalSkinRaw);
        if (skinSource !== outStorageSkin) {
          try { fs.copyFileSync(skinSource, outStorageSkin); } catch (_) {}
        }
      }

      // ==========================================
      // 2. Resolve & Write Player Cape (Online & Offline)
      // ==========================================
      const outLocalCapeClean = path.join(cslCapesDir, cleanName + '.png');
      const outLocalCapeRaw = path.join(cslCapesDir, rawName + '.png');
      const outStorageCape = path.join(this.capesDir, cleanName + '_cape.png');

      let capeSource = null;
      let capeBuffer = null;

      if (account.capeUrl) {
        if (account.capeUrl.startsWith('data:image/')) {
          const match = account.capeUrl.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
          if (match) capeBuffer = Buffer.from(match[1], 'base64');
        } else if (account.capeUrl.startsWith('file://')) {
          const fp = this.cleanFilePath(account.capeUrl);
          if (fp && fs.existsSync(fp)) capeSource = fp;
        } else if (account.capeUrl.startsWith('http://') || account.capeUrl.startsWith('https://')) {
          try {
            const axios = require('axios');
            const resp = await axios.get(account.capeUrl, { responseType: 'arraybuffer', timeout: 8000 });
            if (resp && resp.data && resp.data.length > 0) {
              capeBuffer = Buffer.from(resp.data);
            }
          } catch (netErr) {
            console.warn('Network error fetching remote cape, trying cached backup:', netErr.message);
          }
          if (!capeBuffer) {
            if (fs.existsSync(outStorageCape)) capeSource = outStorageCape;
          }
        } else {
          // Check presets & renderer assets
          const candidates = [];
          if (account.capePreset && account.capePreset !== 'custom') {
            const preset = CAPE_PRESETS.find((p) => p.id === account.capePreset || p.url === account.capeUrl || p.file === account.capeUrl);
            if (preset) {
              const fn = preset.filename || (preset.file ? path.basename(preset.file) : (preset.url ? path.basename(preset.url) : (preset.id + '.png')));
              candidates.push(path.join(__dirname, '..', 'renderer', 'assets', 'capes', fn));
            }
          }
          candidates.push(path.resolve(__dirname, '..', 'renderer', account.capeUrl));
          candidates.push(path.resolve(__dirname, '..', 'renderer', 'assets', 'capes', path.basename(account.capeUrl)));
          candidates.push(path.resolve(this.capesDir, path.basename(account.capeUrl)));

          for (const cand of candidates) {
            if (fs.existsSync(cand)) { capeSource = cand; break; }
          }
        }
      }

      // Check persistent local cape backup if not resolved
      if (!capeSource && !capeBuffer && account.capeUrl) {
        if (fs.existsSync(outStorageCape)) capeSource = outStorageCape;
      }

      // If cape is explicitly unequipped/removed, clean up files!
      if (!account.capeUrl) {
        try { if (fs.existsSync(outLocalCapeClean)) fs.unlinkSync(outLocalCapeClean); } catch (_) {}
        try { if (fs.existsSync(outLocalCapeRaw)) fs.unlinkSync(outLocalCapeRaw); } catch (_) {}
        capeSource = null;
        capeBuffer = null;
      } else {
        if (capeBuffer) {
          fs.writeFileSync(outLocalCapeClean, capeBuffer);
          fs.writeFileSync(outLocalCapeRaw, capeBuffer);
          fs.writeFileSync(outStorageCape, capeBuffer);
          capeSource = outStorageCape;
        } else if (capeSource && fs.existsSync(capeSource)) {
          fs.copyFileSync(capeSource, outLocalCapeClean);
          fs.copyFileSync(capeSource, outLocalCapeRaw);
          if (capeSource !== outStorageCape) {
            try { fs.copyFileSync(capeSource, outStorageCape); } catch (_) {}
          }
        }
      }

      // ==========================================
      // 3. Clear Stale CSL Caches (Forces Instant In-Game Reload)
      // ==========================================
      const cacheDir = path.join(cslDir, 'caches');
      const profileCacheDir = path.join(cslDir, 'ProfileCache');
      if (fs.existsSync(cacheDir)) {
        try {
          const files = fs.readdirSync(cacheDir);
          for (const f of files) {
            try { fs.unlinkSync(path.join(cacheDir, f)); } catch (_) {}
          }
        } catch (_) {}
      }
      if (fs.existsSync(profileCacheDir)) {
        try {
          const files = fs.readdirSync(profileCacheDir);
          for (const f of files) {
            try { fs.unlinkSync(path.join(profileCacheDir, f)); } catch (_) {}
          }
        } catch (_) {}
      }

      // ==========================================
      // 4. Generate CustomSkinLoader.json Config
      // ==========================================
      const cslConfig = {
        version: "15.1",
        enable: true,
        enableCape: true,
        forceLoadAllTextures: false,
        forceDisableCache: true,
        enableLocalProfileCache: false,
        enableCacheAutoClean: true,
        loadlist: [
          {
            name: "GameProfile",
            type: "GameProfile"
          },
          {
            name: "LocalSkin",
            type: "Legacy",
            checkPNG: "false",
            skin: "LocalSkin/skins/{USERNAME}.png",
            model: account.skinType === 'slim' ? 'slim' : 'auto',
            cape: "LocalSkin/capes/{USERNAME}.png",
            elytra: "LocalSkin/capes/{USERNAME}.png"
          },
          {
            name: "LocalSkinLower",
            type: "Legacy",
            checkPNG: "false",
            skin: "LocalSkin/skins/{USERNAMELOWER}.png",
            model: account.skinType === 'slim' ? 'slim' : 'auto',
            cape: "LocalSkin/capes/{USERNAMELOWER}.png",
            elytra: "LocalSkin/capes/{USERNAMELOWER}.png"
          },
          {
            name: "ElyBy",
            type: "ElyByAPI",
            root: "https://skinsystem.ely.by/textures/",
            skin: "https://skin.ely.by/skins/{USERNAME}.png",
            cape: "https://skin.ely.by/cloaks/{USERNAME}.png",
            elytra: "https://skin.ely.by/cloaks/{USERNAME}.png"
          },
          {
            name: "MinecraftCapes",
            type: "MinecraftCapesAPI"
          },
          {
            name: "OptiFine",
            type: "Legacy",
            checkPNG: "false",
            model: "auto",
            cape: "https://optifine.net/capes/{USERNAME}.png"
          },
          {
            name: "Mojang",
            type: "MojangAPI",
            apiRoot: "https://api.mojang.com/",
            sessionRoot: "https://sessionserver.mojang.com/"
          }
        ]
      };
      fs.writeFileSync(path.join(cslDir, 'CustomSkinLoader.json'), JSON.stringify(cslConfig, null, 2), 'utf8');

      // ==========================================
      // 5. Generate & Auto-Enable Vanilla Offline Skin & Cape Resource Pack
      // ==========================================
      this.ensureOfflineResourcePack(activeGameDir, account, skinSource, capeSource);

      return true;
    } catch (e) {
      console.error('Error configuring in-game skin/cape sync:', e);
      return false;
    }
  }

  // Generate lightweight offline skin/cape pack into resourcepacks folder
  ensureOfflineResourcePack(activeGameDir, account, skinSource, capeSource) {
    try {
      const rpDir = path.join(activeGameDir, 'resourcepacks');
      const packName = 'VIDUIT_Offline_Skin_Cape_Pack';
      const packDir = path.join(rpDir, packName);
      const entityDir = path.join(packDir, 'assets', 'minecraft', 'textures', 'entity');
      const playerDir = path.join(entityDir, 'player');
      const wideDir = path.join(playerDir, 'wide');
      const slimDir = path.join(playerDir, 'slim');
      const capeDir = path.join(entityDir, 'cape');

      [entityDir, playerDir, wideDir, slimDir, capeDir].forEach(d => {
        if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
      });

      const mcmeta = {
        pack: {
          pack_format: 34,
          description: 'VIDUIT Launcher - Offline Skin & Cape Injection'
        }
      };
      fs.writeFileSync(path.join(packDir, 'pack.mcmeta'), JSON.stringify(mcmeta, null, 2), 'utf8');

      if (skinSource && fs.existsSync(skinSource)) {
        // Legacy root entity textures
        fs.copyFileSync(skinSource, path.join(entityDir, 'steve.png'));
        fs.copyFileSync(skinSource, path.join(entityDir, 'alex.png'));

        // Flat player textures
        fs.copyFileSync(skinSource, path.join(playerDir, 'wide.png'));
        fs.copyFileSync(skinSource, path.join(playerDir, 'slim.png'));
        fs.copyFileSync(skinSource, path.join(playerDir, 'steve.png'));
        fs.copyFileSync(skinSource, path.join(playerDir, 'alex.png'));

        // Modern 1.20+ wide variants
        const wideNames = ['steve', 'ari', 'efe', 'kai', 'makena', 'noor', 'sunny', 'zuri'];
        for (const name of wideNames) {
          fs.copyFileSync(skinSource, path.join(wideDir, `${name}.png`));
        }

        // Modern 1.20+ slim variants
        const slimNames = ['alex', 'ari', 'efe', 'kai', 'makena', 'noor', 'sunny', 'zuri'];
        for (const name of slimNames) {
          fs.copyFileSync(skinSource, path.join(slimDir, `${name}.png`));
        }
      }

      const outCape = path.join(entityDir, 'cape.png');
      const outElytra = path.join(entityDir, 'elytra.png');

      if (capeSource && fs.existsSync(capeSource)) {
        fs.copyFileSync(capeSource, outCape);
        fs.copyFileSync(capeSource, outElytra);
        fs.copyFileSync(capeSource, path.join(capeDir, 'cape.png'));
      } else {
        try { if (fs.existsSync(outCape)) fs.unlinkSync(outCape); } catch (_) {}
        try { if (fs.existsSync(outElytra)) fs.unlinkSync(outElytra); } catch (_) {}
      }

      const optPath = path.join(activeGameDir, 'options.txt');
      let optContent = fs.existsSync(optPath) ? fs.readFileSync(optPath, 'utf8') : '';
      const packEntry = '"file/' + packName + '"';
      if (!optContent.includes(packName)) {
        if (optContent.includes('resourcePacks:[')) {
          optContent = optContent.replace('resourcePacks:[', 'resourcePacks:[' + packEntry + ',');
        } else {
          optContent += '\nresourcePacks:[' + packEntry + ',"vanilla"]\n';
        }
      }

      // Ensure all player model skin layers & cape are activated in options.txt
      const modelParts = [
        'modelPart_cape:true',
        'modelPart_jacket:true',
        'modelPart_left_sleeve:true',
        'modelPart_right_sleeve:true',
        'modelPart_left_pants_leg:true',
        'modelPart_right_pants_leg:true',
        'modelPart_hat:true'
      ];
      for (const part of modelParts) {
        const key = part.split(':')[0];
        if (optContent.includes(key + ':false')) {
          optContent = optContent.replace(key + ':false', key + ':true');
        } else if (!optContent.includes(key + ':')) {
          optContent += '\n' + part;
        }
      }
      fs.writeFileSync(optPath, optContent.trim() + '\n', 'utf8');
    } catch (err) {
      console.warn('Notice creating offline skin/cape pack:', err.message);
    }
  }
}

module.exports = {
  CAPE_PRESETS,
  UniversalSkinSync
};
