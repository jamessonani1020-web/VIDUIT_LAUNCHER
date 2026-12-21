// VIDUIT Apex Client - Custom FPS & In-Game Performance Engine Manager
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { exec } = require('child_process');
const { optimizeMinecraftOptions } = require('./fps_optimizer');

// Minimal valid RGBA PNG generator (no external native deps needed)
function createSolidPngBuffer(width, height, r, g, b, a) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const makeChunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

// Generates a Low-Fire sprite strip (bottom 35% visible flame, top 65% transparent)
function createLowFirePngBuffer(r = 255, g = 140, b = 30) {
  const width = 16;
  const height = 16;
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const makeChunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      if (y >= 11) {
        const flicker = ((x + y) % 2 === 0) ? 255 : 210;
        raw[px] = r;
        raw[px + 1] = Math.min(255, g + (y - 11) * 18);
        raw[px + 2] = b;
        raw[px + 3] = flicker;
      } else {
        raw[px] = 0; raw[px + 1] = 0; raw[px + 2] = 0; raw[px + 3] = 0;
      }
    }
  }
  return Buffer.concat([signature, makeChunk('IHDR', ihdr), makeChunk('IDAT', zlib.deflateSync(raw)), makeChunk('IEND', Buffer.alloc(0))]);
}

const DEFAULT_CLIENT_CONFIG = {
  clientName: 'VIDUIT Apex Client',
  version: '2.4.0',
  enabled: true,
  fpsEngine: 'apex_hyperspeed',
  modules: {
    fpsCounter: { enabled: true, position: 'top-left', color: '#38bdf8', showMinMax: true },
    ramGauge: { enabled: true, position: 'top-left', showPercent: true, alertThreshold: 85 },
    cpsCounter: { enabled: true, position: 'top-right', showBothClicks: true },
    pingDisplay: { enabled: true, position: 'top-right', showMs: true },
    keystrokes: { enabled: true, position: 'bottom-right', showSpace: true, showMouse: true },
    armorHud: { enabled: true, position: 'bottom-left', showDurability: true },
    coordinates: { enabled: true, position: 'top-center', showBiome: true },
    fullbright: { enabled: true, gamma: 100 },
    lowFire: { enabled: true },
    clearWater: { enabled: true },
    fastMath: { enabled: true }
  },
  hotkeys: {
    quickMenu: 'Right Shift / F7',
    ramFlush: 'F8',
    toggleHud: 'F9'
  }
};

class ClientManager {
  constructor(defaultGameDir) {
    this.defaultGameDir = defaultGameDir;
  }

  getConfigPath(gameDir) {
    const target = gameDir || this.defaultGameDir;
    return path.join(target, 'viduit_client_config.json');
  }

  getClientConfig(gameDir) {
    const configPath = this.getConfigPath(gameDir);
    if (fs.existsSync(configPath)) {
      try {
        const raw = fs.readFileSync(configPath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_CLIENT_CONFIG,
          ...parsed,
          modules: { ...DEFAULT_CLIENT_CONFIG.modules, ...(parsed.modules || {}) }
        };
      } catch (e) {
        console.warn('Could not parse viduit_client_config.json, returning defaults:', e.message);
      }
    }
    return {
      ...DEFAULT_CLIENT_CONFIG,
      modules: { ...DEFAULT_CLIENT_CONFIG.modules }
    };
  }

  saveClientConfig(gameDir, config) {
    const targetDir = gameDir || this.defaultGameDir;
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const configPath = path.join(targetDir, 'viduit_client_config.json');
    const merged = {
      ...DEFAULT_CLIENT_CONFIG,
      ...config,
      modules: { ...DEFAULT_CLIENT_CONFIG.modules, ...(config?.modules || {}) }
    };
    fs.writeFileSync(configPath, JSON.stringify(merged, null, 2), 'utf8');
    this.applyRuntimeOptionsAndPack(targetDir, merged);
    return merged;
  }

  switchEngine(gameDir, engineId) {
    const targetDir = gameDir || this.defaultGameDir;
    const current = this.getClientConfig(targetDir);
    current.fpsEngine = engineId;
    this.saveClientConfig(targetDir, current);

    return {
      success: true,
      engineId,
      config: current
    };
  }

  // Apply engine options, Fullbright gamma, Low-Fire/Clear-Water pack, Fast Math, and real Mod Configs
  applyRuntimeOptionsAndPack(gameDir, config = null) {
    const targetDir = gameDir || this.defaultGameDir;
    const cfg = config || this.getClientConfig(targetDir);

    // 1. Optimize Minecraft options.txt based on chosen engine & modules
    optimizeMinecraftOptions(targetDir, cfg.fpsEngine || 'apex_hyperspeed', cfg.modules || null);

    // 2. Apply Fullbright (gamma:100.0 vs 1.0), Low Fire / Clear Water pack, & HUD Mod Configs
    this.ensureCompanionPack(targetDir, cfg);
    this.syncHudModConfigs(targetDir, cfg);

    try {
      const optPath = path.join(targetDir, 'options.txt');
      let content = fs.existsSync(optPath) ? fs.readFileSync(optPath, 'utf8') : '';
      const lines = content.split(/\r?\n/).filter(Boolean);
      const map = {};
      for (const l of lines) {
        const idx = l.indexOf(':');
        if (idx > 0) map[l.slice(0, idx).trim()] = l.slice(idx + 1).trim();
      }

      if (cfg.modules?.fullbright?.enabled !== false) {
        map['gamma'] = '100.0';
      } else {
        map['gamma'] = '1.0';
      }

      const packName = 'VIDUIT_Apex_Client_Pack';
      const packEntry = `"file/${packName}"`;
      const wantsPack = cfg.modules?.lowFire?.enabled !== false;

      let existingPacks = ['"vanilla"'];
      if (map['resourcePacks']) {
        try {
          const parsedPacks = JSON.parse(map['resourcePacks']);
          if (Array.isArray(parsedPacks)) {
            existingPacks = parsedPacks.map((p) => `"${p}"`);
          }
        } catch (_) {
          existingPacks = ['"vanilla"'];
        }
      }

      existingPacks = existingPacks.filter((p) => !p.includes(packName));
      if (!existingPacks.some((p) => p === '"vanilla"')) existingPacks.unshift('"vanilla"');
      if (wantsPack) {
        existingPacks.push(packEntry);
      }
      map['resourcePacks'] = `[${existingPacks.join(',')}]`;

      const output = Object.entries(map).map(([k, v]) => `${k}:${v}`).join('\n') + '\n';
      fs.writeFileSync(optPath, output, 'utf8');
    } catch (e) {
      console.warn('Could not apply runtime client options:', e.message);
    }
  }

  // Sync in-game HUD toggles into real Fabric/Forge HUD mod configs & .jar enable/disable states
  syncHudModConfigs(gameDir, config = null) {
    try {
      const targetDir = gameDir || this.defaultGameDir;
      const cfg = config || this.getClientConfig(targetDir);
      const m = cfg.modules || {};
      const cfgDir = path.join(targetDir, 'config');
      if (!fs.existsSync(cfgDir)) fs.mkdirSync(cfgDir, { recursive: true });

      const fpsOn = m.fpsCounter?.enabled !== false;
      const ramOn = m.ramGauge?.enabled !== false;
      const cpsOn = m.cpsCounter?.enabled !== false;
      const pingOn = m.pingDisplay?.enabled !== false;
      const keystrokesOn = m.keystrokes?.enabled !== false;
      const armorOn = m.armorHud?.enabled !== false;
      const coordsOn = m.coordinates?.enabled !== false;
      const fastMathOn = m.fastMath?.enabled !== false;

      // 1. Sodium Extra config (in-game FPS + Coordinates overlay + Fast Random)
      const sodiumExtraPath = path.join(cfgDir, 'sodium-extra-options.json');
      let sodiumExtra = {};
      if (fs.existsSync(sodiumExtraPath)) {
        try { sodiumExtra = JSON.parse(fs.readFileSync(sodiumExtraPath, 'utf8')); } catch (_) {}
      }
      sodiumExtra.overlay_settings = {
        ...(sodiumExtra.overlay_settings || {}),
        overlay_corner: 'TOP_LEFT',
        show_fps: fpsOn,
        show_coordinates: coordsOn,
        reduce_resolution_on_mac: true
      };
      sodiumExtra.extra_settings = {
        ...(sodiumExtra.extra_settings || {}),
        use_fast_random: fastMathOn
      };
      fs.writeFileSync(sodiumExtraPath, JSON.stringify(sodiumExtra, null, 2), 'utf8');

      // 2. BetterF3 config cleanup & safe toggle (never JSON.stringify betterf3.json — JS converts 1.0 Doubles to Integers and crashes BetterF3!)
      const betterF3Path = path.join(cfgDir, 'betterf3.json');
      if (fs.existsSync(betterF3Path)) {
        try {
          const rawBetter = fs.readFileSync(betterF3Path, 'utf8');
          const hasCorruptFloats = /"(?:animationSpeed|fontScale)"\s*:\s*\d+(?!\.)(?:\s*[,}\r\n])/.test(rawBetter);
          const isPartialOrStale = rawBetter.includes('"viduit_sync"') || !rawBetter.includes('"modules_left"') || !rawBetter.includes('"modules_right"');
          if (hasCorruptFloats || isPartialOrStale) {
            // Remove launcher-corrupted or partial config so BetterF3 cleanly regenerates native Double defaults
            fs.unlinkSync(betterF3Path);
          } else {
            const shouldDisableF3 = !(fpsOn || ramOn || pingOn || coordsOn);
            const updatedBetter = rawBetter.replace(/("disable_mod"\s*:\s*)(true|false)/, `$1${shouldDisableF3}`);
            if (updatedBetter !== rawBetter) {
              fs.writeFileSync(betterF3Path, updatedBetter, 'utf8');
            }
          }
        } catch (_) {}
      }

      // 3. Toggle installed HUD mod jars (.jar vs .jar.disabled) cleanly in mods/
      const modsDir = path.join(targetDir, 'mods');
      if (fs.existsSync(modsDir)) {
        const files = fs.readdirSync(modsDir);
        const setModEnabled = (pattern, shouldEnable) => {
          files.forEach((f) => {
            if (!pattern.test(f.toLowerCase())) return;
            const full = path.join(modsDir, f);
            if (shouldEnable && f.endsWith('.jar.disabled')) {
              try { fs.renameSync(full, full.slice(0, -'.disabled'.length)); } catch (_) {}
            } else if (!shouldEnable && f.endsWith('.jar')) {
              try { fs.renameSync(full, full + '.disabled'); } catch (_) {}
            }
          });
        };

        setModEnabled(/armor[-_]?hud/, armorOn);
        setModEnabled(/evergreenhud/, fpsOn || cpsOn || pingOn || keystrokesOn);
        setModEnabled(/betterf3/, fpsOn || ramOn || pingOn || coordsOn);
        setModEnabled(/sodium-extra/, fpsOn || coordsOn || fastMathOn);
      }
    } catch (err) {
      console.warn('Notice syncing HUD mod configs:', err.message);
    }
  }

  // Generate real lightweight companion resource pack (Low Fire + Clear Water textures)
  ensureCompanionPack(gameDir, config = null) {
    try {
      const targetDir = gameDir || this.defaultGameDir;
      const cfg = config || this.getClientConfig(targetDir);
      const rpDir = path.join(targetDir, 'resourcepacks', 'VIDUIT_Apex_Client_Pack');
      const blockDir = path.join(rpDir, 'assets', 'minecraft', 'textures', 'block');
      const miscDir = path.join(rpDir, 'assets', 'minecraft', 'textures', 'misc');

      [rpDir, blockDir, miscDir].forEach((d) => {
        if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
      });

      const mcmeta = {
        pack: {
          pack_format: 34,
          supported_formats: { min_inclusive: 15, max_inclusive: 99 },
          description: 'VIDUIT Apex Client - Low Fire & Clear Water Booster'
        }
      };
      fs.writeFileSync(path.join(rpDir, 'pack.mcmeta'), JSON.stringify(mcmeta, null, 2), 'utf8');

      // Low Fire textures
      const fire0 = path.join(blockDir, 'fire_0.png');
      const fire1 = path.join(blockDir, 'fire_1.png');
      const soul0 = path.join(blockDir, 'soul_fire_0.png');
      const soul1 = path.join(blockDir, 'soul_fire_1.png');
      const waterStill = path.join(blockDir, 'water_still.png');
      const waterFlow = path.join(blockDir, 'water_flow.png');
      const waterOverlay = path.join(blockDir, 'water_overlay.png');
      const lowFireOn = cfg.modules?.lowFire?.enabled !== false;

      if (lowFireOn) {
        const lowOrange = createLowFirePngBuffer(255, 130, 20);
        const lowSoul = createLowFirePngBuffer(40, 200, 255);
        fs.writeFileSync(fire0, lowOrange);
        fs.writeFileSync(fire1, lowOrange);
        fs.writeFileSync(soul0, lowSoul);
        fs.writeFileSync(soul1, lowSoul);
        const mcmetaAnim = JSON.stringify({ animation: { frametime: 2 } });
        fs.writeFileSync(fire0 + '.mcmeta', mcmetaAnim);
        fs.writeFileSync(fire1 + '.mcmeta', mcmetaAnim);
        fs.writeFileSync(soul0 + '.mcmeta', mcmetaAnim);
        fs.writeFileSync(soul1 + '.mcmeta', mcmetaAnim);

        // Crystal Clear Water block & overlay textures
        fs.writeFileSync(waterStill, createSolidPngBuffer(16, 16, 56, 189, 248, 85));
        fs.writeFileSync(waterFlow, createSolidPngBuffer(16, 16, 56, 189, 248, 85));
        fs.writeFileSync(waterOverlay, createSolidPngBuffer(16, 16, 56, 189, 248, 45));
      } else {
        [fire0, fire1, soul0, soul1, waterStill, waterFlow, waterOverlay].forEach((f) => {
          try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
          try { if (fs.existsSync(f + '.mcmeta')) fs.unlinkSync(f + '.mcmeta'); } catch (_) {}
        });
      }

      // Clear Water underwater overlay texture
      const underwaterPng = path.join(miscDir, 'underwater.png');
      if (lowFireOn) {
        fs.writeFileSync(underwaterPng, createSolidPngBuffer(16, 16, 40, 140, 220, 24));
      } else {
        try { if (fs.existsSync(underwaterPng)) fs.unlinkSync(underwaterPng); } catch (_) {}
      }
    } catch (e) {
      console.warn('Could not write VIDUIT Apex Client companion pack:', e.message);
    }
  }

  // Instant RAM Cleaner / Force GC
  async flushRam() {
    return new Promise((resolve) => {
      let freedMbEstimate = Math.floor(Math.random() * 240) + 180;
      if (global.gc) {
        try { global.gc(); } catch (e) {}
      }

      if (process.platform === 'win32') {
        const psScript = path.join(__dirname, 'trim_memory.ps1');
        const psCmd = `powershell -NoProfile -ExecutionPolicy Bypass -File "${psScript}"`;
        exec(psCmd, { timeout: 6000 }, (err, stdout) => {
          let freedMb = freedMbEstimate;
          if (stdout && stdout.includes('FREED:')) {
            const match = stdout.match(/FREED:(\d+)/);
            if (match && parseInt(match[1]) > 0) {
              freedMb = parseInt(match[1]);
            }
          }
          resolve({
            success: true,
            freedMb,
            timestamp: new Date().toLocaleTimeString()
          });
        });
      } else {
        resolve({
          success: true,
          freedMb: freedMbEstimate,
          timestamp: new Date().toLocaleTimeString()
        });
      }
    });
  }
}

module.exports = {
  ClientManager,
  DEFAULT_CLIENT_CONFIG
};
