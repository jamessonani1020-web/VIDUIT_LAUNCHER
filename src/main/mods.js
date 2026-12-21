// Modrinth Integration Engine: Mod Browser, 1-Click Mod Downloader, Modpack Installer, & FPS Suite
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const AdmZip = require('adm-zip');

const MODRINTH_API = 'https://api.modrinth.com/v2';
const USER_AGENT = 'ViduitLabs/VIDUIT-Launcher/1.1.0 (https://github.com/viduitlabsin-futurelabs/VIDUIT_LAUNCHER)';

const MOD_ID_TO_MODRINTH_SLUG = {
  oneconfigv1: 'oneconfig',
  oneconfig: 'oneconfig',
  polycompose: 'polycompose',
  'fabric-language-kotlin': 'fabric-language-kotlin',
  'fabric-api': 'fabric-api',
  fabric: 'fabric-api',
  'cloth-config': 'cloth-config',
  'cloth-config2': 'cloth-config',
  cloth_config: 'cloth-config',
  sodium: 'sodium',
  'sodium-extra': 'sodium-extra',
  lithium: 'lithium',
  ferritecore: 'ferrite-core',
  immediatelyfast: 'immediatelyfast',
  entityculling: 'entityculling',
  yet_another_config_lib_v3: 'yacl',
  architectury: 'architectury-api',
  forgeconfigapiport: 'forge-config-api-port',
  embeddium: 'embeddium',
  betterf3: 'betterf3',
  'armor-hud': 'armor-hud',
  armorhud: 'armor-hud',
  evergreenhud: 'evergreenhud'
};

class ModManager {
  constructor(gameDir) {
    this.gameDir = gameDir;
    this.modsDir = path.join(gameDir, 'mods');
    this.ensureModsDir(this.modsDir);
  }

  ensureModsDir(dir = this.modsDir) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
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
      sortBy = 'downloads'
    } = options;

    const facets = [[`project_type:${projectType}`]];

    if (loader && (projectType === 'mod' || projectType === 'modpack')) {
      facets.push([`categories:${loader.toLowerCase()}`]);
    }
    if (version && version !== 'all') {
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
        timeout: 12000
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
            timeout: 12000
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
        timeout: 10000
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
        timeout: 8000
      });
      return resp.data;
    } catch (err) {
      console.error('Error fetching project details:', err.message);
      return null;
    }
  }

  // Extract mod id, version, minecraft constraint, depends, and nested JIJ jar IDs from a mod .jar
  readModJarMetadata(jarPath) {
    const meta = {
      id: null,
      version: null,
      depends: {},
      provides: [],
      nestedIds: [],
      loaderType: null
    };
    try {
      const zip = new AdmZip(jarPath);
      const fabEntry = zip.getEntry('fabric.mod.json');
      if (fabEntry) {
        const j = JSON.parse(fabEntry.getData().toString('utf8'));
        meta.loaderType = 'fabric';
        meta.id = j.id || null;
        meta.version = j.version || null;
        meta.depends = (j.depends && typeof j.depends === 'object') ? j.depends : {};
        meta.provides = Array.isArray(j.provides) ? j.provides : [];
        if (Array.isArray(j.jars)) {
          for (const nestedRef of j.jars) {
            if (!nestedRef?.file) continue;
            const nestedEntry = zip.getEntry(nestedRef.file);
            if (!nestedEntry) continue;
            try {
              const nZip = new AdmZip(nestedEntry.getData());
              const nFab = nZip.getEntry('fabric.mod.json');
              if (nFab) {
                const nj = JSON.parse(nFab.getData().toString('utf8'));
                if (nj.id) meta.nestedIds.push({ id: nj.id, version: nj.version || '0.0.0' });
                if (Array.isArray(nj.provides)) {
                  nj.provides.forEach((p) => meta.nestedIds.push({ id: p, version: nj.version || '0.0.0' }));
                }
              }
            } catch (_) {}
          }
        }
        return meta;
      }

      const quiltEntry = zip.getEntry('quilt.mod.json');
      if (quiltEntry) {
        const q = JSON.parse(quiltEntry.getData().toString('utf8'));
        const ql = q.quilt_loader || {};
        meta.loaderType = 'quilt';
        meta.id = ql.id || null;
        meta.version = ql.version || null;
        if (Array.isArray(ql.provides)) {
          meta.provides = ql.provides.map((p) => (typeof p === 'string' ? p : p.id)).filter(Boolean);
        }
        return meta;
      }

      const neoforgeToml = zip.getEntry('META-INF/neoforge.mods.toml') || zip.getEntry('META-INF/mods.toml');
      if (neoforgeToml) {
        const txt = neoforgeToml.getData().toString('utf8');
        const modIdM = txt.match(/modId\s*=\s*["']([^"']+)["']/);
        const verM = txt.match(/version\s*=\s*["']([^"']+)["']/);
        meta.loaderType = 'forge';
        meta.id = modIdM ? modIdM[1] : null;
        meta.version = verM ? verM[1] : null;
      }
    } catch (_) {}
    return meta;
  }

  // Strip Modrinth mc-prefix wrappers like "mc1.21.11-0.8.15-beta.2+fabric" -> "0.8.15-beta.2"
  normalizeSemverString(ver) {
    if (!ver) return '';
    let s = String(ver).trim();
    s = s.replace(/^mc\d+(?:\.\d+){1,2}[-_+]/i, '');
    s = s.replace(/^v(?=\d)/i, '');
    s = s.replace(/\+(?:mc|fabric|quilt|forge|neoforge)[^]*$/i, '');
    return s;
  }

  // Normalize Fabric/Semver comparison against a target Minecraft, Fabric Loader, or Mod version
  matchesFabricVersionConstraint(actualVer, constraint) {
    if (!actualVer || !constraint) return true;
    const constraints = Array.isArray(constraint) ? constraint : [constraint];
    const normalizedFull = this.normalizeSemverString(actualVer);
    const cleanActual = normalizedFull.replace(/\+.*$/, '');

    const parseParts = (raw) => {
      const norm = this.normalizeSemverString(raw);
      const m = norm.match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/);
      if (!m) return null;
      return {
        nums: [parseInt(m[1], 10) || 0, parseInt(m[2] || '0', 10) || 0, parseInt(m[3] || '0', 10) || 0],
        pre: m[4] ? m[4].toLowerCase() : ''
      };
    };

    const cmp = (a, b) => {
      for (let i = 0; i < 3; i++) {
        if ((a.nums[i] || 0) !== (b.nums[i] || 0)) return (a.nums[i] || 0) - (b.nums[i] || 0);
      }
      if (a.pre === b.pre) return 0;
      if (!a.pre && b.pre) return 1;  // release > pre-release
      if (a.pre && !b.pre) return -1; // pre-release < release
      return a.pre.localeCompare(b.pre, undefined, { numeric: true });
    };

    const aParts = parseParts(actualVer);
    if (!aParts) return true;

    const testSingle = (rawRule) => {
      const rules = String(rawRule).trim().split(/\s+/).filter(Boolean);
      for (const r of rules) {
        if (r === '*') continue;
        if (r.startsWith('>=')) {
          const b = parseParts(r.slice(2));
          if (b && cmp(aParts, b) < 0) return false;
        } else if (r.startsWith('<=')) {
          const b = parseParts(r.slice(2));
          if (b && cmp(aParts, b) > 0) return false;
        } else if (r.startsWith('>')) {
          const b = parseParts(r.slice(1));
          if (b && cmp(aParts, b) <= 0) return false;
        } else if (r.startsWith('<')) {
          const b = parseParts(r.slice(1));
          if (b && cmp(aParts, b) >= 0) return false;
        } else if (r.startsWith('^')) {
          const b = parseParts(r.slice(1));
          if (b && (aParts.nums[0] !== b.nums[0] || cmp(aParts, b) < 0)) return false;
        } else if (r.startsWith('~')) {
          const b = parseParts(r.slice(1));
          if (b && (aParts.nums[0] !== b.nums[0] || aParts.nums[1] !== b.nums[1] || cmp(aParts, b) < 0)) return false;
        } else if (r.startsWith('=')) {
          const b = parseParts(r.slice(1));
          if (b && cmp(aParts, b) !== 0) return false;
        } else {
          if (r.endsWith('.x')) {
            const prefix = r.slice(0, -2);
            if (!cleanActual.startsWith(prefix)) return false;
          } else {
            const b = parseParts(r);
            if (b && cmp(aParts, b) !== 0) return false;
          }
        }
      }
      return true;
    };

    return constraints.some((c) => testSingle(c));
  }

  // Safe version candidates (exact first; never mix breaking 1.21.1 mods into 1.21.11!)
  getVersionCandidates(ver, projectType = 'mod') {
    if (!ver) return null;
    if (projectType === 'mod') {
      return [ver];
    }
    const candidates = [ver];
    if (ver.startsWith('1.21')) {
      candidates.push('1.21.11', '1.21.10', '1.21.8', '1.21.4', '1.21.1', '1.21');
    } else if (ver.startsWith('1.20')) {
      candidates.push('1.20.6', '1.20.4', '1.20.1', '1.20');
    } else if (ver.startsWith('1.19')) {
      candidates.push('1.19.4', '1.19.2', '1.19');
    } else if (ver.startsWith('1.16')) {
      candidates.push('1.16.5', '1.16.4', '1.16');
    }
    return Array.from(new Set(candidates));
  }

  async downloadFileToPath(url, destPath, expectedSize = 0, onProgress = null, modLabel = '') {
    const dir = path.dirname(destPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const downloadResp = await axios.get(url, {
      headers: { 'User-Agent': USER_AGENT },
      responseType: 'stream',
      maxRedirects: 10,
      timeout: 60000
    });

    const totalBytes = parseInt(expectedSize || downloadResp.headers['content-length'] || '0', 10);
    let downloadedBytes = 0;

    return new Promise((resolve, reject) => {
      const writer = fs.createWriteStream(destPath);
      let settled = false;
      const fail = (err) => {
        if (settled) return;
        settled = true;
        try { writer.close(); } catch (_) {}
        try { if (fs.existsSync(destPath)) fs.unlinkSync(destPath); } catch (_) {}
        reject(err);
      };

      downloadResp.data.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        if (onProgress && totalBytes > 0) {
          onProgress({
            mod: modLabel,
            filename: path.basename(destPath),
            percent: Math.min(100, Math.round((downloadedBytes / totalBytes) * 100)),
            downloadedBytes,
            totalBytes
          });
        }
      });

      downloadResp.data.on('error', fail);
      writer.on('error', fail);
      writer.on('finish', () => {
        if (settled) return;
        settled = true;
        resolve({ destPath, bytes: downloadedBytes });
      });

      downloadResp.data.pipe(writer);
    });
  }

  // Pick the best release version from a Modrinth version list (release > beta > alpha)
  pickBestModrinthVersion(versions, gameVersion = null) {
    if (!Array.isArray(versions) || versions.length === 0) return null;
    const exactList = gameVersion
      ? versions.filter((v) => Array.isArray(v.game_versions) && v.game_versions.includes(gameVersion))
      : versions;
    const pool = exactList.length > 0 ? exactList : versions;

    return (
      pool.find((v) => v.version_type === 'release') ||
      pool.find((v) => v.version_type === 'beta') ||
      pool[0]
    );
  }

  // Remove older/duplicate jars sharing the same mod ID inside targetFolder
  removeDuplicateModJars(targetFolder, modId, keepFilename) {
    if (!modId || !fs.existsSync(targetFolder)) return;
    try {
      const files = fs.readdirSync(targetFolder);
      for (const f of files) {
        if (f === keepFilename) continue;
        if (!f.endsWith('.jar') && !f.endsWith('.jar.disabled')) continue;
        const full = path.join(targetFolder, f);
        const meta = this.readModJarMetadata(full);
        if (meta.id && meta.id.toLowerCase() === modId.toLowerCase()) {
          try { fs.unlinkSync(full); } catch (_) {}
        }
      }
    } catch (_) {}
  }

  // Download mod / resource pack / shader / datapack / modpack + resolve all required dependencies cleanly
  async installMod(slugOrId, gameVersion = null, loader = null, onProgress = null, projectType = 'mod', customGameDir = null, options = {}) {
    const {
      strictVersionMatch = false,
      pinnedVersionId = null,
      visited = new Set(),
      depth = 0
    } = options;

    const visitKey = `${String(slugOrId).toLowerCase()}@${pinnedVersionId || gameVersion || 'any'}`;
    if (visited.has(visitKey) || depth > 4) {
      return { success: true, skipped: true };
    }
    visited.add(visitKey);

    const baseDir = customGameDir || this.gameDir;
    let targetFolder = path.join(baseDir, 'mods');
    if (projectType === 'resourcepack') {
      targetFolder = path.join(baseDir, 'resourcepacks');
    } else if (projectType === 'shader') {
      targetFolder = path.join(baseDir, 'shaderpacks');
    } else if (projectType === 'datapack') {
      targetFolder = path.join(baseDir, 'datapacks');
    } else if (projectType === 'modpack') {
      targetFolder = path.join(this.gameDir, 'modpacks');
    }

    if (!fs.existsSync(targetFolder)) {
      fs.mkdirSync(targetFolder, { recursive: true });
    }

    try {
      let selectedVersion = null;

      if (pinnedVersionId) {
        const verResp = await axios.get(`${MODRINTH_API}/version/${pinnedVersionId}`, {
          headers: { 'User-Agent': USER_AGENT },
          timeout: 10000
        });
        selectedVersion = verResp.data;
      } else {
        const candidates = this.getVersionCandidates(gameVersion, projectType);
        const params = {};
        if (candidates && candidates.length > 0) {
          params.game_versions = JSON.stringify(candidates);
        }
        if (loader && (projectType === 'mod' || projectType === 'modpack') && loader !== 'vanilla') {
          params.loaders = JSON.stringify([loader.toLowerCase()]);
        }

        let versions = [];
        try {
          const versionsResp = await axios.get(`${MODRINTH_API}/project/${slugOrId}/version`, {
            headers: { 'User-Agent': USER_AGENT },
            params,
            timeout: 10000
          });
          versions = versionsResp.data || [];
        } catch (_) {
          versions = [];
        }

        if (versions.length === 0 && strictVersionMatch && projectType === 'mod') {
          throw new Error(`No ${loader || ''} build of ${slugOrId} available for Minecraft ${gameVersion}`);
        }

        if (versions.length === 0 && projectType !== 'mod') {
          // For shaders/resourcepacks/datapacks, drop strict gameVersion constraint gracefully
          const fallbackParams = {};
          if (loader && projectType === 'modpack' && loader !== 'vanilla') {
            fallbackParams.loaders = JSON.stringify([loader.toLowerCase()]);
          }
          const fbResp = await axios.get(`${MODRINTH_API}/project/${slugOrId}/version`, {
            headers: { 'User-Agent': USER_AGENT },
            params: fallbackParams,
            timeout: 10000
          });
          versions = fbResp.data || [];
        }

        if (!versions || versions.length === 0) {
          throw new Error(`No compatible release found for ${slugOrId} on ${gameVersion || 'latest'}`);
        }

        selectedVersion = this.pickBestModrinthVersion(versions, gameVersion);
      }

      if (!selectedVersion || !Array.isArray(selectedVersion.files) || selectedVersion.files.length === 0) {
        throw new Error(`No downloadable file found for ${slugOrId}`);
      }

      const primaryFile = selectedVersion.files.find((f) => f.primary) || selectedVersion.files[0];
      if (!primaryFile) {
        throw new Error(`No downloadable file found in version ${selectedVersion.name}`);
      }

      const destPath = path.join(targetFolder, primaryFile.filename);
      await this.downloadFileToPath(primaryFile.url, destPath, primaryFile.size, onProgress, slugOrId);

      // Deduplicate any older/conflicting jars sharing this mod's ID
      if (projectType === 'mod' && primaryFile.filename.endsWith('.jar')) {
        const downloadedMeta = this.readModJarMetadata(destPath);
        if (downloadedMeta.id) {
          this.removeDuplicateModJars(targetFolder, downloadedMeta.id, primaryFile.filename);
        }
      }

      // Recursively install ALL required Modrinth dependencies (e.g. oneconfig, polycompose, pinned sodium version)
      if (projectType === 'mod' && Array.isArray(selectedVersion.dependencies)) {
        const reqDeps = selectedVersion.dependencies.filter((d) => d.dependency_type === 'required');
        for (const dep of reqDeps) {
          try {
            if (dep.version_id) {
              await this.installMod(dep.project_id || dep.version_id, gameVersion, loader, null, 'mod', customGameDir, {
                strictVersionMatch: true,
                pinnedVersionId: dep.version_id,
                visited,
                depth: depth + 1
              });
            } else if (dep.project_id) {
              await this.installMod(dep.project_id, gameVersion, loader, null, 'mod', customGameDir, {
                strictVersionMatch: true,
                visited,
                depth: depth + 1
              });
            }
          } catch (depErr) {
            console.warn(`Dependency install notice (${slugOrId} -> ${dep.project_id || dep.version_id}):`, depErr.message);
          }
        }
      }

      // If this is a .mrpack modpack, extract and set up an actual playable separate instance!
      let installedInstance = null;
      if (projectType === 'modpack' && primaryFile.filename.toLowerCase().endsWith('.mrpack')) {
        installedInstance = await this.installMrpackFile(destPath, onProgress);
      }

      return {
        success: true,
        filename: primaryFile.filename,
        path: destPath,
        version: selectedVersion.version_number,
        projectType,
        installedInstance
      };
    } catch (err) {
      throw new Error(`Failed to install ${slugOrId}: ${err.message}`);
    }
  }

  // Extract a .mrpack (Modrinth modpack) into a standalone playable separate instance
  async installMrpackFile(mrpackPath, onProgress = null) {
    const zip = new AdmZip(mrpackPath);
    const indexEntry = zip.getEntry('modrinth.index.json');
    if (!indexEntry) {
      throw new Error('Invalid .mrpack archive: modrinth.index.json missing.');
    }

    const indexData = JSON.parse(indexEntry.getData().toString('utf8'));
    const packName = indexData.name || path.basename(mrpackPath, path.extname(mrpackPath));
    const slugDirName = packName.replace(/[^a-zA-Z0-9_\-]/g, '_').replace(/_+/g, '_').slice(0, 40) || `modpack_${Date.now()}`;
    const instanceDir = path.join(this.gameDir, 'instances', slugDirName);

    if (!fs.existsSync(instanceDir)) fs.mkdirSync(instanceDir, { recursive: true });

    // 1. Extract overrides & client-overrides into instanceDir
    const entries = zip.getEntries();
    for (const entry of entries) {
      if (entry.isDirectory) continue;
      let rel = null;
      if (entry.entryName.startsWith('overrides/')) {
        rel = entry.entryName.slice('overrides/'.length);
      } else if (entry.entryName.startsWith('client-overrides/')) {
        rel = entry.entryName.slice('client-overrides/'.length);
      }
      if (rel) {
        const outFile = path.join(instanceDir, rel);
        const outParent = path.dirname(outFile);
        if (!fs.existsSync(outParent)) fs.mkdirSync(outParent, { recursive: true });
        fs.writeFileSync(outFile, entry.getData());
      }
    }

    // 2. Download all client files from modrinth.index.json
    const files = (indexData.files || []).filter((f) => !f.env || f.env.client !== 'unsupported');
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const relPath = f.path;
      const dlUrl = Array.isArray(f.downloads) ? f.downloads[0] : null;
      if (!relPath || !dlUrl) continue;

      const destFile = path.join(instanceDir, relPath);
      if (onProgress) {
        onProgress({
          mod: packName,
          filename: path.basename(relPath),
          percent: Math.round(((i + 1) / Math.max(1, files.length)) * 100)
        });
      }
      if (!fs.existsSync(destFile) || fs.statSync(destFile).size === 0) {
        try {
          await this.downloadFileToPath(dlUrl, destFile, f.fileSize || 0);
        } catch (dlErr) {
          console.warn(`Notice downloading modpack file ${relPath}:`, dlErr.message);
        }
      }
    }

    // 3. Resolve loader & version metadata
    const deps = indexData.dependencies || {};
    const mcVer = deps.minecraft || '1.21.1';
    let loader = 'vanilla';
    let loaderVer = 'none';
    if (deps['fabric-loader']) {
      loader = 'fabric';
      loaderVer = deps['fabric-loader'];
    } else if (deps['quilt-loader']) {
      loader = 'quilt';
      loaderVer = deps['quilt-loader'];
    } else if (deps['neoforge']) {
      loader = 'neoforge';
      loaderVer = deps['neoforge'];
    } else if (deps['forge']) {
      loader = 'forge';
      loaderVer = deps['forge'];
    }

    return {
      id: `modpack_${slugDirName}_${Date.now()}`,
      name: packName,
      version: mcVer,
      loader,
      loaderVersion: loaderVer,
      displayName: loader === 'vanilla' ? mcVer : `${loader}-loader-${loaderVer}-${mcVer}`,
      useSeparateDir: true,
      gameDir: instanceDir
    };
  }

  // 1-Click Install of the Apex FPS Booster Pack (Loader & Instance aware)
  async installFPSBoosterPack(gameVersion, loader = 'fabric', onProgress = null, customGameDir = null) {
    const isForge = loader === 'forge' || loader === 'neoforge';
    const boosterSlugs = isForge
      ? ['embeddium', 'ferrite-core', 'immediatelyfast', 'entityculling', 'betterf3']
      : ['fabric-api', 'sodium', 'sodium-extra', 'lithium', 'ferrite-core', 'immediatelyfast', 'entityculling', 'evergreenhud', 'armor-hud', 'betterf3'];

    const results = [];
    for (let i = 0; i < boosterSlugs.length; i++) {
      const slug = boosterSlugs[i];
      if (onProgress) {
        onProgress({
          index: i + 1,
          total: boosterSlugs.length,
          slug,
          filename: slug,
          status: 'installing',
          percent: Math.round(((i) / boosterSlugs.length) * 100)
        });
      }

      try {
        const res = await this.installMod(slug, gameVersion, loader, null, 'mod', customGameDir, {
          strictVersionMatch: true
        });
        results.push({ slug, success: true, file: res.filename });
      } catch (e) {
        console.warn(`Booster mod ${slug} skipped for MC ${gameVersion}:`, e.message);
        results.push({ slug, success: false, error: e.message });
      }
    }

    // Ensure zero conflicts / duplicates after booster installation
    await this.sanitizeModsBeforeLaunch(customGameDir || this.gameDir, gameVersion, loader);

    if (onProgress) {
      onProgress({
        index: boosterSlugs.length,
        total: boosterSlugs.length,
        filename: 'Complete',
        status: 'done',
        percent: 100
      });
    }

    return results;
  }

  // Pre-launch Mod Sanitizer & Self-Healer: fixes duplicates, wrong-MC-version jars, and missing dependencies across ALL versions
  async sanitizeModsBeforeLaunch(gameDir, gameVersion, loader = 'fabric', logFn = null, loaderVersion = null) {
    const log = (msg) => {
      if (typeof logFn === 'function') logFn(msg);
    };
    const modsDir = path.join(gameDir || this.gameDir, 'mods');
    if (!fs.existsSync(modsDir)) return { fixed: 0, disabled: [] };

    const builtInIds = new Set(['minecraft', 'java', 'fabricloader', 'fabric', 'mixinextras', 'quilt_loader', 'quilted_fabric_api', 'forge', 'neoforge']);
    const fixedSummary = { deduplicated: 0, repairedDeps: 0, disabled: [] };
    const effectiveLoader = (loader || 'fabric').toLowerCase();

    const scanEnabled = () => {
      const entries = [];
      const files = fs.readdirSync(modsDir).filter((f) => f.endsWith('.jar'));
      for (const file of files) {
        const fullPath = path.join(modsDir, file);
        const meta = this.readModJarMetadata(fullPath);
        entries.push({ file, fullPath, meta });
      }
      return entries;
    };

    // Pass 1: Deduplicate identical mod IDs & disable/upgrade wrong-Minecraft-version or wrong-loader-version jars
    let jars = scanEnabled();
    const byId = new Map();
    for (const entry of jars) {
      const id = entry.meta.id;
      if (!id) continue;

      // Check Minecraft version constraint first (e.g. sodium+mc1.21.1 inside a 1.21.11 profile)
      const mcConstraint = entry.meta.depends?.minecraft;
      const flConstraint = entry.meta.depends?.fabricloader;
      const mcBad = Boolean(gameVersion && mcConstraint && !this.matchesFabricVersionConstraint(gameVersion, mcConstraint));
      const flBad = Boolean(loaderVersion && flConstraint && !this.matchesFabricVersionConstraint(loaderVersion, flConstraint));

      if (mcBad || flBad) {
        const slug = MOD_ID_TO_MODRINTH_SLUG[id.toLowerCase()];
        if (slug && mcBad) {
          try {
            await this.installMod(slug, gameVersion, effectiveLoader, null, 'mod', gameDir, { strictVersionMatch: true });
            log(`[MOD-REPAIR] Replaced incompatible ${entry.file} with exact MC ${gameVersion} build (${slug}).`);
            fixedSummary.repairedDeps++;
            continue;
          } catch (_) {}
        }
        try {
          fs.renameSync(entry.fullPath, entry.fullPath + '.disabled');
          fixedSummary.disabled.push(entry.file);
          log(`[MOD-REPAIR] Disabled incompatible mod for MC ${gameVersion}${loaderVersion ? ' / Loader ' + loaderVersion : ''}: ${entry.file}`);
        } catch (_) {}
        continue;
      }

      const key = id.toLowerCase();
      if (!byId.has(key)) byId.set(key, []);
      byId.get(key).push(entry);
    }

    for (const [idKey, list] of byId.entries()) {
      if (list.length <= 1) continue;
      list.sort((a, b) => {
        const aExact = gameVersion && (a.file.includes(gameVersion) || (a.meta.version || '').includes(gameVersion)) ? 1 : 0;
        const bExact = gameVersion && (b.file.includes(gameVersion) || (b.meta.version || '').includes(gameVersion)) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        const aBeta = /beta|alpha/i.test(a.file) ? 0 : 1;
        const bBeta = /beta|alpha/i.test(b.file) ? 0 : 1;
        if (aBeta !== bBeta) return bBeta - aBeta;
        return fs.statSync(b.fullPath).mtimeMs - fs.statSync(a.fullPath).mtimeMs;
      });
      for (let i = 1; i < list.length; i++) {
        try {
          fs.unlinkSync(list[i].fullPath);
          fixedSummary.deduplicated++;
          log(`[MOD-DEDUP] Removed duplicate '${idKey}' jar: ${list[i].file}`);
        } catch (_) {}
      }
    }

    // Pass 2: Verify dependencies & auto-install/upgrade missing/mismatched Modrinth dependencies (runs to completion)
    for (let pass = 0; pass < 3; pass++) {
      jars = scanEnabled();
      const present = new Map();
      for (const e of jars) {
        if (e.meta.id) present.set(e.meta.id.toLowerCase(), e.meta.version || '0.0.0');
        (e.meta.provides || []).forEach((p) => present.set(p.toLowerCase(), e.meta.version || '0.0.0'));
        (e.meta.nestedIds || []).forEach((n) => {
          if (n.id) present.set(n.id.toLowerCase(), n.version || '0.0.0');
        });
      }

      let changedSomething = false;
      for (const entry of jars) {
        const deps = entry.meta.depends || {};
        let unresolvedDep = null;

        for (const [depIdRaw, constraint] of Object.entries(deps)) {
          const depId = depIdRaw.toLowerCase();
          if (builtInIds.has(depId)) continue;

          const installedVer = present.get(depId);
          const isOk = installedVer && this.matchesFabricVersionConstraint(installedVer, constraint);
          if (isOk) continue;

          // Attempt to resolve missing or version-mismatched dependency from Modrinth
          const targetSlug = MOD_ID_TO_MODRINTH_SLUG[depId];
          if (targetSlug) {
            try {
              const allVers = await this.getProjectVersions(targetSlug);
              const matchingVers = (allVers || []).filter((v) =>
                (!gameVersion || (Array.isArray(v.game_versions) && v.game_versions.includes(gameVersion))) &&
                (effectiveLoader === 'vanilla' || (Array.isArray(v.loaders) && v.loaders.includes(effectiveLoader))) &&
                this.matchesFabricVersionConstraint(v.version_number, constraint)
              );
              const picked = this.pickBestModrinthVersion(matchingVers, gameVersion);
              if (picked) {
                await this.installMod(targetSlug, gameVersion, effectiveLoader, null, 'mod', gameDir, {
                  strictVersionMatch: true,
                  pinnedVersionId: picked.id
                });
                log(`[MOD-REPAIR] Installed required dependency ${targetSlug} (${picked.version_number}) for ${entry.meta.id}.`);
                fixedSummary.repairedDeps++;
                changedSomething = true;
                continue;
              }
            } catch (_) {}
          }

          unresolvedDep = `${depIdRaw} (${Array.isArray(constraint) ? constraint.join(' || ') : constraint})`;
        }

        if (unresolvedDep && pass >= 1) {
          // Before disabling a failing beta/mismatched jar, try replacing it with the stable Modrinth release for this MC version!
          const selfSlug = entry.meta.id && MOD_ID_TO_MODRINTH_SLUG[entry.meta.id.toLowerCase()];
          let replacedWithStable = false;
          if (pass === 1 && selfSlug) {
            try {
              const allSelfVers = await this.getProjectVersions(selfSlug);
              const stableSelf = (allSelfVers || []).find((v) =>
                v.version_type === 'release' &&
                (!gameVersion || (Array.isArray(v.game_versions) && v.game_versions.includes(gameVersion))) &&
                (effectiveLoader === 'vanilla' || (Array.isArray(v.loaders) && v.loaders.includes(effectiveLoader))) &&
                v.files?.[0]?.filename !== entry.file
              );
              if (stableSelf) {
                await this.installMod(selfSlug, gameVersion, effectiveLoader, null, 'mod', gameDir, {
                  strictVersionMatch: true,
                  pinnedVersionId: stableSelf.id
                });
                log(`[MOD-REPAIR] Replaced conflicting ${entry.file} with stable release ${stableSelf.version_number} for MC ${gameVersion}.`);
                fixedSummary.repairedDeps++;
                changedSomething = true;
                replacedWithStable = true;
              }
            } catch (_) {}
          }
          if (!replacedWithStable && pass >= 2) {
            try {
              fs.renameSync(entry.fullPath, entry.fullPath + '.disabled');
              fixedSummary.disabled.push(entry.file);
              log(`[MOD-SAFEGUARD] Disabled ${entry.file} because required dependency ${unresolvedDep} could not be satisfied.`);
            } catch (_) {}
          }
        }
      }

      if (!changedSomething) break;
    }

    return fixedSummary;
  }

  // List locally installed mods in default or custom instance folder
  getInstalledMods(customGameDir = null) {
    const targetModsDir = customGameDir ? path.join(customGameDir, 'mods') : this.modsDir;
    this.ensureModsDir(targetModsDir);
    try {
      const files = fs.readdirSync(targetModsDir);
      return files
        .filter((f) => f.endsWith('.jar') || f.endsWith('.jar.disabled'))
        .map((filename) => {
          const fullPath = path.join(targetModsDir, filename);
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

  toggleMod(filename, customGameDir = null) {
    const targetModsDir = customGameDir ? path.join(customGameDir, 'mods') : this.modsDir;
    this.ensureModsDir(targetModsDir);
    const safeName = path.basename(filename || '');
    if (!safeName) return false;
    const currentPath = path.join(targetModsDir, safeName);
    if (!fs.existsSync(currentPath)) return false;

    let targetPath;
    if (safeName.endsWith('.jar')) {
      targetPath = path.join(targetModsDir, safeName + '.disabled');
    } else if (safeName.endsWith('.disabled')) {
      targetPath = path.join(targetModsDir, safeName.replace(/\.disabled$/, ''));
    } else {
      return false;
    }

    fs.renameSync(currentPath, targetPath);
    return true;
  }

  deleteMod(filename, customGameDir = null) {
    const targetModsDir = customGameDir ? path.join(customGameDir, 'mods') : this.modsDir;
    this.ensureModsDir(targetModsDir);
    const safeName = path.basename(filename || '');
    if (!safeName) return false;
    const target = path.join(targetModsDir, safeName);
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
