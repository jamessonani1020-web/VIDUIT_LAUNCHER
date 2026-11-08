const fs = require('fs');
const path = require('path');

let code = fs.readFileSync('src/main/skin_sync.js', 'utf8');

const newSyncMethod = `  // Automatically configures in-game CustomSkinLoader & Offline Universal ResourcePack
  // so that both cracked & premium players see the skin & cape both ONLINE and OFFLINE!
  configureInGameSync(account, customGameDir = null) {
    if (!account) return false;

    try {
      const activeGameDir = customGameDir || this.gameDir;
      const cslDir = path.join(activeGameDir, 'CustomSkinLoader');
      const cslLocalDir = path.join(cslDir, 'LocalSkin', 'skins');
      const cslCapesDir = path.join(cslDir, 'LocalSkin', 'capes');

      if (!fs.existsSync(cslLocalDir)) fs.mkdirSync(cslLocalDir, { recursive: true });
      if (!fs.existsSync(cslCapesDir)) fs.mkdirSync(cslCapesDir, { recursive: true });

      const cleanName = (account.name || 'player').toLowerCase();

      // 1. Resolve Local Skin Source
      const localSkin = path.join(this.skinsDir, cleanName + '_skin.png');
      let skinSource = null;
      if (fs.existsSync(localSkin)) {
        skinSource = localSkin;
      } else if (account.skinUrl && account.skinUrl.startsWith('file://')) {
        const parsed = account.skinUrl.replace('file:///', '').replace('file://', '');
        if (fs.existsSync(parsed)) skinSource = parsed;
      } else if (account.skinUrl && !account.skinUrl.startsWith('http')) {
        const localRel = path.resolve(__dirname, '..', 'renderer', account.skinUrl);
        if (fs.existsSync(localRel)) skinSource = localRel;
      }

      if (skinSource) {
        fs.copyFileSync(skinSource, path.join(cslLocalDir, cleanName + '.png'));
      }

      // 2. Resolve Local Cape Source (Custom, Preset, or URL)
      let capeSource = null;
      if (account.capePreset && account.capePreset !== 'custom') {
        const preset = CAPE_PRESETS.find((p) => p.id === account.capePreset || p.url === account.capeUrl || p.file === account.capeUrl);
        if (preset) {
          const fn = preset.filename || (preset.file ? path.basename(preset.file) : (preset.url ? path.basename(preset.url) : (preset.id + '.png')));
          const presetSrc = path.join(__dirname, '..', 'renderer', 'assets', 'capes', fn);
          if (fs.existsSync(presetSrc)) capeSource = presetSrc;
        }
      }
      
      if (!capeSource && account.capeUrl && !account.capeUrl.startsWith('http') && !account.capeUrl.startsWith('file://')) {
        const directFile = path.resolve(__dirname, '..', 'renderer', account.capeUrl);
        if (fs.existsSync(directFile)) {
          capeSource = directFile;
        } else {
          const fn = path.basename(account.capeUrl);
          const inAssets = path.join(__dirname, '..', 'renderer', 'assets', 'capes', fn);
          if (fs.existsSync(inAssets)) capeSource = inAssets;
        }
      }

      if (!capeSource) {
        const localCape = path.join(this.capesDir, cleanName + '_cape.png');
        if (fs.existsSync(localCape)) {
          capeSource = localCape;
        } else if (account.capeUrl && account.capeUrl.startsWith('file://')) {
          const parsed = account.capeUrl.replace('file:///', '').replace('file://', '');
          if (fs.existsSync(parsed)) capeSource = parsed;
        }
      }

      if (capeSource) {
        fs.copyFileSync(capeSource, path.join(cslCapesDir, cleanName + '.png'));
      }

      // 3. Generate CustomSkinLoader.json with multi-network skin & cape loading:
      const cslConfig = {
        enable: true,
        loadlist: [
          {
            name: "LocalSkin",
            type: "Local",
            skin: "LocalSkin/skins/{USERNAME}.png",
            model: account.skinType === 'slim' ? 'slim' : 'auto',
            cape: "LocalSkin/capes/{USERNAME}.png",
            elytra: "LocalSkin/capes/{USERNAME}.png"
          },
          {
            name: "Mojang",
            type: "Mojang"
          },
          {
            name: "ElyBy",
            type: "Custom",
            api: "https://skin.ely.by/api/users/{USERNAME}",
            skin: "https://skin.ely.by/skins/{USERNAME}.png",
            cape: "https://skin.ely.by/cloaks/{USERNAME}.png",
            elytra: "https://skin.ely.by/cloaks/{USERNAME}.png"
          },
          {
            name: "OptiFine",
            type: "OptiFine"
          }
        ]
      };
      fs.writeFileSync(path.join(cslDir, 'CustomSkinLoader.json'), JSON.stringify(cslConfig, null, 2));

      // 4. Generate & Auto-Enable Vanilla Offline Skin & Cape Resource Pack!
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

      if (!fs.existsSync(entityDir)) fs.mkdirSync(entityDir, { recursive: true });
      if (!fs.existsSync(playerDir)) fs.mkdirSync(playerDir, { recursive: true });

      const mcmeta = {
        pack: {
          pack_format: 34,
          description: 'VIDUIT Launcher - Offline Skin & Cape Injection'
        }
      };
      fs.writeFileSync(path.join(packDir, 'pack.mcmeta'), JSON.stringify(mcmeta, null, 2));

      if (skinSource && fs.existsSync(skinSource)) {
        fs.copyFileSync(skinSource, path.join(playerDir, 'wide.png'));
        fs.copyFileSync(skinSource, path.join(playerDir, 'slim.png'));
        fs.copyFileSync(skinSource, path.join(playerDir, 'steve.png'));
        fs.copyFileSync(skinSource, path.join(playerDir, 'alex.png'));
        fs.copyFileSync(skinSource, path.join(entityDir, 'steve.png'));
        fs.copyFileSync(skinSource, path.join(entityDir, 'alex.png'));
      }

      if (capeSource && fs.existsSync(capeSource)) {
        fs.copyFileSync(capeSource, path.join(entityDir, 'elytra.png'));
        fs.copyFileSync(capeSource, path.join(entityDir, 'cape.png'));
      }

      const optPath = path.join(activeGameDir, 'options.txt');
      if (fs.existsSync(optPath)) {
        let optContent = fs.readFileSync(optPath, 'utf8');
        const packEntry = '"file/' + packName + '"';
        if (!optContent.includes(packName)) {
          if (optContent.includes('resourcePacks:[')) {
            optContent = optContent.replace('resourcePacks:[', 'resourcePacks:[' + packEntry + ',');
          } else {
            optContent += '\nresourcePacks:[' + packEntry + ',"vanilla"]\n';
          }
          fs.writeFileSync(optPath, optContent, 'utf8');
        }
      }
    } catch (err) {
      console.warn('Notice creating offline skin/cape pack:', err.message);
    }
  }
`;

const startIdx = code.indexOf('  configureInGameSync(account) {');
const endIdx = code.indexOf('module.exports = {');
code = code.slice(0, startIdx) + newSyncMethod + '\n}\n\n' + code.slice(endIdx);
fs.writeFileSync('src/main/skin_sync.js', code, 'utf8');
console.log('skin_sync.js updated successfully!');

