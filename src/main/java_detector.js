// Java Runtime Auto-Detector & Manager
const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');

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

  // 1. Check system PATH
  try {
    const whichCmd = process.platform === 'win32' ? 'where javaw' : 'which java';
    const whereOutput = execSync(whichCmd, { timeout: 3000 }).toString();
    const lines = whereOutput.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      testPath(line.trim());
    }
  } catch (e) {
    // javaw might not be in PATH
  }

  try {
    const whichJava = process.platform === 'win32' ? 'where java' : 'which java';
    const lines = execSync(whichJava, { timeout: 3000 }).toString().split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      // replace java.exe with javaw.exe for cleaner GUI launch
      testPath(line.trim());
      const javawCandidate = line.trim().replace(/java\.exe$/i, 'javaw.exe');
      if (javawCandidate !== line.trim()) testPath(javawCandidate);
    }
  } catch (e) {}

  // 2. Check JAVA_HOME
  if (process.env.JAVA_HOME) {
    testPath(path.join(process.env.JAVA_HOME, 'bin', 'javaw.exe'));
    testPath(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'));
  }

  // 3. Check common Windows installation paths
  if (process.platform === 'win32') {
    const searchRoots = [
      'C:\\Program Files\\Java',
      'C:\\Program Files\\Eclipse Adoptium',
      'C:\\Program Files\\Microsoft',
      'C:\\Program Files\\BellSoft',
      'C:\\Program Files\\Zulu',
      'C:\\Program Files\\Amazon Corretto',
      'C:\\Program Files (x86)\\Java',
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Eclipse Adoptium'),
      path.join(process.env.APPDATA || '', '.minecraft', 'runtime')
    ];

    for (const root of searchRoots) {
      if (!fs.existsSync(root)) continue;
      try {
        const subdirs = fs.readdirSync(root);
        for (const subdir of subdirs) {
          const fullSub = path.join(root, subdir);
          testPath(path.join(fullSub, 'bin', 'javaw.exe'));
          testPath(path.join(fullSub, 'bin', 'java.exe'));
          // In some runtime folders:
          testPath(path.join(fullSub, 'windows-x64', 'bin', 'javaw.exe'));
        }
      } catch (err) {}
    }
  }

  cachedDiscoveredJavas = discovered;
  lastJavaScanTime = Date.now();
  return discovered;
}

function getRecommendedJavaVersion(mcVersionStr) {
  if (!mcVersionStr) return 21;
  const str = String(mcVersionStr).trim().toLowerCase();

  // Modern snapshots from 2024 to 2026+ (e.g. 26.4-snapshot-5, 25w17a, 24w40a)
  if (str.includes('snapshot') || /^\d{2}w/.test(str)) {
    const yearMatch = str.match(/^(\d{2})w/);
    if (yearMatch && parseInt(yearMatch[1], 10) >= 24) return 21;
    if (str.startsWith('26') || str.startsWith('25') || str.startsWith('24')) return 21;
    return 21;
  }

  const match = str.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return 21;

  const major = parseInt(match[1], 10);
  const minor = parseInt(match[2], 10);
  const patch = match[3] ? parseInt(match[3], 10) : 0;

  // 2026+ versions (e.g. 26.3, 26.4, 2.x) and 1.20.5+ require Java 21+
  if (major >= 2 || (major === 1 && (minor > 20 || (minor === 20 && patch >= 5)))) {
    return 21;
  }
  // 1.17 to 1.20.4 requires Java 17
  if (major === 1 && minor >= 17 && minor <= 20) {
    return 17;
  }
  // <= 1.16.5 requires Java 8
  return 8;
}

function pickBestJavaForMC(mcVersionStr, availableJavas = null) {
  const javas = availableJavas || findInstalledJavas();
  const requiredMajor = getRecommendedJavaVersion(mcVersionStr);

  if (javas.length === 0) {
    return {
      java: null,
      requiredMajor,
      all: []
    };
  }

  // Exact major match
  const exact = javas.find((j) => j.major === requiredMajor);
  if (exact) {
    return { java: exact, requiredMajor, all: javas };
  }

  // If requires 17 and we have 21, Java 21 can run 1.17-1.20.4 in almost all cases
  if (requiredMajor === 17) {
    const higher = javas.find((j) => j.major >= 17);
    if (higher) return { java: higher, requiredMajor, all: javas };
  }

  // If requires 8, preferably Java 8
  if (requiredMajor === 8) {
    const java8 = javas.find((j) => j.major === 8);
    if (java8) return { java: java8, requiredMajor, all: javas };
  }

  // Fallback to highest available
  const sorted = [...javas].sort((a, b) => b.major - a.major);
  return {
    java: sorted[0],
    requiredMajor,
    all: javas
  };
}

module.exports = {
  findInstalledJavas,
  getRecommendedJavaVersion,
  pickBestJavaForMC,
  getJavaVersionFromBinary
};
