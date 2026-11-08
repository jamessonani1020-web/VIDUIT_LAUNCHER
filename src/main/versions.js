// Versions & Modloader Engine (Mojang, Fabric, Quilt, NeoForge, Forge)
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const MOJANG_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const FABRIC_META_URL = 'https://meta.fabricmc.net/v2';
const QUILT_META_URL = 'https://meta.quiltmc.org/v3';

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

      // Bundled local fallback
      const bundledCache = path.join(__dirname, '..', '..', 'versions_cache.json');
      if (fs.existsSync(bundledCache)) {
        try {
          const fallback = JSON.parse(fs.readFileSync(bundledCache, 'utf8'));
          this.cachedManifest = fallback;
          return fallback;
        } catch (_) {}
      }

      // Hardcoded offline safe fallback
      return {
        latest: { release: '1.21.11', snapshot: '26.4-snapshot-7' },
        versions: [
          { id: '1.21.11', type: 'release' },
          { id: '1.21.4', type: 'release' },
          { id: '1.21.1', type: 'release' },
          { id: '1.20.4', type: 'release' },
          { id: '1.20.1', type: 'release' },
          { id: '1.19.4', type: 'release' },
          { id: '1.18.2', type: 'release' },
          { id: '1.16.5', type: 'release' },
          { id: '1.12.2', type: 'release' },
          { id: '1.8.9', type: 'release' },
          { id: '1.7.10', type: 'release' }
        ]
      };
    }
  }

  // Scan locally installed custom or downloaded versions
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
            list.push({
              id: data.id || dirName,
              type: data.type || 'custom',
              isLocal: true,
              releaseTime: data.releaseTime || null,
              inheritsFrom: data.inheritsFrom || null
            });
          } catch (e) {
            list.push({ id: dirName, type: 'custom', isLocal: true });
          }
        }
      }
    } catch (e) {
      console.error('Error scanning local versions:', e);
    }
    return list;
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
      if (!lVersion) {
        const loaders = await this.getFabricLoaders(gameVersion);
        if (loaders.length === 0) throw new Error(`No Fabric loader found for MC ${gameVersion}`);
        lVersion = loaders[0].loaderVersion; // Latest
      }

      const profileUrl = `${FABRIC_META_URL}/versions/loader/${gameVersion}/${lVersion}/profile/json`;
      const resp = await axios.get(profileUrl, { timeout: 8000 });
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
      if (!lVersion) {
        const loaders = await this.getQuiltLoaders(gameVersion);
        if (loaders.length === 0) throw new Error(`No Quilt loader found for MC ${gameVersion}`);
        lVersion = loaders[0].loaderVersion;
      }

      const profileUrl = `${QUILT_META_URL}/versions/loader/${gameVersion}/${lVersion}/profile/json`;
      const resp = await axios.get(profileUrl, { timeout: 8000 });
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
}

module.exports = {
  VersionManager
};
