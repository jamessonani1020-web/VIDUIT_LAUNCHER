// Java Runtime Auto-Detector & Manager with Automated Adoptium OpenJDK Provisioning (Java 8, 17, 21, 25)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const axios = require('axios');
const AdmZip = require('adm-zip');

function getJavaVersionFromBinary(javaPath) {
  try {
    const output = execSync(`"${javaPath}" -version 2>&1`, { timeout: 4000 }).toString();
    const match = output.match(/version "(.*?)"/i) || output.match(/openjdk (\d+[\.\d]*)/i);
    if (!match) return null;

    const fullVer = match[1];
    let major = 8;
    if (fullVer.startsWith('1.8')) {
      major = 8;
    } else {
      const parts = fullVer.split('.');
      major = parseInt(parts[0], 10);
    }

    const is64Bit = output.includes('64-Bit') || output.includes('x64');
    const vendor = output.includes('Microsoft')
      ? 'Microsoft OpenJDK'
      : output.includes('Eclipse Adoptium') || output.includes('Temurin')
      ? 'Adoptium Temurin'
      : output.includes('Zulu')
      ? 'Azul Zulu'
      : output.includes('Oracle')
      ? 'Oracle Java'
      : 'OpenJDK';

    return {
      path: javaPath,
      major,
      fullVersion: fullVer,
      is64Bit,
      vendor
    };
  } catch (e) {
    return null;
  }
}

function scanForJavaBinaries(dir, maxDepth = 4) {
  if (!dir || maxDepth < 0 || !fs.existsSync(dir)) return [];
  const results = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...scanForJavaBinaries(fullPath, maxDepth - 1));
      } else {
        const lower = entry.name.toLowerCase();
        if (lower === 'javaw.exe' || lower === 'java.exe') {
          results.push(fullPath);
        }
      }
    }
  } catch (err) {
    // Ignore access-denied or unreadable directories
  }
  return results;
}

let cachedDiscoveredJavas = null;
let lastJavaScanTime = 0;

function findInstalledJavas(forceRefresh = false) {
  if (!forceRefresh && cachedDiscoveredJavas && cachedDiscoveredJavas.length > 0 && (Date.now() - lastJavaScanTime < 600000)) {
    return cachedDiscoveredJavas;
  }

  const discovered = [];
  const checkedPaths = new Set();

  function testPath(p) {
    if (!p) return;
    const normalized = path.normalize(p);
    if (checkedPaths.has(normalized)) return;
    checkedPaths.add(normalized);

    if (fs.existsSync(normalized)) {
      const info = getJavaVersionFromBinary(normalized);
      if (info) {
        discovered.push(info);
      }
    }
  }

  // 1. Check launcher local runtime directory FIRST (highest reliability)
  const localLauncherRuntime = path.join(
    process.env.APPDATA || process.env.LOCALAPPDATA || process.cwd(),
    'VIDUIT_LAUNCHER',
    'runtime'
  );
  if (fs.existsSync(localLauncherRuntime)) {
    const localBinaries = scanForJavaBinaries(localLauncherRuntime, 4);
    for (const binPath of localBinaries) {
      testPath(binPath);
    }
  }

  // 2. Check common Windows installation paths & recursive Mojang runtimes
  if (process.platform === 'win32') {
    const searchRoots = [
      path.join(process.env.APPDATA || '', '.minecraft', 'runtime'),
      'C:\\Program Files\\Eclipse Adoptium',
      'C:\\Program Files\\Microsoft',
      'C:\\Program Files\\Java',
      'C:\\Program Files\\BellSoft',
      'C:\\Program Files\\Zulu',
      'C:\\Program Files\\Amazon Corretto',
      'C:\\Program Files (x86)\\Java',
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Eclipse Adoptium')
    ];

    for (const root of searchRoots) {
      if (!fs.existsSync(root)) continue;
      const foundBinaries = scanForJavaBinaries(root, 4);
      for (const binPath of foundBinaries) {
        testPath(binPath);
      }
    }
  }

  // 3. Check JAVA_HOME
  if (process.env.JAVA_HOME) {
    testPath(path.join(process.env.JAVA_HOME, 'bin', 'javaw.exe'));
    testPath(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'));
  }

  // 4. Check system PATH
  try {
    const whichCmd = process.platform === 'win32' ? 'where javaw' : 'which java';
    const whereOutput = execSync(whichCmd, { timeout: 3000 }).toString();
    const lines = whereOutput.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      testPath(line.trim());
    }
  } catch (e) {}

  try {
    const whichJava = process.platform === 'win32' ? 'where java' : 'which java';
    const lines = execSync(whichJava, { timeout: 3000 }).toString().split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      testPath(line.trim());
      const javawCandidate = line.trim().replace(/java\.exe$/i, 'javaw.exe');
      if (javawCandidate !== line.trim()) testPath(javawCandidate);
    }
  } catch (e) {}

  // Deduplicate: prefer 64-bit javaw.exe over java.exe, sort by major version descending
  const uniqueMap = new Map();
  for (const j of discovered) {
    const key = `${j.major}_${j.vendor}_${j.is64Bit}`;
    if (!uniqueMap.has(key) || j.path.toLowerCase().endsWith('javaw.exe')) {
      uniqueMap.set(key, j);
    }
  }

  const sorted = Array.from(uniqueMap.values()).sort((a, b) => {
    if (a.is64Bit !== b.is64Bit) return a.is64Bit ? -1 : 1;
    return b.major - a.major;
  });
  cachedDiscoveredJavas = sorted;
  lastJavaScanTime = Date.now();
  return sorted;
}

function extractBaseMcVersion(mcVersionStr) {
  if (!mcVersionStr) return '';
  let str = String(mcVersionStr).trim().toLowerCase();

  // Handle display strings like "Modpack Name (Fabric 1.21.1)"
  const parenMatch = str.match(/\((?:fabric|quilt|forge|neoforge|vanilla)[^)]*?(\d+\.\d+(?:\.\d+)?)\)/i);
  if (parenMatch) return parenMatch[1];

  // Strip loader prefixes: fabric-loader-0.20.1-1.21.11, quilt-loader-0.27.1-1.21.4, forge-1.20.1-47.4.0, neoforge-21.1.250
  if (str.startsWith('fabric-loader-') || str.startsWith('quilt-loader-')) {
    const parts = str.split('-');
    // gameVer is after the 3rd hyphen chunk
    const candidate = parts.slice(3).join('-');
    if (candidate) return candidate;
  }

  if (str.startsWith('neoforge-')) {
    // e.g. neoforge-21.1.250 -> 1.21.1, neoforge-26.3.0.119 -> 26.3
    const nfVer = str.replace('neoforge-', '');
    const m = nfVer.match(/^(\d+)\.(\d+)/);
    if (m) {
      const maj = parseInt(m[1], 10);
      const min = parseInt(m[2], 10);
      if (maj >= 26) return `${maj}.${min}`;
      return min === 0 ? `1.${maj}` : `1.${maj}.${min}`;
    }
  }

  // Extract explicit 1.x(.y) FIRST (avoid matching "20.1" inside "1.20.1" or "12.2" inside "1.12.2")
  const verMatch = str.match(/(?:^|[^\d.])(1\.\d+(?:\.\d+)?)/);
  if (verMatch) return verMatch[1];

  // Then check 26.x+ / snapshot tokens (26.3, 26.4-snapshot-5, 24w14a) at word/delimiter boundary
  const snapMatch = str.match(/(?:^|[^\d.])(2[6-9]\.\d+(?:-snapshot-\d+)?|\d{2}w\d+[a-z])/);
  if (snapMatch) return snapMatch[1];

  return str;
}

function getRecommendedJavaVersion(mcVersionStr) {
  if (!mcVersionStr) return 21;
  const raw = String(mcVersionStr).trim().toLowerCase();
  if (raw === 'latest-release' || raw === 'latest-snapshot') {
    return 25;
  }

  const str = extractBaseMcVersion(raw);

  // 2026+ releases & snapshots (26.1, 26.2, 26.3, 26.4-snapshot-*, 26w*) require Java 25!
  if (/^2[6-9]\./.test(str) || /^2[6-9]w/.test(str)) {
    return 25;
  }

  // 2024-2025 snapshots (24w14a+, 25w*) require Java 21
  const weekMatch = str.match(/^(\d{2})w/);
  if (weekMatch) {
    const yr = parseInt(weekMatch[1], 10);
    if (yr >= 26) return 25;
    if (yr >= 24) return 21;
    if (yr >= 21) return 17;
    return 8;
  }

  const match = str.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return 21;

  const major = parseInt(match[1], 10);
  const minor = parseInt(match[2], 10);
  const patch = match[3] ? parseInt(match[3], 10) : 0;

  if (major >= 26) return 25;
  if (major >= 2 || (major === 1 && (minor > 20 || (minor === 20 && patch >= 5)))) {
    return 21;
  }
  if (major === 1 && minor >= 17 && minor <= 20) {
    return 17;
  }
  return 8;
}

function isJavaCompatibleWithRequired(javaMajor, requiredMajor) {
  if (!javaMajor) return false;
  if (requiredMajor === 25) return javaMajor >= 25;
  if (requiredMajor === 21) return javaMajor >= 21;
  if (requiredMajor === 17) return javaMajor >= 17;
  // Legacy MC <= 1.16.5 (especially Forge/OptiFine 1.8.9 / 1.12.2 / 1.16.5) breaks on Java 17/21/25!
  if (requiredMajor === 8) return javaMajor === 8;
  return javaMajor === requiredMajor;
}

function pickBestJavaForMC(mcVersionStr, availableJavas = null, exactRequiredMajor = null) {
  const javas = availableJavas || findInstalledJavas();
  const requiredMajor = exactRequiredMajor || getRecommendedJavaVersion(mcVersionStr);

  if (!javas || javas.length === 0) {
    return {
      java: null,
      requiredMajor,
      all: []
    };
  }

  // Prefer 64-bit exact match first
  const exact64 = javas.find((j) => j.major === requiredMajor && j.is64Bit);
  if (exact64) return { java: exact64, requiredMajor, all: javas };

  const exact = javas.find((j) => j.major === requiredMajor);
  if (exact) return { java: exact, requiredMajor, all: javas };

  // Compatible higher Java (NEVER use >=17 for Java 8 required versions!)
  if (requiredMajor === 25) {
    const j25Plus = javas.find((j) => j.major >= 25);
    if (j25Plus) return { java: j25Plus, requiredMajor, all: javas };
  } else if (requiredMajor === 21) {
    const j21Plus = javas.find((j) => j.major >= 21);
    if (j21Plus) return { java: j21Plus, requiredMajor, all: javas };
  } else if (requiredMajor === 17) {
    const j21 = javas.find((j) => j.major === 21);
    if (j21) return { java: j21, requiredMajor, all: javas };
    const higher = javas.find((j) => j.major >= 17);
    if (higher) return { java: higher, requiredMajor, all: javas };
  }

  // No compatible Java found (caller should invoke ensureJavaRuntime)
  return {
    java: null,
    requiredMajor,
    all: javas
  };
}

async function ensureJavaRuntime(requiredMajor = 21, onProgress = null, targetRuntimeDir = null) {
  // 1. Check if a compatible 64-bit Java is already available anywhere on the system
  const allJavas = findInstalledJavas(true);
  const matching = allJavas.find(j => isJavaCompatibleWithRequired(j.major, requiredMajor) && j.is64Bit)
    || allJavas.find(j => isJavaCompatibleWithRequired(j.major, requiredMajor));

  if (matching && fs.existsSync(matching.path)) {
    return matching;
  }

  // 2. Check local launcher runtime directory
  const defaultRuntimeDir = targetRuntimeDir || path.join(
    process.env.APPDATA || process.env.LOCALAPPDATA || process.cwd(),
    'VIDUIT_LAUNCHER',
    'runtime'
  );
  const installDir = path.join(defaultRuntimeDir, `java-${requiredMajor}`);

  if (fs.existsSync(installDir)) {
    const existing = scanForJavaBinaries(installDir, 4);
    const valid = existing
      .map(p => getJavaVersionFromBinary(p))
      .find(j => j && isJavaCompatibleWithRequired(j.major, requiredMajor));
    if (valid) {
      return valid;
    }
  }

  if (!fs.existsSync(defaultRuntimeDir)) {
    fs.mkdirSync(defaultRuntimeDir, { recursive: true });
  }

  // 3. Auto-download official Adoptium Eclipse Temurin OpenJDK JRE for Windows x64 (8, 17, 21, or 25)
  const downloadUrl = `https://api.adoptium.net/v3/binary/latest/${requiredMajor}/ga/windows/x64/jre/hotspot/normal/eclipse`;
  const tempZip = path.join(os.tmpdir(), `viduit_adoptium_jre_${requiredMajor}_${Date.now()}.zip`);

  const response = await axios({
    method: 'get',
    url: downloadUrl,
    responseType: 'stream',
    maxRedirects: 5,
    timeout: 60000
  });

  const totalLength = parseInt(response.headers['content-length'] || '0', 10);
  let downloadedLength = 0;

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(tempZip);
    response.data.on('data', (chunk) => {
      downloadedLength += chunk.length;
      if (onProgress && totalLength > 0) {
        const pct = Math.min(100, Math.round((downloadedLength / totalLength) * 100));
        onProgress({ current: downloadedLength, total: totalLength, percent: pct });
      }
    });
    response.data.on('error', reject);
    writer.on('finish', resolve);
    writer.on('error', reject);
    response.data.pipe(writer);
  });

  // 4. Extract package into runtime directory
  if (fs.existsSync(installDir)) {
    try { fs.rmSync(installDir, { recursive: true, force: true }); } catch (e) {}
  }
  fs.mkdirSync(installDir, { recursive: true });

  const zip = new AdmZip(tempZip);
  zip.extractAllTo(installDir, true);

  try { fs.unlinkSync(tempZip); } catch (e) {}

  // 5. Locate extracted binary inside the directory (prefer javaw.exe)
  const binaries = scanForJavaBinaries(installDir, 4).sort((a, b) => {
    const aIsW = a.toLowerCase().endsWith('javaw.exe') ? 0 : 1;
    const bIsW = b.toLowerCase().endsWith('javaw.exe') ? 0 : 1;
    return aIsW - bIsW;
  });
  const found = binaries
    .map(p => getJavaVersionFromBinary(p))
    .find(j => j && isJavaCompatibleWithRequired(j.major, requiredMajor));
  if (!found) {
    throw new Error(`Failed to locate valid Java ${requiredMajor} executable inside downloaded runtime package.`);
  }

  // Invalidate cache so subsequent calls reuse this new installation
  cachedDiscoveredJavas = null;
  return found;
}

module.exports = {
  findInstalledJavas,
  getRecommendedJavaVersion,
  pickBestJavaForMC,
  getJavaVersionFromBinary,
  scanForJavaBinaries,
  ensureJavaRuntime,
  extractBaseMcVersion,
  isJavaCompatibleWithRequired
};
