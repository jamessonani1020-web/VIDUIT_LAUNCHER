// VIDUIT Launcher - Native Named Pipe Discord Rich Presence (RPC) Manager
const net = require('net');
const path = require('path');

// Official Minecraft Application ID for Discord RPC (Registered and verified)
const DEFAULT_CLIENT_ID = '450485984333660181';
const DISCORD_INVITE_URL = 'https://discord.gg/D32M9KZ6xx';

class DiscordRpcManager {
  constructor(clientId = DEFAULT_CLIENT_ID) {
    this.clientId = clientId;
    this.socket = null;
    this.connected = false;
    this.isReady = false;
    this.currentActivity = null;
    this.reconnectTimer = null;
    this.launchStartTime = null;
    this.enabled = true;
  }

  init() {
    this.connect();
  }

  connect() {
    if (!this.enabled || this.connected || this.socket) return;

    // Scan pipes from 0 to 9 on Windows, or unix socket on linux/mac
    const isWin = process.platform === 'win32';
    const tryPipe = (index) => {
      if (index > 9 || !this.enabled) return;

      const pipePath = isWin
        ? `\\\\?\\pipe\\discord-ipc-${index}`
        : path.join(process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || '/tmp', `discord-ipc-${index}`);

      try {
        const sock = net.createConnection(pipePath);

        sock.on('connect', () => {
          this.socket = sock;
          this.connected = true;
          this.setupSocketHandlers();
          this.sendHandshake();
        });

        sock.on('error', () => {
          sock.destroy();
          tryPipe(index + 1);
        });
      } catch (err) {
        tryPipe(index + 1);
      }
    };

    tryPipe(0);
  }

  setupSocketHandlers() {
    if (!this.socket) return;

    this.socket.on('data', (buf) => {
      try {
        if (buf.length < 8) return;
        const op = buf.readInt32LE(0);
        const len = buf.readInt32LE(4);
        const rawJson = buf.slice(8, 8 + len).toString('utf8');
        const data = JSON.parse(rawJson);

        if (op === 1 && data.evt === 'READY') {
          this.isReady = true;
          console.log('[DISCORD] Connected and ready');
          if (this.currentActivity) {
            this.sendActivity(this.currentActivity);
          }
        }
      } catch (err) {
        // Silently ignore malformed packet
      }
    });

    this.socket.on('close', () => {
      this.connected = false;
      this.isReady = false;
      this.socket = null;
      this.scheduleReconnect();
    });

    this.socket.on('error', () => {
      this.connected = false;
      this.isReady = false;
      this.socket = null;
    });

  }

  scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (!this.enabled) return;
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, 15000);
  }

  encodePacket(op, data) {
    const payload = Buffer.from(JSON.stringify(data), 'utf8');
    const header = Buffer.alloc(8);
    header.writeInt32LE(op, 0);
    header.writeInt32LE(payload.length, 4);
    return Buffer.concat([header, payload]);
  }

  sendHandshake() {
    if (!this.socket || !this.connected) return;
    const packet = this.encodePacket(0, {
      v: 1,
      client_id: this.clientId
    });
    this.socket.write(packet);
  }

  setPlaying({ version = '1.21.4', loader = 'Fabric', engine = 'Apex HyperSpeed', server = null }) {
    this.launchStartTime = this.launchStartTime || Math.floor(Date.now() / 1000);

    const loaderName = (loader || 'Vanilla').toUpperCase();
    const details = `Minecraft ${version} (${loaderName})`;

    let state = `Engine: ${engine || 'Apex HyperSpeed'}`;
    if (server) {
      state = `Playing on ${server}`;
    }

    const activity = {
      details,
      state,
      timestamps: {
        start: this.launchStartTime
      },
      assets: {
        large_image: 'minecraft',
        large_text: 'VIDUIT Launcher',
        small_image: 'icon',
        small_text: 'ApexFPS Booster Active'
      },
      buttons: [
        { label: 'Join Community Discord', url: DISCORD_INVITE_URL },
        { label: 'Get VIDUIT Launcher', url: DISCORD_INVITE_URL }
      ]
    };

    this.currentActivity = activity;
    if (this.connected) {
      this.sendActivity(activity);
    } else {
      this.connect();
    }
  }

  setInLauncher() {
    this.launchStartTime = null;
    const activity = {
      details: 'In Launcher',
      state: 'Browsing Versions & Skins',
      timestamps: {
        start: Math.floor(Date.now() / 1000)
      },
      assets: {
        large_image: 'minecraft',
        large_text: 'VIDUIT Launcher',
        small_image: 'icon',
        small_text: 'VIDUIT Launcher 1.0.0'
      },
      buttons: [
        { label: 'Join Community Discord', url: DISCORD_INVITE_URL }
      ]
    };

    this.currentActivity = activity;
    if (this.connected) {
      this.sendActivity(activity);
    }
  }

  sendActivity(activity) {
    if (!this.socket || !this.connected) return;

    try {
      const packet = this.encodePacket(1, {
        cmd: 'SET_ACTIVITY',
        args: {
          pid: process.pid,
          activity
        },
        nonce: Date.now().toString()
      });
      this.socket.write(packet);
    } catch (err) {
      console.warn('Discord RPC write notice:', err.message);
    }
  }

  clearActivity() {
    this.currentActivity = null;
    this.launchStartTime = null;
    if (this.socket && this.connected) {
      try {
        const packet = this.encodePacket(1, {
          cmd: 'SET_ACTIVITY',
          args: {
            pid: process.pid,
            activity: null
          },
          nonce: Date.now().toString()
        });
        this.socket.write(packet);
      } catch (err) {}
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.clearActivity();
      if (this.socket) {
        this.socket.destroy();
        this.socket = null;
        this.connected = false;
      }
    } else {
      this.connect();
    }
  }

  destroy() {
    this.clearActivity();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.socket) {
      try { this.socket.destroy(); } catch (e) {}
      this.socket = null;
      this.connected = false;
    }
  }
}

module.exports = {
  DiscordRpcManager
};
