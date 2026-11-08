// Minecraft Launcher Core Engine with ApexFPS Integration and Real-time Event Streaming
const { Client } = require('minecraft-launcher-core');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { buildJVMArguments, optimizeMinecraftOptions } = require('./fps_optimizer');
const { pickBestJavaForMC } = require('./java_detector');

class MinecraftLauncherEngine {
  constructor(gameDir, emitEvent) {
    this.gameDir = gameDir;
    this.emitEvent = emitEvent; // Function to send IPC to renderer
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
      server = null // e.g. "mc.hypixel.net"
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

    // Determine Java executable
    let resolvedJava = javaPath;
    let javaMajor = 21;
    if (!resolvedJava || !fs.existsSync(resolvedJava)) {
      const bestJava = pickBestJavaForMC(version);
      if (bestJava.java) {
        resolvedJava = bestJava.java.path;
        javaMajor = bestJava.java.major;
      }
    }

    // On Windows, use javaw.exe for true detached GUI gameplay without blocking pipe buffers
    if (resolvedJava && resolvedJava.toLowerCase().endsWith('java.exe')) {
      const windowedJava = resolvedJava.slice(0, -8) + 'javaw.exe';
      if (fs.existsSync(windowedJava)) {
        resolvedJava = windowedJava;
      }
    }

    // Generate ApexFPS JVM Arguments
    const jvmArgs = buildJVMArguments({
      profileId: fpsProfile,
      minRam: memory.min || 2048,
      maxRam: memory.max || 4096,
      customFlags: customFlags,
      javaVersion: javaMajor,
      useDedicatedGpu: options.useDedicatedGpu !== false,
      dnsOverride: options.dnsOverride !== false,
      allowXmx: options.allowXmx !== false
    });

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

    // Notify renderer that preparation started
    this.emitEvent('launch-status', {
      phase: 'init',
      message: `Preparing Minecraft ${version} with ApexFPS Engine (${fpsProfile})...`,
      version,
      javaPath: resolvedJava
    });
    logEntry(`Starting launch sequence for Minecraft: ${version}`, 'init');
    logEntry(`Resolved Java Runtime: ${resolvedJava || 'System Default (java)'} (Java ${javaMajor})`, 'init');
    logEntry(`Allocated RAM: ${memory.min}MB Min / ${memory.max}MB Max | Profile: ${fpsProfile}`, 'init');

    // Hook events
    client.on('progress', (e) => {
      const pct = e.total > 0 ? Math.round((e.current / e.total) * 100) : 0;
      this.emitEvent('launch-progress', {
        type: e.type,
        task: e.task,
        total: e.total,
        current: e.current,
        percent: pct
      });
      if (e.task) logEntry(`Progress (${pct}%): ${e.task}`, 'progress');
    });

    client.on('download-status', (e) => {
      const pct = e.total > 0 ? Math.round((e.current / e.total) * 100) : 0;
      this.emitEvent('launch-download', {
        type: e.type,
        name: e.name,
        current: e.current,
        total: e.total,
        percent: pct
      });
      if (e.name) logEntry(`Downloading (${pct}%): ${e.name}`, 'download');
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

    // Resolve target version
    let targetVersion = version;
    if (targetVersion === 'latest-release') targetVersion = options._latestRelease || '26.3';
    if (targetVersion === 'latest-snapshot') targetVersion = options._latestSnapshot || '26.4-snapshot-5';

    let versionConfig = {
      number: targetVersion,
      type: targetVersion.includes('w') || targetVersion.includes('snapshot') || targetVersion.includes('pre') ? 'snapshot' : 'release'
    };

    // Shared root directory where versions, libraries, and assets are stored
    const sharedRoot = this.gameDir;
    // Instance game directory where saves, mods, resourcepacks, and options live
    const instanceGameDir = options.gameDir || this.gameDir;

    // Check if target is a custom version or Fabric loader
    const customJsonInInstance = path.join(instanceGameDir, 'versions', targetVersion, `${targetVersion}.json`);
    const customJsonInShared = path.join(sharedRoot, 'versions', targetVersion, `${targetVersion}.json`);
    let resolvedJsonPath = fs.existsSync(customJsonInShared)
      ? customJsonInShared
      : (fs.existsSync(customJsonInInstance) ? customJsonInInstance : null);

    // If it's a Fabric loader and missing, auto-download the Fabric profile JSON directly!
    if (!resolvedJsonPath && targetVersion.startsWith('fabric-loader-')) {
      const parts = targetVersion.split('-');
      // format: fabric-loader-<loaderVersion>-<gameVersion>
      const loaderVer = parts[2] || '0.16.10';
      const gameVer = parts.slice(3).join('-') || '1.21.4';

      logEntry(`Fabric profile JSON missing. Automatically installing Fabric loader ${loaderVer} for Minecraft ${gameVer}...`, 'init');
      this.emitEvent('launch-status', {
        phase: 'init',
        message: `Installing Fabric Loader ${loaderVer} for MC ${gameVer}...`
      });

      try {
        const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${gameVer}/${loaderVer}/profile/json`;
        const resp = await axios.get(profileUrl, { timeout: 10000 });
        if (resp.data) {
          const profileId = resp.data.id || targetVersion;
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

    // If it's a Quilt loader and missing, auto-download the Quilt profile JSON directly!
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
        const profileUrl = `https://meta.quiltmc.org/v3/versions/loader/${gameVer}/${loaderVer}/profile/json`;
        const resp = await axios.get(profileUrl, { timeout: 10000 });
        if (resp.data) {
          const profileId = resp.data.id || targetVersion;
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

    if (resolvedJsonPath) {
      try {
        const verData = JSON.parse(fs.readFileSync(resolvedJsonPath, 'utf8'));
        versionConfig = {
          number: verData.inheritsFrom || targetVersion,
          type: verData.type || 'release',
          custom: targetVersion
        };
        logEntry(`Using custom version manifest: ${resolvedJsonPath} (inherits: ${versionConfig.number})`, 'init');
      } catch (e) {
        logEntry(`Warning: Could not parse version json at ${resolvedJsonPath}: ${e.message}`, 'warn');
      }
    } else if (targetVersion.startsWith('fabric-loader-') || targetVersion.startsWith('quilt-loader-')) {
      const parts = targetVersion.split('-');
      const gameVer = parts.slice(3).join('-') || parts[parts.length - 1];
      versionConfig = {
        number: gameVer,
        type: 'release',
        custom: targetVersion
      };
    }

    // Prepare MLC launcher configuration
    // IMPORTANT: root must always point to sharedRoot (where versions/libraries/assets live)
    // while overrides.gameDirectory points to instanceGameDir
    const launchConfig = {
      authorization: auth,
      root: sharedRoot,
      version: versionConfig,
      memory: {
        min: `${memory.min}M`,
        max: `${memory.max}M`
      },
      customArgs: jvmArgs,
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

    if (resolvedJava) {
      launchConfig.javaPath = resolvedJava;
    }

    if (server) {
      launchConfig.quickPlay = {
        type: 'multiplayer',
        identifier: server
      };
    }

    logEntry(`Executing Minecraft process launcher with root: ${sharedRoot} and gameDir: ${instanceGameDir}...`, 'init');
    
    // Apply real FPS engine optimizations directly to options.txt
    try {
      optimizeMinecraftOptions(instanceGameDir, fpsProfile);
      logEntry(`Applied real FPS engine options (${fpsProfile}) into options.txt`, 'init');
    } catch (optErr) {
      logEntry('Could not optimize options.txt: ' + optErr.message, 'warn');
    }

    // Auto-inject CustomSkinLoader into mods folder if instance has mods or is modded
    try {
      const modsDir = path.join(instanceGameDir, 'mods');
      const isModded = fs.existsSync(modsDir) ||
        (versionConfig.custom && (versionConfig.custom.includes('fabric') || versionConfig.custom.includes('quilt') || versionConfig.custom.includes('forge') || versionConfig.custom.includes('neoforge'))) ||
        targetVersion.includes('fabric') || targetVersion.includes('quilt') || targetVersion.includes('forge') || targetVersion.includes('neoforge');

      if (isModded) {
        if (!fs.existsSync(modsDir)) fs.mkdirSync(modsDir, { recursive: true });
        const cslTarget = path.join(modsDir, 'CustomSkinLoader_Universal-15.1.jar');
        const cslSource = path.join(__dirname, 'assets', 'CustomSkinLoader_Universal-15.1.jar');
        if (fs.existsSync(cslSource)) {
          if (!fs.existsSync(cslTarget) || fs.statSync(cslTarget).size !== fs.statSync(cslSource).size) {
            fs.copyFileSync(cslSource, cslTarget);
            logEntry('CustomSkinLoader Universal 15.1 verified in mods directory for custom cape & skin sync.', 'info');
          }
        }
      }
    } catch (cslErr) {
      logEntry('Notice checking CustomSkinLoader mod: ' + cslErr.message, 'warn');
    }


    try {
      const mcProcess = await client.launch(launchConfig);
      if (!mcProcess) {
        const errDetail = lastMCLCError || sessionLogs.filter(l => l.includes('Error') || l.includes('Couldn\'t') || l.includes('ENOENT')).pop() || 'Launcher core returned null.';
        throw new Error(`Minecraft failed to initialize: ${errDetail}`);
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
        tip: 'This Minecraft version requires a newer Java runtime (e.g., Java 21 for MC 1.20.5+ / 26.x). Go to Settings and select OpenJDK 21.'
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
        tip: 'The version profile JSON for this loader was not found or could not be downloaded. Select a valid Minecraft release (such as 26.3 or 1.21.4).'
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
        tip: 'One or more installed mods are incompatible with this Minecraft or Fabric version. Open the Mods tab to check.'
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
