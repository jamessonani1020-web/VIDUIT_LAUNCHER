// Minecraft Launcher Core Engine with ApexFPS Integration, Exact Java Provisioning & Separate Instance Support
const { Client } = require('minecraft-launcher-core');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { resolveSafeMemoryAndProfile, buildJVMArguments, optimizeMinecraftOptions } = require('./fps_optimizer');
const {
  pickBestJavaForMC,
  getRecommendedJavaVersion,
  ensureJavaRuntime,
  getJavaVersionFromBinary,
  isJavaCompatibleWithRequired
} = require('./java_detector');
const { ClientManager } = require('./client_manager');

class MinecraftLauncherEngine {
  constructor(gameDir, emitEvent) {
    this.gameDir = gameDir;
    this.emitEvent = emitEvent;
    this.activeClient = null;
    this.isLaunching = false;
    this.lastLogs = [];
  }

  setGameDir(dir) {
    this.gameDir = dir;
  }

  getLastLogs() {
    return this.lastLogs || [];
  }

  async launch(options) {
    if (this.isLaunching) {
      throw new Error('A game instance is already launching or running.');
    }

    const {
      version,
      auth,
      memory = { min: 2048, max: 4096 },
      fpsProfile = 'zgc_generational',
      customFlags = '',
      javaPath = null,
      resolution = { width: 1280, height: 720, fullscreen: false },
      server = null,
      _versionManager = null,
      _modManager = null
    } = options;

    if (!version) {
      throw new Error('No Minecraft version specified.');
    }
    if (!auth) {
      throw new Error('No account selected for launch.');
    }

    this.isLaunching = true;
    const client = new Client();
    this.activeClient = client;

    const sessionLogs = [];
    this.lastLogs = sessionLogs;
    let lastMCLCError = null;

    const logEntry = (text, type = 'info') => {
      const timestamp = new Date().toISOString().split('T')[1].slice(0, 8);
      const formatted = `[${timestamp}] [${type.toUpperCase()}] ${text}`;
      sessionLogs.push(formatted);
      if (sessionLogs.length > 2500) sessionLogs.shift();
      this.emitEvent('launch-log', { text: formatted, raw: text, type });
    };

    try {
      // Shared root directory where versions, libraries, and assets are stored
      const sharedRoot = this.gameDir;
      // Instance game directory where saves, mods, resourcepacks, and options live
      const instanceGameDir = options.gameDir || this.gameDir;
      if (!fs.existsSync(sharedRoot)) fs.mkdirSync(sharedRoot, { recursive: true });
      if (!fs.existsSync(instanceGameDir)) fs.mkdirSync(instanceGameDir, { recursive: true });

      // Resolve target version
      let targetVersion = version;
      if (targetVersion === 'latest-release') targetVersion = options._latestRelease || '1.21.11';
      if (targetVersion === 'latest-snapshot') targetVersion = options._latestSnapshot || '26.4-snapshot-5';

      let versionConfig = {
        number: targetVersion,
        type: targetVersion.includes('w') || targetVersion.includes('snapshot') || targetVersion.includes('pre') ? 'snapshot' : 'release'
      };
      let forgeInstallerPath = null;

      // Check if target is a custom version or loader
      const customJsonInInstance = path.join(instanceGameDir, 'versions', targetVersion, `${targetVersion}.json`);
      const customJsonInShared = path.join(sharedRoot, 'versions', targetVersion, `${targetVersion}.json`);

      // If user has the version JSON only in a separate instance folder, sync it to sharedRoot (MCLC reads custom JSONs from root/versions)
      if (!fs.existsSync(customJsonInShared) && fs.existsSync(customJsonInInstance)) {
        try {
          const destVerDir = path.join(sharedRoot, 'versions', targetVersion);
          if (!fs.existsSync(destVerDir)) fs.mkdirSync(destVerDir, { recursive: true });
          fs.copyFileSync(customJsonInInstance, customJsonInShared);
          const instanceJar = path.join(instanceGameDir, 'versions', targetVersion, `${targetVersion}.jar`);
          const sharedJar = path.join(destVerDir, `${targetVersion}.jar`);
          if (fs.existsSync(instanceJar) && !fs.existsSync(sharedJar)) {
            fs.copyFileSync(instanceJar, sharedJar);
          }
          logEntry(`Synced custom version JSON from separate instance to shared versions folder.`, 'init');
        } catch (syncErr) {
          logEntry(`Notice syncing separate instance version json: ${syncErr.message}`, 'warn');
        }
      }

      let resolvedJsonPath = fs.existsSync(customJsonInShared)
        ? customJsonInShared
        : (fs.existsSync(customJsonInInstance) ? customJsonInInstance : null);

      // Auto-install Fabric loader profile JSON if missing
      if (!resolvedJsonPath && targetVersion.startsWith('fabric-loader-')) {
        const parts = targetVersion.split('-');
        const loaderVer = parts[2] || '0.20.1';
        const gameVer = parts.slice(3).join('-') || '1.21.11';

        logEntry(`Fabric profile JSON missing. Automatically installing Fabric loader ${loaderVer} for Minecraft ${gameVer}...`, 'init');
        this.emitEvent('launch-status', {
          phase: 'init',
          message: `Installing Fabric Loader ${loaderVer} for MC ${gameVer}...`
        });

        try {
          let resolvedLVer = loaderVer;
          if (!resolvedLVer || resolvedLVer === 'latest') {
            const loadersResp = await axios.get(`https://meta.fabricmc.net/v2/versions/loader/${gameVer}`, { timeout: 8000 });
            resolvedLVer = loadersResp.data?.[0]?.loader?.version || '0.20.1';
          }
          const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${gameVer}/${resolvedLVer}/profile/json`;
          const resp = await axios.get(profileUrl, { timeout: 10000 });
          if (resp.data) {
            const profileId = resp.data.id || `fabric-loader-${resolvedLVer}-${gameVer}`;
            targetVersion = profileId;
            const vDirShared = path.join(sharedRoot, 'versions', profileId);
            if (!fs.existsSync(vDirShared)) fs.mkdirSync(vDirShared, { recursive: true });
            const saveFile = path.join(vDirShared, `${profileId}.json`);
            fs.writeFileSync(saveFile, JSON.stringify(resp.data, null, 2));
            resolvedJsonPath = saveFile;
            logEntry(`Successfully installed Fabric profile to ${saveFile}`, 'init');
          }
        } catch (fErr) {
          logEntry(`Failed to fetch Fabric profile from meta.fabricmc.net: ${fErr.message}`, 'error');
        }
      }

      // Auto-install Quilt loader profile JSON if missing
      if (!resolvedJsonPath && targetVersion.startsWith('quilt-loader-')) {
        const parts = targetVersion.split('-');
        const loaderVer = parts[2] || '0.27.1';
        const gameVer = parts.slice(3).join('-') || '1.21.4';

        logEntry(`Quilt profile JSON missing. Automatically installing Quilt loader ${loaderVer} for Minecraft ${gameVer}...`, 'init');
        this.emitEvent('launch-status', {
          phase: 'init',
          message: `Installing Quilt Loader ${loaderVer} for MC ${gameVer}...`
        });

        try {
          let resolvedLVer = loaderVer;
          if (!resolvedLVer || resolvedLVer === 'latest') {
            const loadersResp = await axios.get(`https://meta.quiltmc.org/v3/versions/loader/${gameVer}`, { timeout: 8000 });
            resolvedLVer = loadersResp.data?.[0]?.loader?.version || '0.27.1';
          }
          const profileUrl = `https://meta.quiltmc.org/v3/versions/loader/${gameVer}/${resolvedLVer}/profile/json`;
          const resp = await axios.get(profileUrl, { timeout: 10000 });
          if (resp.data) {
            const profileId = resp.data.id || `quilt-loader-${resolvedLVer}-${gameVer}`;
            targetVersion = profileId;
            const vDirShared = path.join(sharedRoot, 'versions', profileId);
            if (!fs.existsSync(vDirShared)) fs.mkdirSync(vDirShared, { recursive: true });
            const saveFile = path.join(vDirShared, `${profileId}.json`);
            fs.writeFileSync(saveFile, JSON.stringify(resp.data, null, 2));
            resolvedJsonPath = saveFile;
            logEntry(`Successfully installed Quilt profile to ${saveFile}`, 'init');
          }
        } catch (qErr) {
          logEntry(`Failed to fetch Quilt profile from meta.quiltmc.org: ${qErr.message}`, 'error');
        }
      }

      // Auto-handle NeoForge profiles (e.g. neoforge-21.1.250 or neoforge-loader-latest-1.21.1)
      if (!resolvedJsonPath && (targetVersion.startsWith('neoforge-loader-') || targetVersion.startsWith('neoforge-'))) {
        let gameVer = '1.21.1';
        let nfVer = null;
        if (targetVersion.startsWith('neoforge-loader-')) {
          const parts = targetVersion.split('-');
          nfVer = parts[2] || null;
          gameVer = parts.slice(3).join('-') || '1.21.1';
        } else {
          nfVer = targetVersion.slice('neoforge-'.length);
          const segs = nfVer.split('.');
          if (segs.length >= 2) {
            gameVer = segs[1] === '0' ? `1.${segs[0]}` : `1.${segs[0]}.${segs[1]}`;
          }
        }
        if (_versionManager && typeof _versionManager.installNeoForgeProfile === 'function') {
          this.emitEvent('launch-status', { phase: 'init', message: `Preparing NeoForge for Minecraft ${gameVer}...` });
          const nfRes = await _versionManager.installNeoForgeProfile(gameVer, nfVer);
          if (nfRes?.versionId) {
            targetVersion = nfRes.versionId;
            const nfJson = path.join(sharedRoot, 'versions', targetVersion, `${targetVersion}.json`);
            if (fs.existsSync(nfJson)) resolvedJsonPath = nfJson;
            logEntry(`Prepared NeoForge profile: ${targetVersion}`, 'init');
          }
        }
      }

      // Auto-handle Forge loader profiles (e.g. forge-loader-latest-1.20.1 or forge-1.20.1-47.4.29)
      if (!resolvedJsonPath && (targetVersion.startsWith('forge-loader-') || targetVersion.startsWith('forge-'))) {
        let gameVer = '1.20.1';
        let fVer = null;
        if (targetVersion.startsWith('forge-loader-')) {
          const parts = targetVersion.split('-');
          fVer = parts[2];
          gameVer = parts.slice(3).join('-');
        } else {
          const parts = targetVersion.split('-');
          gameVer = parts[1] || '1.20.1';
          fVer = parts[2] || null;
        }
        if (_versionManager) {
          this.emitEvent('launch-status', {
            phase: 'init',
            message: `Preparing Forge for Minecraft ${gameVer}...`
          });
          const fRes = await _versionManager.installForgeProfile(gameVer, fVer);
          forgeInstallerPath = fRes.installerPath;
          versionConfig = { number: gameVer, type: 'release' };
          logEntry(`Prepared Forge installer: ${forgeInstallerPath}`, 'init');
        }
      }

      let exactJsonJava = null;
      let baseMcVersionForJava = versionConfig.number;

      if (resolvedJsonPath) {
        try {
          const verData = JSON.parse(fs.readFileSync(resolvedJsonPath, 'utf8'));
          const baseVer = verData.inheritsFrom || targetVersion;
          baseMcVersionForJava = baseVer;
          if (verData.javaVersion && verData.javaVersion.majorVersion) {
            exactJsonJava = parseInt(verData.javaVersion.majorVersion, 10);
          }
          versionConfig = {
            number: baseVer,
            type: verData.type || 'release',
            custom: verData.inheritsFrom ? targetVersion : undefined
          };
          logEntry(`Using version manifest: ${resolvedJsonPath} (base: ${versionConfig.number})`, 'init');
        } catch (e) {
          logEntry(`Warning: Could not parse version json at ${resolvedJsonPath}: ${e.message}`, 'warn');
        }
      } else if (targetVersion.startsWith('fabric-loader-') || targetVersion.startsWith('quilt-loader-')) {
        const parts = targetVersion.split('-');
        const gameVer = parts.slice(3).join('-') || parts[parts.length - 1];
        baseMcVersionForJava = gameVer;
        versionConfig = {
          number: gameVer,
          type: 'release',
          custom: targetVersion
        };
      }

      // Query Mojang version JSON for authoritative Java version requirement (e.g. 25 for 26.3, 21 for 1.21.11, 17 for 1.20.1, 8 for 1.12.2)
      if (!exactJsonJava && _versionManager && typeof _versionManager.resolveMojangJavaVersion === 'function') {
        try {
          exactJsonJava = await _versionManager.resolveMojangJavaVersion(baseMcVersionForJava);
        } catch (_) {}
      }

      const requiredMajor = exactJsonJava || getRecommendedJavaVersion(baseMcVersionForJava || targetVersion);
      let resolvedJava = javaPath;
      let javaMajor = null;

      if (resolvedJava && fs.existsSync(resolvedJava)) {
        const detected = getJavaVersionFromBinary(resolvedJava);
        if (detected && detected.major) {
          javaMajor = detected.major;
        }
      }

      // Check whether the user's configured Java actually satisfies requiredMajor (strictly enforced for 8, 17+, 21+, 25+)
      const isJavaIncompatible = !resolvedJava ||
                                !fs.existsSync(resolvedJava) ||
                                !isJavaCompatibleWithRequired(javaMajor, requiredMajor);

      if (isJavaIncompatible) {
        const bestJava = pickBestJavaForMC(baseMcVersionForJava, null, requiredMajor);
        if (bestJava && bestJava.java && isJavaCompatibleWithRequired(bestJava.java.major, requiredMajor)) {
          resolvedJava = bestJava.java.path;
          javaMajor = bestJava.java.major;
        } else {
          resolvedJava = null;
          javaMajor = null;
        }
      }

      // Auto-provision exact OpenJDK JRE (8, 17, 21, or 25) whenever missing on the player's PC
      if (!resolvedJava || !isJavaCompatibleWithRequired(javaMajor, requiredMajor)) {
        this.emitEvent('launch-status', {
          phase: 'init',
          message: `Auto-installing Java ${requiredMajor} Runtime for Minecraft ${baseMcVersionForJava}...`
        });
        logEntry(`Compatible Java ${requiredMajor} not found locally. Downloading Adoptium OpenJDK ${requiredMajor}...`, 'init');

        try {
          const autoJava = await ensureJavaRuntime(requiredMajor, (prog) => {
            this.emitEvent('launch-download', {
              type: 'java',
              name: `Adoptium OpenJDK ${requiredMajor}`,
              current: prog.current,
              total: prog.total,
              percent: prog.percent
            });
          });

          if (autoJava && autoJava.path) {
            resolvedJava = autoJava.path;
            javaMajor = autoJava.major;
            logEntry(`Adoptium OpenJDK ${javaMajor} ready at ${resolvedJava}`, 'init');
          }
        } catch (autoErr) {
          logEntry(`Java ${requiredMajor} auto-download error: ${autoErr.message}`, 'error');
        }
      }

      if (!resolvedJava || !fs.existsSync(resolvedJava)) {
        throw new Error(
          `Java ${requiredMajor} Runtime is required for Minecraft ${baseMcVersionForJava} and could not be auto-installed. Check your internet connection or click "Auto-Install OpenJDK" in Settings.`
        );
      }

      javaMajor = javaMajor || requiredMajor;

      // On Windows, prefer javaw.exe for GUI launch
      if (resolvedJava.toLowerCase().endsWith('java.exe')) {
        const windowedJava = resolvedJava.slice(0, -8) + 'javaw.exe';
        if (fs.existsSync(windowedJava)) {
          resolvedJava = windowedJava;
        }
      }

      // Read ClientManager configuration for Fast Math JVM flags & HUD toggles
      const cm = new ClientManager(this.gameDir);
      let preClientCfg = null;
      try {
        preClientCfg = cm.getClientConfig(instanceGameDir);
      } catch (_) {}

      // Protect 3-4GB RAM systems from pagefile OOM/overheat & generate tuned JVM arguments
      const safeMem = resolveSafeMemoryAndProfile({
        fpsProfile,
        minRam: memory.min,
        maxRam: memory.max
      });
      if (safeMem.steppedDownFromZgc) {
        logEntry(`Detected ${safeMem.totalGB}GB system RAM — switched GC to low-overhead G1GC to prevent swapping & overheating.`, 'init');
      }

      const jvmArgs = buildJVMArguments({
        profileId: safeMem.effectiveGcProfile,
        minRam: safeMem.minRam,
        maxRam: safeMem.maxRam,
        customFlags: customFlags,
        javaVersion: javaMajor,
        useDedicatedGpu: options.useDedicatedGpu !== false,
        dnsOverride: Boolean(options.dnsOverride),
        allowXmx: options.allowXmx !== false,
        fastMath: preClientCfg?.modules?.fastMath?.enabled !== false,
        totalGB: safeMem.totalGB,
        cpuCount: safeMem.cpuCount
      });

      this.emitEvent('launch-status', {
        phase: 'init',
        message: `Preparing Minecraft ${targetVersion} with ApexFPS Engine (${safeMem.effectiveGcProfile})...`,
        version: targetVersion,
        javaPath: resolvedJava
      });
      logEntry(`Starting launch sequence for Minecraft: ${targetVersion}`, 'init');
      logEntry(`Instance Directory: ${instanceGameDir}`, 'init');
      logEntry(`Resolved Java Runtime: ${resolvedJava} (Java ${javaMajor} • Required: Java ${requiredMajor})`, 'init');
      logEntry(`Safe Allocated RAM: ${safeMem.minRam}MB Min / ${safeMem.maxRam}MB Max (Host: ${safeMem.totalGB}GB) | Engine: ${safeMem.effectiveGcProfile}`, 'init');

      // Hook MCLC events with safe progress clamping
      let lastProgressPct = -1;
      client.on('progress', (e) => {
        const total = Number(e.total);
        const current = Number(e.current);
        const rawPct = (total > 0 && current >= 0) ? Math.round((current / total) * 100) : 0;
        const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
        this.emitEvent('launch-progress', {
          type: e.type,
          task: e.task,
          total: e.total,
          current: e.current,
          percent: pct
        });
        if (e.task && (pct !== lastProgressPct || pct === 100 || pct === 0)) {
          lastProgressPct = pct;
          logEntry(`Progress (${pct}%): ${e.task}`, 'progress');
        }
      });

      let lastDownloadPct = -1;
      client.on('download-status', (e) => {
        const total = Number(e.total);
        const current = Number(e.current);
        const rawPct = (total > 0 && current >= 0) ? Math.round((current / total) * 100) : 0;
        const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
        this.emitEvent('launch-download', {
          type: e.type,
          name: e.name,
          current: e.current,
          total: e.total,
          percent: pct
        });
        if (e.name && (pct !== lastDownloadPct || pct === 100 || pct === 0)) {
          lastDownloadPct = pct;
          logEntry(`Downloading (${pct}%): ${e.name}`, 'download');
        }
      });

      client.on('data', (data) => {
        const line = data.toString().trim();
        if (!line) return;
        logEntry(line, 'game');
      });

      client.on('debug', (data) => {
        const line = data.toString().trim();
        if (!line) return;
        logEntry(line, 'debug');
        if (line.includes('Failed to start') || line.includes('Error:') || line.includes('ENOENT') || line.includes('Couldn\'t start')) {
          lastMCLCError = line;
        }
      });

      client.on('close', (code) => {
        this.isLaunching = false;
        this.activeClient = null;
        logEntry(`Game process exited with exit code ${code}`, code === 0 ? 'info' : 'error');

        let diagnosis = null;
        if (code !== 0) {
          diagnosis = this.diagnoseCrash(sessionLogs.join('\n'));
        }

        this.emitEvent('launch-closed', {
          code,
          diagnosis,
          logs: sessionLogs.join('\n')
        });
      });

      const launchConfig = {
        authorization: auth,
        root: sharedRoot,
        version: versionConfig,
        memory: {
          min: `${safeMem.minRam}M`,
          max: `${safeMem.maxRam}M`
        },
        customArgs: jvmArgs,
        javaPath: resolvedJava,
        overrides: {
          detached: true,
          gameDirectory: instanceGameDir
        },
        window: {
          width: resolution.width || 1280,
          height: resolution.height || 720,
          fullscreen: Boolean(resolution.fullscreen)
        }
      };

      if (forgeInstallerPath) {
        launchConfig.forge = forgeInstallerPath;
      }

      if (server) {
        launchConfig.quickPlay = {
          type: 'multiplayer',
          identifier: server
        };
      }

      logEntry(`Executing Minecraft process launcher with root: ${sharedRoot} and gameDir: ${instanceGameDir}...`, 'init');

      // Apply real FPS Engine + Client Modules (Fullbright, Low Fire/Clear Water, Fast Math, HUD configs)
      try {
        const cfg = preClientCfg || cm.getClientConfig(instanceGameDir);
        cfg.fpsEngine = fpsProfile;
        cm.saveClientConfig(instanceGameDir, cfg);
        logEntry(`Applied ApexFPS Engine (${fpsProfile}) & all Client Modules into options.txt + mod configs`, 'init');
      } catch (optErr) {
        try {
          optimizeMinecraftOptions(instanceGameDir, fpsProfile);
        } catch (_) {}
        logEntry('Notice applying options.txt: ' + optErr.message, 'warn');
      }

      // Ensure CustomSkinLoader + HUD Mods for Fabric/Quilt when Client HUD toggles are active
      try {
        const modsDir = path.join(instanceGameDir, 'mods');
        const isFabricOrQuilt = (versionConfig.custom && (versionConfig.custom.includes('fabric') || versionConfig.custom.includes('quilt'))) ||
          targetVersion.includes('fabric') || targetVersion.includes('quilt');
        const isForgeOrNeo = Boolean(forgeInstallerPath) ||
          (versionConfig.custom && (versionConfig.custom.includes('forge') || versionConfig.custom.includes('neoforge'))) ||
          targetVersion.includes('forge') || targetVersion.includes('neoforge');
        const isModded = isFabricOrQuilt || isForgeOrNeo || fs.existsSync(modsDir);

        const activeModMgr = _modManager || this.modManager;
        const detectedLoader = targetVersion.includes('quilt')
          ? 'quilt'
          : targetVersion.includes('neoforge')
          ? 'neoforge'
          : targetVersion.includes('forge') || forgeInstallerPath
          ? 'forge'
          : 'fabric';

        // Extract active loader version (e.g. fabric-loader-0.20.1-1.21.11 -> 0.20.1)
        let activeLoaderVer = null;
        const lvMatch = String(versionConfig.custom || targetVersion).match(/(?:fabric-loader-|quilt-loader-)([0-9.]+)-/);
        if (lvMatch) activeLoaderVer = lvMatch[1];

        // Sanitize existing mods FIRST (waits cleanly to remove duplicates, fix MC mismatches & install missing deps)
        if (isModded && activeModMgr && typeof activeModMgr.sanitizeModsBeforeLaunch === 'function') {
          try {
            await activeModMgr.sanitizeModsBeforeLaunch(instanceGameDir, baseMcVersionForJava, detectedLoader, (m) => logEntry(m, 'info'), activeLoaderVer);
          } catch (sanErr) {
            logEntry('Mod pre-launch sanitizer notice: ' + sanErr.message, 'warn');
          }
        }

        if (isFabricOrQuilt && preClientCfg?.modules && activeModMgr) {
          const m = preClientCfg.modules;
          const existingMods = fs.existsSync(modsDir) ? fs.readdirSync(modsDir).join(' ').toLowerCase() : '';
          const neededHudSlugs = [];
          const anyBasicHud = m.fpsCounter?.enabled !== false || m.cpsCounter?.enabled !== false || m.pingDisplay?.enabled !== false || m.keystrokes?.enabled !== false;
          if (anyBasicHud && !existingMods.includes('evergreenhud')) neededHudSlugs.push('evergreenhud');
          if (m.armorHud?.enabled !== false && !existingMods.includes('armor')) neededHudSlugs.push('armor-hud');
          if ((m.fpsCounter?.enabled !== false || m.coordinates?.enabled !== false) && !existingMods.includes('sodium-extra') && existingMods.includes('sodium')) {
            neededHudSlugs.push('sodium-extra');
          }
          if ((m.ramGauge?.enabled !== false || m.coordinates?.enabled !== false || m.pingDisplay?.enabled !== false) && !existingMods.includes('betterf3')) {
            neededHudSlugs.push('betterf3');
          }
          if (neededHudSlugs.length > 0) {
            if (!existingMods.includes('fabric-api')) neededHudSlugs.unshift('fabric-api');
            for (const slug of neededHudSlugs) {
              try {
                await activeModMgr.installMod(slug, baseMcVersionForJava, detectedLoader, null, 'mod', instanceGameDir, {
                  strictVersionMatch: true
                });
                logEntry(`Synced Client HUD module + dependencies: ${slug} (MC ${baseMcVersionForJava})`, 'info');
              } catch (_) {}
            }
            // Final post-install dependency & version check
            if (typeof activeModMgr.sanitizeModsBeforeLaunch === 'function') {
              try {
                await activeModMgr.sanitizeModsBeforeLaunch(instanceGameDir, baseMcVersionForJava, detectedLoader, (m) => logEntry(m, 'info'), activeLoaderVer);
              } catch (_) {}
            }
            cm.syncHudModConfigs(instanceGameDir, preClientCfg);
          }
        } else if (isForgeOrNeo && preClientCfg?.modules && activeModMgr) {
          const m = preClientCfg.modules;
          const existingMods = fs.existsSync(modsDir) ? fs.readdirSync(modsDir).join(' ').toLowerCase() : '';
          if ((m.ramGauge?.enabled !== false || m.coordinates?.enabled !== false || m.pingDisplay?.enabled !== false) && !existingMods.includes('betterf3')) {
            try {
              await activeModMgr.installMod('betterf3', baseMcVersionForJava, detectedLoader, null, 'mod', instanceGameDir, {
                strictVersionMatch: true
              });
              logEntry(`Synced Forge/NeoForge HUD mod: betterf3 (MC ${baseMcVersionForJava})`, 'info');
            } catch (_) {}
          }
        }

        if (isModded) {
          if (!fs.existsSync(modsDir)) fs.mkdirSync(modsDir, { recursive: true });
          const cslTarget = path.join(modsDir, 'CustomSkinLoader_Universal-15.1.jar');
          const cslSource = path.join(__dirname, 'assets', 'CustomSkinLoader_Universal-15.1.jar');
          if (fs.existsSync(cslSource)) {
            if (!fs.existsSync(cslTarget) || fs.statSync(cslTarget).size !== fs.statSync(cslSource).size) {
              fs.copyFileSync(cslSource, cslTarget);
              logEntry('CustomSkinLoader Universal 15.1 verified in mods directory for in-game custom skin & cape sync.', 'info');
            }
          }
        }
      } catch (cslErr) {
        logEntry('Notice checking CustomSkinLoader / HUD mods: ' + cslErr.message, 'warn');
      }

      const mcProcess = await client.launch(launchConfig);
      if (!mcProcess) {
        const errDetail = lastMCLCError || sessionLogs.filter(l => l.includes('Error') || l.includes('Couldn\'t') || l.includes('ENOENT')).pop() || 'Launcher core returned null.';
        throw new Error(`Minecraft failed to initialize: ${errDetail}`);
      }
      if (typeof mcProcess.on === 'function') {
        mcProcess.on('error', (spawnErr) => {
          this.isLaunching = false;
          this.activeClient = null;
          logEntry(`Process spawn error: ${spawnErr.message}`, 'error');
        });
      }
      if (mcProcess.unref) {
        mcProcess.unref();
      }
      logEntry('Minecraft child process spawned successfully!', 'info');
      this.emitEvent('launch-status', {
        phase: 'launched',
        message: 'Minecraft process started successfully!'
      });
      return { success: true };
    } catch (err) {
      this.isLaunching = false;
      this.activeClient = null;
      logEntry(`Launch Exception: ${err.message}`, 'error');
      const allLogs = sessionLogs.join('\n');
      const diagnosis = this.diagnoseCrash(err.message + '\n' + allLogs);
      this.emitEvent('launch-error', {
        error: err.message,
        diagnosis,
        logs: allLogs
      });
      throw err;
    }
  }

  diagnoseCrash(fullLog) {
    if (!fullLog) return null;

    if (fullLog.includes('java.lang.UnsupportedClassVersionError') || fullLog.includes('has been compiled by a more recent version of the Java Runtime')) {
      return {
        title: 'Java Version Mismatch',
        tip: 'This Minecraft version requires a newer Java runtime (Java 25 for MC 26.x, Java 21 for MC 1.20.5-1.21.x). Click PLAY again and VIDUIT Launcher will auto-configure the exact OpenJDK runtime.'
      };
    }

    if (fullLog.includes('Incompatible mods found') || fullLog.includes('FormattedException')) {
      return {
        title: 'Incompatible or Duplicate Mods Detected',
        tip: 'VIDUIT automatically removes duplicate jars and repairs dependencies before launch. Check your mods folder or click PLAY again to auto-sanitize.'
      };
    }

    if (fullLog.includes('OutOfMemoryError') || fullLog.includes('Could not reserve enough space')) {
      return {
        title: 'Out of Memory / RAM Allocation Issue',
        tip: 'Java could not allocate the requested RAM. Lower the RAM slider in Settings (try 4096 MB).'
      };
    }

    if (fullLog.includes('ENOENT') && fullLog.includes('.json')) {
      return {
        title: 'Missing Version Manifest File',
        tip: 'The version profile JSON for this loader was not found or could not be downloaded. Select a valid Minecraft release or check your internet connection.'
      };
    }

    if (fullLog.includes('Pixel format not accelerated') || fullLog.includes('WGL: The driver does not appear to support OpenGL')) {
      return {
        title: 'GPU Graphics Driver Issue',
        tip: 'Your GPU graphics drivers do not support the required OpenGL context. Update your NVIDIA, AMD, or Intel graphics drivers.'
      };
    }

    if (fullLog.includes('IncompatibleModException') || fullLog.includes('ModLoadingException')) {
      return {
        title: 'Mod Incompatibility',
        tip: 'One or more installed mods are incompatible with this Minecraft or Fabric version. Open the Mods tab or use a Separate Instance folder to isolate mods.'
      };
    }

    return {
      title: 'Initialization / Process Crash',
      tip: 'The game process terminated before window creation. Check the log output for details.'
    };
  }
}

module.exports = {
  MinecraftLauncherEngine
};
