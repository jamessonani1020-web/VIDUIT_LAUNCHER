// Versions & Modloader Engine (Mojang, Fabric, Quilt, NeoForge, Forge)
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const MOJANG_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const FABRIC_META_URL = 'https://meta.fabricmc.net/v2';
const QUILT_META_URL = 'https://meta.quiltmc.org/v3';
const FORGE_PROMOS_URL = 'https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json';
const NEOFORGE_VERSIONS_URL = 'https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge';

class VersionManager {
  constructor(gameDir, storageDir) {
    this.gameDir = gameDir;
    this.storageDir = storageDir;
    this.cacheFile = path.join(storageDir, 'versions_cache.json');
    this.cachedManifest = null;
    this.loadCache();
  }

  loadCache() {
    try {
      if (fs.existsSync(this.cacheFile)) {
        this.cachedManifest = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
      }
    } catch (e) {
      this.cachedManifest = null;
    }
  }

  saveCache(manifest) {
    try {
      const dir = path.dirname(this.cacheFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.cacheFile, JSON.stringify(manifest, null, 2));
      this.cachedManifest = manifest;
    } catch (e) {
      console.error('Failed to save version cache:', e);
    }
  }

  // Fetch full live Mojang version manifest (supports all future updates automatically)
  async getMojangVersions(forceRefresh = false) {
    if (!forceRefresh && this.cachedManifest && Date.now() - (this.cachedManifest._timestamp || 0) < 3600000) {
      return this.cachedManifest;
    }

    try {
      const resp = await axios.get(MOJANG_MANIFEST_URL, { timeout: 8000 });
      const manifest = resp.data;
      manifest._timestamp = Date.now();
      this.saveCache(manifest);
      return manifest;
    } catch (err) {
      console.warn('Network error fetching Mojang manifest, using cache:', err.message);
      if (this.cachedManifest) return this.cachedManifest;

      const bundledCache = path.join(__dirname, '..', '..', 'versions_cache.json');
      if (fs.existsSync(bundledCache)) {
        try {
          const fallback = JSON.parse(fs.readFileSync(bundledCache, 'utf8'));
          this.cachedManifest = fallback;
          return fallback;
        } catch (_) {}
      }

      return {
        latest: { release: '1.21.11', snapshot: '26.4-snapshot-5' },
        versions: [
          { id: '26.3', type: 'release' },
          { id: '1.21.11', type: 'release' },
          { id: '1.21.4', type: 'release' },
          { id: '1.21.1', type: 'release' },
          { id: '1.20.4', type: 'release' },
          { id: '1.20.1', type: 'release' },
          { id: '1.16.5', type: 'release' },
          { id: '1.12.2', type: 'release' },
          { id: '1.8.9', type: 'release' }
        ]
      };
    }
  }

  // Resolve exact Java majorVersion required by a vanilla Mojang version JSON
  async resolveMojangJavaVersion(mcVersionId) {
    if (!mcVersionId) return null;
    const localJson = path.join(this.gameDir, 'versions', mcVersionId, `${mcVersionId}.json`);
    if (fs.existsSync(localJson)) {
      try {
        const data = JSON.parse(fs.readFileSync(localJson, 'utf8'));
        if (data?.javaVersion?.majorVersion) {
          return parseInt(data.javaVersion.majorVersion, 10);
        }
      } catch (_) {}
    }

    try {
      const manifest = await this.getMojangVersions(false);
      const entry = (manifest?.versions || []).find((v) => v.id === mcVersionId);
      if (entry && entry.url) {
        const resp = await axios.get(entry.url, { timeout: 6000 });
        if (resp.data?.javaVersion?.majorVersion) {
          return parseInt(resp.data.javaVersion.majorVersion, 10);
        }
      }
    } catch (_) {}
    return null;
  }

  // Scan locally installed custom or downloaded versions with friendly loader metadata
  getLocalInstalledVersions() {
    const versionsDir = path.join(this.gameDir, 'versions');
    if (!fs.existsSync(versionsDir)) return [];

    const list = [];
    try {
      const subdirs = fs.readdirSync(versionsDir);
      for (const dirName of subdirs) {
        const jsonPath = path.join(versionsDir, dirName, `${dirName}.json`);
        if (fs.existsSync(jsonPath)) {
          try {
            const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
            const id = data.id || dirName;
            const lower = id.toLowerCase();
            let loader = 'vanilla';
            let loaderVersion = null;
            let baseVersion = data.inheritsFrom || id;

            if (lower.includes('fabric-loader-')) {
              loader = 'fabric';
              const m = id.match(/fabric-loader-([0-9.]+)-(.+)$/i);
              if (m) {
                loaderVersion = m[1];
                baseVersion = data.inheritsFrom || m[2];
              }
            } else if (lower.includes('quilt-loader-')) {
              loader = 'quilt';
              const m = id.match(/quilt-loader-([0-9.]+)-(.+)$/i);
              if (m) {
                loaderVersion = m[1];
                baseVersion = data.inheritsFrom || m[2];
              }
            } else if (lower.includes('neoforge-')) {
              loader = 'neoforge';
              loaderVersion = id.replace(/^neoforge-/i, '');
              if (!data.inheritsFrom && loaderVersion.includes('.')) {
                const segs = loaderVersion.split('.');
                baseVersion = segs[1] === '0' ? `1.${segs[0]}` : `1.${segs[0]}.${segs[1]}`;
              }
            } else if (lower.includes('-forge-') || lower.startsWith('forge-')) {
              loader = 'forge';
              const parts = id.split('-forge-');
              if (parts.length === 2) {
                baseVersion = data.inheritsFrom || parts[0];
                loaderVersion = parts[1];
              }
            }

            list.push({
              id,
              type: data.type || 'custom',
              isLocal: true,
              loader,
              loaderVersion,
              baseVersion,
              releaseTime: data.releaseTime || null,
              inheritsFrom: data.inheritsFrom || null
            });
          } catch (e) {
            list.push({ id: dirName, type: 'custom', isLocal: true, loader: 'vanilla', baseVersion: dirName });
          }
        }
      }
    } catch (e) {
      console.error('Error scanning local versions:', e);
    }
    return list;
  }

  // Install Vanilla version manifest JSON into versions/<ver>/<ver>.json
  async installVanillaProfile(gameVersion) {
    if (!gameVersion) throw new Error('Minecraft version is required.');
    const vDir = path.join(this.gameDir, 'versions', gameVersion);
    const vJson = path.join(vDir, `${gameVersion}.json`);
    if (fs.existsSync(vJson)) {
      return { success: true, versionId: gameVersion, gameVersion };
    }
    const manifest = await this.getMojangVersions(false);
    const entry = (manifest?.versions || []).find((v) => v.id === gameVersion);
    if (entry && entry.url) {
      const resp = await axios.get(entry.url, { timeout: 10000 });
      if (resp.data) {
        if (!fs.existsSync(vDir)) fs.mkdirSync(vDir, { recursive: true });
        fs.writeFileSync(vJson, JSON.stringify(resp.data, null, 2));
      }
    }
    return { success: true, versionId: gameVersion, gameVersion };
  }

  // Get Fabric loaders for a specific Minecraft version
  async getFabricLoaders(gameVersion) {
    try {
      const resp = await axios.get(`${FABRIC_META_URL}/versions/loader/${gameVersion}`, { timeout: 6000 });
      return resp.data.map((item) => ({
        loaderVersion: item.loader.version,
        build: item.loader.build,
        stable: item.loader.stable,
        intermediary: item.intermediary.version
      }));
    } catch (err) {
      console.error('Error fetching Fabric loaders:', err.message);
      return [];
    }
  }

  // Install Fabric Loader Profile directly into versions directory
  async installFabricProfile(gameVersion, loaderVersion = null) {
    try {
      let lVersion = loaderVersion;
      if (!lVersion || lVersion === 'latest') {
        const loaders = await this.getFabricLoaders(gameVersion);
        if (loaders.length === 0) throw new Error(`No Fabric loader found for MC ${gameVersion}`);
        lVersion = loaders[0].loaderVersion;
      }

      const profileUrl = `${FABRIC_META_URL}/versions/loader/${gameVersion}/${lVersion}/profile/json`;
      const resp = await axios.get(profileUrl, { timeout: 10000 });
      const profileJson = resp.data;
      const profileId = profileJson.id || `fabric-loader-${lVersion}-${gameVersion}`;

      const versionDir = path.join(this.gameDir, 'versions', profileId);
      if (!fs.existsSync(versionDir)) {
        fs.mkdirSync(versionDir, { recursive: true });
      }

      fs.writeFileSync(path.join(versionDir, `${profileId}.json`), JSON.stringify(profileJson, null, 2));

      return {
        success: true,
        versionId: profileId,
        gameVersion,
        loaderVersion: lVersion
      };
    } catch (err) {
      throw new Error(`Failed to install Fabric profile: ${err.message}`);
    }
  }

  // Get Quilt loaders for a specific Minecraft version
  async getQuiltLoaders(gameVersion) {
    try {
      const resp = await axios.get(`${QUILT_META_URL}/versions/loader/${gameVersion}`, { timeout: 6000 });
      return resp.data.map((item) => ({
        loaderVersion: item.loader.version,
        build: item.loader.build,
        hashed: item.hashed.version
      }));
    } catch (err) {
      return [];
    }
  }

  // Install Quilt profile
  async installQuiltProfile(gameVersion, loaderVersion = null) {
    try {
      let lVersion = loaderVersion;
      if (!lVersion || lVersion === 'latest') {
        const loaders = await this.getQuiltLoaders(gameVersion);
        if (loaders.length === 0) throw new Error(`No Quilt loader found for MC ${gameVersion}`);
        lVersion = loaders[0].loaderVersion;
      }

      const profileUrl = `${QUILT_META_URL}/versions/loader/${gameVersion}/${lVersion}/profile/json`;
      const resp = await axios.get(profileUrl, { timeout: 10000 });
      const profileJson = resp.data;
      const profileId = profileJson.id || `quilt-loader-${lVersion}-${gameVersion}`;

      const versionDir = path.join(this.gameDir, 'versions', profileId);
      if (!fs.existsSync(versionDir)) {
        fs.mkdirSync(versionDir, { recursive: true });
      }

      fs.writeFileSync(path.join(versionDir, `${profileId}.json`), JSON.stringify(profileJson, null, 2));

      return {
        success: true,
        versionId: profileId,
        gameVersion,
        loaderVersion: lVersion
      };
    } catch (err) {
      throw new Error(`Failed to install Quilt profile: ${err.message}`);
    }
  }

  // Get Forge versions for a specific Minecraft version
  async getForgeLoaders(gameVersion) {
    try {
      const resp = await axios.get(FORGE_PROMOS_URL, { timeout: 8000 });
      const promos = resp.data?.promos || {};
      const list = [];
      const rec = promos[`${gameVersion}-recommended`];
      const lat = promos[`${gameVersion}-latest`];
      if (lat) list.push(lat);
      if (rec && rec !== lat) list.push(rec);
      return list;
    } catch (err) {
      return [];
    }
  }

  // Download Forge installer JAR (used natively by MCLC forge option)
  async installForgeProfile(gameVersion, forgeVersion = null) {
    try {
      let fVer = forgeVersion;
      if (!fVer || fVer === 'latest' || fVer === 'recommended') {
        const list = await this.getForgeLoaders(gameVersion);
        if (list.length === 0) throw new Error(`No Forge build available for MC ${gameVersion}`);
        fVer = list[0];
      }

      const installerDir = path.join(this.gameDir, 'forge_installers');
      if (!fs.existsSync(installerDir)) fs.mkdirSync(installerDir, { recursive: true });

      const installerName = `forge-${gameVersion}-${fVer}-installer.jar`;
      const installerPath = path.join(installerDir, installerName);
      if (!fs.existsSync(installerPath) || fs.statSync(installerPath).size < 10000) {
        const url = `https://maven.minecraftforge.net/net/minecraftforge/forge/${gameVersion}-${fVer}/${installerName}`;
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000 });
        fs.writeFileSync(installerPath, Buffer.from(resp.data));
      }

      return {
        success: true,
        versionId: `forge-${gameVersion}-${fVer}`,
        gameVersion,
        loaderVersion: fVer,
        installerPath
      };
    } catch (err) {
      throw new Error(`Failed to download Forge for MC ${gameVersion}: ${err.message}`);
    }
  }

  // Get NeoForge versions matching a Minecraft version (e.g. 1.21.1 -> 21.1.*, 26.3 -> 26.3.*)
  async getNeoForgeLoaders(gameVersion) {
    try {
      const resp = await axios.get(NEOFORGE_VERSIONS_URL, { timeout: 8000 });
      const all = resp.data?.versions || [];
      let prefix = '';
      if (gameVersion.startsWith('1.')) {
        const parts = gameVersion.split('.');
        const minor = parts[1];
        const patch = parts[2] || '0';
        prefix = `${minor}.${patch}.`;
      } else {
        prefix = `${gameVersion}.`;
      }
      const matched = all.filter((v) => v.startsWith(prefix)).reverse();
      return matched.slice(0, 20);
    } catch (err) {
      return [];
    }
  }

  // Download & install NeoForge Client profile into versions directory
  async installNeoForgeProfile(gameVersion, neoforgeVersion = null, javaExec = null) {
    try {
      let nfVer = neoforgeVersion;
      if (!nfVer || nfVer === 'latest' || nfVer === 'recommended') {
        const list = await this.getNeoForgeLoaders(gameVersion);
        if (list.length === 0) throw new Error(`No NeoForge build available for MC ${gameVersion}`);
        nfVer = list[0];
      }

      const profileId = `neoforge-${nfVer}`;
      const existingJson = path.join(this.gameDir, 'versions', profileId, `${profileId}.json`);
      if (fs.existsSync(existingJson)) {
        return { success: true, versionId: profileId, gameVersion, loaderVersion: nfVer };
      }

      const installerDir = path.join(this.gameDir, 'neoforge_installers');
      if (!fs.existsSync(installerDir)) fs.mkdirSync(installerDir, { recursive: true });
      const installerName = `neoforge-${nfVer}-installer.jar`;
      const installerPath = path.join(installerDir, installerName);
      if (!fs.existsSync(installerPath) || fs.statSync(installerPath).size < 10000) {
        const url = `https://maven.neoforged.net/releases/net/neoforged/neoforge/${nfVer}/${installerName}`;
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 45000 });
        fs.writeFileSync(installerPath, Buffer.from(resp.data));
      }

      // Run official NeoForge client installer if launcher profiles json doesn't exist yet
      const profilesJson = path.join(this.gameDir, 'launcher_profiles.json');
      if (!fs.existsSync(profilesJson)) {
        fs.writeFileSync(profilesJson, JSON.stringify({ profiles: {} }, null, 2));
      }
      const { execFileSync } = require('child_process');
      const { pickBestJavaForMC } = require('./java_detector');
      const javaBin = javaExec || pickBestJavaForMC(gameVersion)?.java?.path || 'java';
      execFileSync(javaBin, ['-jar', installerPath, '--installClient', this.gameDir], {
        timeout: 180000,
        stdio: 'pipe'
      });

      return {
        success: true,
        versionId: profileId,
        gameVersion,
        loaderVersion: nfVer,
        installerPath
      };
    } catch (err) {
      throw new Error(`Failed to install NeoForge for MC ${gameVersion}: ${err.message}`);
    }
  }
}

module.exports = {
  VersionManager
};
