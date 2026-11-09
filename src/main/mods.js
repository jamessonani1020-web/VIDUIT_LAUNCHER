// Modrinth Integration Engine: Mod Browser, 1-Click Mod Downloader, & FPS Modpack Installer
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const MODRINTH_API = 'https://api.modrinth.com/v2';
const USER_AGENT = 'ViduitLabs/VIDUIT-Launcher/1.0.0 (https://github.com/viduitlabsin-futurelabs/VIDUIT_LAUNCHER)';

class ModManager {
  constructor(gameDir) {
    this.gameDir = gameDir;
    this.modsDir = path.join(gameDir, 'mods');
    this.ensureModsDir();
  }

  ensureModsDir() {
    if (!fs.existsSync(this.modsDir)) {
      fs.mkdirSync(this.modsDir, { recursive: true });
    }
  }

  // Search Modrinth mods, modpacks, resource packs, shaders, datapacks
  async searchMods(options = {}) {
    const {
      query = '',
      projectType = 'mod', // 'mod' | 'modpack' | 'resourcepack' | 'shader' | 'datapack'
      version = null,
      loader = null,
      category = null,
      limit = 24,
      offset = 0,
      sortBy = 'downloads' // 'relevance' | 'downloads' | 'follows' | 'newest' | 'updated'
    } = options;

    const facets = [[`project_type:${projectType}`]];

    if (loader && (projectType === 'mod' || projectType === 'modpack')) {
      facets.push([`categories:${loader.toLowerCase()}`]);
    }
    if (version) {
      facets.push([`versions:${version}`]);
    }
    if (category) {
      facets.push([`categories:${category.toLowerCase()}`]);
    }

    try {
      const resp = await axios.get(`${MODRINTH_API}/search`, {
        headers: { 'User-Agent': USER_AGENT },
        params: {
          query,
          facets: JSON.stringify(facets),
          index: sortBy,
          limit,
          offset
        },
        timeout: 10000
      });

      let rawHits = resp.data.hits || [];
      if (rawHits.length === 0 && (version || loader)) {
        try {
          const fallbackFacets = [[`project_type:${projectType}`]];
          if (loader && (projectType === 'mod' || projectType === 'modpack')) {
            fallbackFacets.push([`categories:${loader.toLowerCase()}`]);
          }
          const fbResp = await axios.get(`${MODRINTH_API}/search`, {
            headers: { 'User-Agent': USER_AGENT },
            params: {
              query,
              facets: JSON.stringify(fallbackFacets),
              index: sortBy,
              limit,
              offset
            },
            timeout: 10000
          });
          if (fbResp.data?.hits?.length > 0) {
            rawHits = fbResp.data.hits;
          }
        } catch (fbErr) {
          console.warn('Fallback search notice:', fbErr.message);
        }
      }

      return {
        hits: rawHits.map((hit) => ({
          id: hit.project_id,
          slug: hit.slug,
          title: hit.title,
          description: hit.description,
          categories: hit.categories,
          projectType: hit.project_type,
          clientSide: hit.client_side,
          serverSide: hit.server_side,
          downloads: hit.downloads,
          iconUrl: hit.icon_url,
          author: hit.author,
          versions: hit.versions,
          latestVersion: hit.latest_version,
          game_versions: hit.game_versions || [],
          loaders: hit.loaders || []
        })),
        totalHits: resp.data.total_hits,
        offset: resp.data.offset,
        limit: resp.data.limit
      };
    } catch (err) {
      console.error('Modrinth search error:', err.message);
      return { hits: [], totalHits: 0, offset: 0, limit };
    }
  }

  // Get live versions for a specific project from Modrinth
  async getProjectVersions(slugOrId) {
    try {
      const resp = await axios.get(`${MODRINTH_API}/project/${slugOrId}/version`, {
        headers: { 'User-Agent': USER_AGENT },
        timeout: 8000
      });
      return resp.data || [];
    } catch (err) {
      console.warn('Error fetching project versions for', slugOrId, err.message);
      return [];
    }
  }

  // Get project details
  async getProjectDetails(slugOrId) {
    try {
      const resp = await axios.get(`${MODRINTH_API}/project/${slugOrId}`, {
        headers: { 'User-Agent': USER_AGENT },
        timeout: 6000
      });
      return resp.data;
    } catch (err) {
      console.error('Error fetching project details:', err.message);
      return null;
    }
  }

  // Smart version candidate resolver for sub-patches and minor releases
  getVersionCandidates(ver) {
    if (!ver) return null;
    const candidates = [ver];
    if (ver === '1.21.11') {
      candidates.push('1.21.10', '1.21.9', '1.21.8', '1.21.7', '1.21.6', '1.21.5', '1.21.4', '1.21.3', '1.21.2', '1.21.1', '1.21');
    } else if (ver.startsWith('1.21')) {
      candidates.push('1.21.11', '1.21.10', '1.21.9', '1.21.8', '1.21.7', '1.21.6', '1.21.5', '1.21.4', '1.21.3', '1.21.2', '1.21.1', '1.21');
    } else if (ver.startsWith('1.20')) {
      candidates.push('1.20.6', '1.20.5', '1.20.4', '1.20.3', '1.20.2', '1.20.1', '1.20');
    } else if (ver.startsWith('1.19')) {
      candidates.push('1.19.4', '1.19.3', '1.19.2', '1.19.1', '1.19');
    } else if (ver.startsWith('1.16')) {
      candidates.push('1.16.5', '1.16.4', '1.16.3', '1.16.2', '1.16.1', '1.16');
    }
    return Array.from(new Set(candidates));
  }

  // Download mod / resource pack / shader / datapack / modpack directly into the appropriate folder
  async installMod(slugOrId, gameVersion = null, loader = null, onProgress = null, projectType = 'mod') {
    let targetFolder = this.modsDir;
    if (projectType === 'resourcepack') {
      targetFolder = path.join(this.gameDir, 'resourcepacks');
    } else if (projectType === 'shader') {
      targetFolder = path.join(this.gameDir, 'shaderpacks');
    } else if (projectType === 'datapack') {
      targetFolder = path.join(this.gameDir, 'datapacks');
    } else if (projectType === 'modpack') {
      targetFolder = path.join(this.gameDir, 'modpacks');
    }

    if (!fs.existsSync(targetFolder)) {
      fs.mkdirSync(targetFolder, { recursive: true });
    }

    try {
      // 1. Fetch available versions for this project with smart compatibility
      const candidates = this.getVersionCandidates(gameVersion);
      const params = {};
      if (candidates && candidates.length > 0) {
        params.game_versions = JSON.stringify(candidates);
      }
      if (loader && (projectType === 'mod' || projectType === 'modpack')) {
        params.loaders = JSON.stringify([loader.toLowerCase()]);
      }

      let versionsResp;
      try {
        versionsResp = await axios.get(`${MODRINTH_API}/project/${slugOrId}/version`, {
          headers: { 'User-Agent': USER_AGENT },
          params,
          timeout: 8000
        });
      } catch (e) {
        // Fallback without version filters
        versionsResp = await axios.get(`${MODRINTH_API}/project/${slugOrId}/version`, {
          headers: { 'User-Agent': USER_AGENT },
          timeout: 8000
        });
      }

      let versions = versionsResp.data;
      if (!versions || versions.length === 0) {
        // Fallback search without filters
        const fallbackResp = await axios.get(`${MODRINTH_API}/project/${slugOrId}/version`, {
          headers: { 'User-Agent': USER_AGENT },
          timeout: 8000
        });
        versions = fallbackResp.data;
      }

      if (!versions || versions.length === 0) {
        throw new Error(`No compatible release found for ${slugOrId} on ${gameVersion || 'latest'}`);
      }

      // Pick latest compatible version
      const selectedVersion = versions[0];
      const primaryFile = selectedVersion.files.find((f) => f.primary) || selectedVersion.files[0];
      if (!primaryFile) {
        throw new Error(`No downloadable file found in version ${selectedVersion.name}`);
      }

      const destPath = path.join(targetFolder, primaryFile.filename);

      // Download file with progress tracking
      const downloadResp = await axios.get(primaryFile.url, {
        headers: { 'User-Agent': USER_AGENT },
        responseType: 'stream',
        timeout: 45000
      });

      const totalBytes = parseInt(primaryFile.size || downloadResp.headers['content-length'] || '0', 10);
      let downloadedBytes = 0;

      const writer = fs.createWriteStream(destPath);

      downloadResp.data.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        if (onProgress && totalBytes > 0) {
          onProgress({
            mod: slugOrId,
            filename: primaryFile.filename,
            percent: Math.round((downloadedBytes / totalBytes) * 100),
            downloadedBytes,
            totalBytes
          });
        }
      });

      await new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
        downloadResp.data.pipe(writer);
      });

      return {
        success: true,
        filename: primaryFile.filename,
        path: destPath,
        version: selectedVersion.version_number,
        projectType
      };
    } catch (err) {
      throw new Error(`Failed to install ${slugOrId}: ${err.message}`);
    }
  }

  // 1-Click Install of the Apex FPS Booster Pack (Loader aware)
  async installFPSBoosterPack(gameVersion, loader = 'fabric', onProgress = null) {
    const isForge = loader === 'forge' || loader === 'neoforge';
    const boosterSlugs = isForge
      ? ['embeddium', 'ferrite-core', 'immediatelyfast', 'entityculling', 'betterf3']
      : ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'immediatelyfast', 'entityculling', 'evergreenhud'];

    const results = [];
    for (let i = 0; i < boosterSlugs.length; i++) {
      const slug = boosterSlugs[i];
      if (onProgress) {
        onProgress({
          index: i + 1,
          total: boosterSlugs.length,
          slug,
          status: 'installing',
          percent: Math.round(((i) / boosterSlugs.length) * 100)
        });
      }

      try {
        const res = await this.installMod(slug, gameVersion, loader);
        results.push({ slug, success: true, file: res.filename });
      } catch (e) {
        console.warn(`Booster mod ${slug} install notice:`, e.message);
        results.push({ slug, success: false, error: e.message });
      }
    }

    if (onProgress) {
      onProgress({
        index: boosterSlugs.length,
        total: boosterSlugs.length,
        status: 'done',
        percent: 100
      });
    }

    return results;
  }

  // List locally installed mods
  getInstalledMods() {
    this.ensureModsDir();
    try {
      const files = fs.readdirSync(this.modsDir);
      return files
        .filter((f) => f.endsWith('.jar') || f.endsWith('.jar.disabled'))
        .map((filename) => {
          const fullPath = path.join(this.modsDir, filename);
          const stats = fs.statSync(fullPath);
          const isEnabled = filename.endsWith('.jar');
          return {
            filename,
            displayName: filename.replace(/\.jar(\.disabled)?$/, ''),
            isEnabled,
            sizeBytes: stats.size,
            sizeFormatted: (stats.size / (1024 * 1024)).toFixed(2) + ' MB',
            modifiedAt: stats.mtime
          };
        });
    } catch (err) {
      console.error('Error reading mods directory:', err);
      return [];
    }
  }

  toggleMod(filename) {
    this.ensureModsDir();
    const safeName = path.basename(filename || '');
    if (!safeName) return false;
    const currentPath = path.join(this.modsDir, safeName);
    if (!fs.existsSync(currentPath)) return false;

    let targetPath;
    if (safeName.endsWith('.jar')) {
      targetPath = path.join(this.modsDir, safeName + '.disabled');
    } else if (safeName.endsWith('.disabled')) {
      targetPath = path.join(this.modsDir, safeName.replace(/\.disabled$/, ''));
    } else {
      return false;
    }

    fs.renameSync(currentPath, targetPath);
    return true;
  }

  deleteMod(filename) {
    this.ensureModsDir();
    const safeName = path.basename(filename || '');
    if (!safeName) return false;
    const target = path.join(this.modsDir, safeName);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
      return true;
    }
    return false;
  }
}

module.exports = {
  ModManager
};
