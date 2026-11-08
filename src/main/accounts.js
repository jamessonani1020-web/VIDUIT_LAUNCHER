// Accounts Manager: Cracked (Offline) & Premium (Microsoft OAuth2)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Offline UUID generator matching Java's UUID.nameUUIDFromBytes(("OfflinePlayer:" + name).getBytes(StandardCharsets.UTF_8))
function generateOfflineUUID(username) {
  const hash = crypto.createHash('md5').update('OfflinePlayer:' + username).digest();
  // Set version to 3 (name-based MD5)
  hash[6] = (hash[6] & 0x0f) | 0x30;
  // Set variant to IETF (RFC 4122)
  hash[8] = (hash[8] & 0x3f) | 0x80;

  const hex = hash.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

class AccountsManager {
  constructor(storageDir) {
    this.storageDir = storageDir;
    this.storagePath = path.join(storageDir, 'accounts.json');
    this.skinsDir = path.join(storageDir, 'skins');
    this.capesDir = path.join(storageDir, 'capes');
    this.savedVaultFile = path.join(storageDir, 'custom_vault.json');
    this.savedSkins = [];
    this.savedCapes = [];
    this.accounts = [];
    this.activeAccountId = null;
    this.pendingDeviceFlow = null;
    this.load();
  }

  loadVault() {
    try {
      if (fs.existsSync(this.savedVaultFile)) {
        const data = JSON.parse(fs.readFileSync(this.savedVaultFile, 'utf8'));
        this.savedSkins = data.savedSkins || [];
        this.savedCapes = data.savedCapes || [];
      }
    } catch (e) {
      this.savedSkins = [];
      this.savedCapes = [];
    }
  }

  saveVault() {
    try {
      const dir = path.dirname(this.savedVaultFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        this.savedVaultFile,
        JSON.stringify({ savedSkins: this.savedSkins, savedCapes: this.savedCapes }, null, 2),
        'utf8'
      );
    } catch (e) {
      console.warn('Error saving custom vault:', e.message);
    }
  }

  getSavedVault() {
    this.loadVault();
    return {
      skins: this.savedSkins,
      capes: this.savedCapes
    };
  }

  addSavedSkin(name, url) {
    this.loadVault();
    const cleanName = (name || 'Custom Skin').toString().replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 60) || 'Custom Skin';
    const cleanUrl = (url || '').toString().trim().slice(0, 2048);
    const id = 'skin_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const item = { id, name: cleanName, url: cleanUrl, date: new Date().toLocaleDateString() };
    this.savedSkins.unshift(item);
    if (this.savedSkins.length > 150) this.savedSkins = this.savedSkins.slice(0, 150);
    this.saveVault();
    return item;
  }

  removeSavedSkin(id) {
    this.loadVault();
    this.savedSkins = this.savedSkins.filter((s) => s.id !== id);
    this.saveVault();
    return true;
  }

  addSavedCape(name, url, presetId = 'custom') {
    this.loadVault();
    const cleanName = (name || 'Custom Cape').toString().replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 60) || 'Custom Cape';
    const cleanUrl = (url || '').toString().trim().slice(0, 2048);
    const cleanPreset = (presetId || 'custom').toString().replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 40) || 'custom';
    const id = 'cape_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const item = { id, name: cleanName, url: cleanUrl, presetId: cleanPreset, date: new Date().toLocaleDateString() };
    this.savedCapes.unshift(item);
    if (this.savedCapes.length > 150) this.savedCapes = this.savedCapes.slice(0, 150);
    this.saveVault();
    return item;
  }

  removeSavedCape(id) {
    this.loadVault();
    this.savedCapes = this.savedCapes.filter((c) => c.id !== id);
    this.saveVault();
    return true;
  }

  async fetchRealPlayerSkinAndCape(username) {
    const cleanName = (username || 'Player').trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16) || 'Player';
    if (!fs.existsSync(this.skinsDir)) fs.mkdirSync(this.skinsDir, { recursive: true });
    if (!fs.existsSync(this.capesDir)) fs.mkdirSync(this.capesDir, { recursive: true });

    let skinUrl = null;
    let capeUrl = null;
    let capePreset = null;

    // 1. Check Mojang Official session API for premium skin & cape
    try {
      const pResp = await axios.get(`https://api.mojang.com/users/profiles/minecraft/${cleanName}`, { timeout: 3000 });
      if (pResp.data && pResp.data.id) {
        const profResp = await axios.get(`https://sessionserver.mojang.com/session/minecraft/profile/${pResp.data.id}`, { timeout: 3000 });
        if (profResp.data && profResp.data.properties && profResp.data.properties[0]) {
          const val = JSON.parse(Buffer.from(profResp.data.properties[0].value, 'base64').toString('utf8'));
          if (val.textures && val.textures.SKIN && val.textures.SKIN.url) {
            const sImg = await axios.get(val.textures.SKIN.url, { responseType: 'arraybuffer', timeout: 4000 });
            const sPath = path.join(this.skinsDir, `${cleanName.toLowerCase()}_skin.png`);
            fs.writeFileSync(sPath, Buffer.from(sImg.data));
            skinUrl = `file://${sPath.replace(/\\/g, '/')}`;
          }
          if (val.textures && val.textures.CAPE && val.textures.CAPE.url) {
            const cImg = await axios.get(val.textures.CAPE.url, { responseType: 'arraybuffer', timeout: 4000 });
            const cPath = path.join(this.capesDir, `${cleanName.toLowerCase()}_cape.png`);
            fs.writeFileSync(cPath, Buffer.from(cImg.data));
            capeUrl = `file://${cPath.replace(/\\/g, '/')}`;
            capePreset = 'official';
          }
        }
      }
    } catch (e) {
      // Non-premium or network timeout, proceed to Minotar skin archive
    }

    // 2. Fallback to Minotar (real skin archive for all Minecraft player names)
    if (!skinUrl) {
      try {
        const mResp = await axios.get(`https://minotar.net/skin/${cleanName}`, { responseType: 'arraybuffer', timeout: 3500 });
        if (mResp.data && mResp.data.length > 100) {
          const sPath = path.join(this.skinsDir, `${cleanName.toLowerCase()}_skin.png`);
          fs.writeFileSync(sPath, Buffer.from(mResp.data));
          skinUrl = `file://${sPath.replace(/\\/g, '/')}`;
        }
      } catch (e) {}
    }

    // 3. Fallback to local cached skin if previously downloaded
    if (!skinUrl) {
      const localSkin = path.join(this.skinsDir, `${cleanName.toLowerCase()}_skin.png`);
      if (fs.existsSync(localSkin)) {
        skinUrl = `file://${localSkin.replace(/\\/g, '/')}`;
      }
    }

    return {
      skinUrl: skinUrl || 'assets/skins/steve.png',
      capeUrl: capeUrl || null,
      capePreset: capePreset || null
    };
  }

  async createCrackedAccount(username, skinUrl = null, capeUrl = null) {
    const cleanName = (username || 'Player').trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16) || 'Player';
    const uuid = generateOfflineUUID(cleanName);

    // Auto-fetch real skin and cape if no custom skin specified or if set to default steve
    let resolvedSkin = skinUrl;
    let resolvedCape = capeUrl;
    let resolvedPreset = null;

    if (!resolvedSkin || resolvedSkin === 'assets/skins/steve.png') {
      const fetched = await this.fetchRealPlayerSkinAndCape(cleanName);
      resolvedSkin = fetched.skinUrl;
      if (!resolvedCape && fetched.capeUrl) {
        resolvedCape = fetched.capeUrl;
        resolvedPreset = fetched.capePreset;
      }
    }

    // Check if account already exists with this name - NEVER erase user's custom skin or cape
    const existing = this.accounts.find((a) => a.type === 'cracked' && a.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      if (skinUrl) existing.skinUrl = skinUrl;
      else if (!existing.skinUrl || existing.skinUrl === 'assets/skins/steve.png') {
        if (resolvedSkin) existing.skinUrl = resolvedSkin;
      }
      if (capeUrl) {
        existing.capeUrl = capeUrl;
        if (resolvedPreset) existing.capePreset = resolvedPreset;
      }
      this.activeAccountId = existing.id;
      this.save();
      return existing;
    }

    const newAcc = {
      id: 'cracked_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'cracked',
      name: cleanName,
      uuid,
      skinUrl: resolvedSkin || 'assets/skins/steve.png',
      capeUrl: resolvedCape || null,
      capePreset: resolvedPreset,
      skinType: 'classic',
      token: uuid.replace(/-/g, '')
    };

    this.accounts.push(newAcc);
    this.activeAccountId = newAcc.id;
    this.save();
    return newAcc;
  }

  load() {
    try {
      if (fs.existsSync(this.storagePath)) {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        const data = JSON.parse(raw);
        this.accounts = data.accounts || [];
        // Preserve activeAccountId even if explicitly null (logged out)
        if (data.activeAccountId !== undefined) {
          this.activeAccountId = data.activeAccountId;
        } else {
          this.activeAccountId = this.accounts[0]?.id || null;
        }
      } else {
        // Create initial default cracked account
        const defaultCracked = this.createCrackedAccount('Player');
        this.accounts = [defaultCracked];
        this.activeAccountId = defaultCracked.id;
        this.save();
      }
    } catch (err) {
      console.error('Error loading accounts:', err);
      this.accounts = [];
      const defaultCracked = this.createCrackedAccount('Player');
      this.accounts = [defaultCracked];
      this.activeAccountId = defaultCracked.id;
    }
  }

  save() {
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        this.storagePath,
        JSON.stringify(
          {
            accounts: this.accounts,
            activeAccountId: this.activeAccountId
          },
          null,
          2
        )
      );
    } catch (err) {
      console.error('Error saving accounts:', err);
    }
  }

  getAll() {
    return this.accounts.map((acc) => ({
      id: acc.id,
      type: acc.type, // 'cracked' | 'microsoft'
      name: acc.name,
      uuid: acc.uuid,
      skinUrl: acc.skinUrl || 'assets/skins/steve.png',
      capeUrl: acc.capeUrl || null,
      capePreset: acc.capePreset || null,
      skinType: acc.skinType || 'classic',
      isActive: acc.id === this.activeAccountId
    }));
  }

  getActiveAccount() {
    if (!this.activeAccountId) return null;
    return this.accounts.find((a) => a.id === this.activeAccountId) || null;
  }

  setActiveAccount(id) {
    if (id === null || id === '' || id === 'logout') {
      this.activeAccountId = null;
      this.save();
      return true;
    }
    const found = this.accounts.find((a) => a.id === id);
    if (found) {
      this.activeAccountId = id;
      this.save();
      return true;
    }
    return false;
  }


  updateSkin(id, skinUrl) {
    const acc = this.accounts.find((a) => a.id === id);
    if (acc) {
      acc.skinUrl = skinUrl;
      this.save();
      return true;
    }
    return false;
  }

  updateCape(id, capeUrl, capePreset = null) {
    const acc = this.accounts.find((a) => a.id === id);
    if (acc) {
      acc.capeUrl = capeUrl;
      acc.capePreset = capePreset;
      this.save();
      return true;
    }
    return false;
  }

  updateSkinType(id, skinType = 'classic') {
    const acc = this.accounts.find((a) => a.id === id);
    if (acc) {
      acc.skinType = skinType;
      this.save();
      return true;
    }
    return false;
  }

  deleteAccount(id) {
    this.accounts = this.accounts.filter((a) => a.id !== id);
    if (this.activeAccountId === id) {
      this.activeAccountId = this.accounts[0]?.id || null;
    }
    this.save();
    return true;
  }

  // Microsoft OAuth 2.0 Device Code Flow
  // Microsoft Client ID for Minecraft Launcher
  async startMicrosoftLogin() {
    const CLIENT_ID = '00000000402b5328'; // Public Mojang client id
    const SCOPES = 'service::user.auth.xboxlive.com::MBI_SSL';

    const resp = await axios.post(
      'https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode',
      new URLSearchParams({
        client_id: CLIENT_ID,
        scope: SCOPES
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      }
    );

    const data = resp.data;
    this.pendingDeviceFlow = {
      clientId: CLIENT_ID,
      deviceCode: data.device_code,
      userCode: data.user_code,
      verificationUri: data.verification_uri,
      expiresIn: data.expires_in,
      interval: data.interval || 5,
      startedAt: Date.now()
    };

    return {
      userCode: data.user_code,
      verificationUri: data.verification_uri,
      expiresIn: data.expires_in,
      interval: data.interval || 5
    };
  }

  async pollMicrosoftLogin() {
    if (!this.pendingDeviceFlow) {
      throw new Error('No pending login request.');
    }

    const { clientId, deviceCode } = this.pendingDeviceFlow;

    try {
      const tokenResp = await axios.post(
        'https://login.microsoftonline.com/consumers/oauth2/v2.0/token',
        new URLSearchParams({
          client_id: clientId,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: deviceCode
        }),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        }
      );

      const msToken = tokenResp.data.access_token;
      const refreshToken = tokenResp.data.refresh_token;

      // Exchange for Xbox Live token
      const xblResp = await axios.post(
        'https://user.auth.xboxlive.com/user/authenticate',
        {
          Properties: {
            AuthMethod: 'RPS',
            SiteName: 'user.auth.xboxlive.com',
            RpsTicket: `d=${msToken}`
          },
          RelyingParty: 'http://auth.xboxlive.com',
          TokenType: 'JWT'
        },
        { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } }
      );

      const xblToken = xblResp.data.Token;
      const uhs = xblResp.data.DisplayClaims.xui[0].uhs;

      // Exchange for XSTS Token
      const xstsResp = await axios.post(
        'https://xsts.auth.xboxlive.com/xsts/authorize',
        {
          Properties: {
            SandboxId: 'RETAIL',
            UserTokens: [xblToken]
          },
          RelyingParty: 'rp://api.minecraftservices.com/',
          TokenType: 'JWT'
        },
        { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } }
      );

      const xstsToken = xstsResp.data.Token;

      // Login with Xbox to Minecraft Services
      const mcLoginResp = await axios.post(
        'https://api.minecraftservices.com/authentication/login_with_xbox',
        {
          identityToken: `XBL3.0 x=${uhs};${xstsToken}`
        },
        { headers: { 'Content-Type': 'application/json' } }
      );

      const mcAccessToken = mcLoginResp.data.access_token;

      // Get profile
      const profileResp = await axios.get('https://api.minecraftservices.com/minecraft/profile', {
        headers: { Authorization: `Bearer ${mcAccessToken}` }
      });

      const profile = profileResp.data;
      const activeSkin = profile.skins?.find((s) => s.state === 'ACTIVE')?.url || null;

      // Create or update account
      const existing = this.accounts.find((a) => a.type === 'microsoft' && a.uuid === profile.id);
      const accData = {
        id: existing?.id || 'ms_' + profile.id,
        type: 'microsoft',
        name: profile.name,
        uuid: profile.id,
        skinUrl: activeSkin,
        accessToken: mcAccessToken,
        refreshToken: refreshToken,
        tokenExpiry: Date.now() + (mcLoginResp.data.expires_in || 86400) * 1000
      };

      if (existing) {
        Object.assign(existing, accData);
      } else {
        this.accounts.push(accData);
      }

      this.activeAccountId = accData.id;
      this.pendingDeviceFlow = null;
      this.save();

      return {
        success: true,
        account: accData
      };
    } catch (err) {
      if (err.response?.data?.error === 'authorization_pending') {
        return { success: false, status: 'pending' };
      }
      if (err.response?.data?.error === 'slow_down') {
        return { success: false, status: 'slow_down' };
      }
      if (err.response?.data?.error === 'expired_token') {
        this.pendingDeviceFlow = null;
        return { success: false, status: 'expired' };
      }
      throw err;
    }
  }

  // Build the launcher auth payload for minecraft-launcher-core
  getLaunchAuth(account = null) {
    const acc = account || this.getActiveAccount();
    if (!acc) {
      const fallback = this.createCrackedAccount('Player');
      return {
        access_token: fallback.token,
        client_token: fallback.token,
        uuid: fallback.uuid,
        name: fallback.name,
        user_properties: '{}'
      };
    }

    if (acc.type === 'microsoft') {
      return {
        access_token: acc.accessToken,
        client_token: acc.uuid.replace(/-/g, ''),
        uuid: acc.uuid,
        name: acc.name,
        user_properties: '{}'
      };
    }

    // Cracked
    return {
      access_token: acc.uuid.replace(/-/g, ''),
      client_token: acc.uuid.replace(/-/g, ''),
      uuid: acc.uuid,
      name: acc.name,
      user_properties: '{}'
    };
  }
}

module.exports = {
  AccountsManager,
  generateOfflineUUID
};
