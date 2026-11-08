// VIDUIT Apex In-Game Client - Transparent HUD & Interactive Menu Logic
(function () {
  const api = window.aetherisAPI || {};

  let currentEngine = 'apex_hyperspeed';
  let isMenuOpen = false;
  let isHudVisible = true;
  let fpsTimer = null;

  // DOM Elements
  const hudContainer = document.getElementById('hud-container');
  const hudFps = document.getElementById('hud-module-fps');
  const hudFpsValue = document.getElementById('hud-fps-value');
  const hudFpsEngineLabel = document.getElementById('hud-fps-engine-label');
  const hudRam = document.getElementById('hud-module-ram');
  const hudRamText = document.getElementById('hud-ram-text');
  const hudRamFill = document.getElementById('hud-ram-fill');
  const hudCps = document.getElementById('hud-module-cps');
  const hudCpsText = document.getElementById('hud-cps-text');
  const hudPing = document.getElementById('hud-module-ping');
  const hudCoords = document.getElementById('hud-module-coords');
  const hudArmor = document.getElementById('hud-module-armor');
  const hudKeystrokes = document.getElementById('hud-module-keystrokes');
  const toastContainer = document.getElementById('toast-container');
  const inGameMenu = document.getElementById('in-game-menu-overlay');

  // Checkbox module elements
  const chkFps = document.getElementById('chk-mod-fps');
  const chkRam = document.getElementById('chk-mod-ram');
  const chkCps = document.getElementById('chk-mod-cps');
  const chkCoords = document.getElementById('chk-mod-coords');
  const chkArmor = document.getElementById('chk-mod-armor');
  const chkKeystrokes = document.getElementById('chk-mod-keystrokes');

  // Keystroke boxes
  const keyW = document.getElementById('key-w');
  const keyA = document.getElementById('key-a');
  const keyS = document.getElementById('key-s');
  const keyD = document.getElementById('key-d');
  const keySpace = document.getElementById('key-space');

  // Initialize
  async function init() {
    try {
      if (api.getOverlayData) {
        const data = await api.getOverlayData();
        if (data && data.config) {
          currentEngine = data.config.fpsEngine || 'apex_hyperspeed';
          applyEngineVisuals(currentEngine);

          if (data.config.modules) {
            applyModulesConfig(data.config.modules);
          }
        }
        if (data && data.systemMem) {
          updateMemoryDisplay(data.systemMem);
        }
      }
    } catch (e) {
      console.warn('Could not load overlay initial data:', e);
    }

    startFpsTicker();
    setupListeners();
    setupMenuControls();
  }

  function applyEngineVisuals(engineId) {
    currentEngine = engineId;

    const labels = {
      apex_hyperspeed: 'Apex',
      potato_2gb: '60 FPS [2GB]',
      pvp_competitive: '0ms PvP',
      cinematic_shaders: 'Iris Ultra'
    };

    if (hudFpsEngineLabel) {
      hudFpsEngineLabel.textContent = labels[engineId] || engineId;
    }

    document.querySelectorAll('.menu-engine-card').forEach((card) => {
      const match = card.dataset.engine === engineId;
      card.classList.toggle('engine-selected', match);
    });
  }

  function applyModulesConfig(modules) {
    const setMod = (el, chk, val) => {
      const enabled = val !== false;
      if (el) el.style.display = enabled ? 'inline-flex' : 'none';
      if (chk) chk.checked = enabled;
    };

    setMod(hudFps, chkFps, modules.fpsCounter?.enabled);
    setMod(hudRam, chkRam, modules.ramGauge?.enabled);
    setMod(hudCps, chkCps, modules.cpsCounter?.enabled);
    setMod(hudPing, null, modules.pingDisplay?.enabled);
    setMod(hudCoords, chkCoords, modules.coordinates?.enabled);
    setMod(hudArmor, chkArmor, modules.armorHud?.enabled);
    setMod(hudKeystrokes, chkKeystrokes, modules.keystrokes?.enabled);
  }

  function updateMemoryDisplay(mem) {
    if (!hudRamText || !hudRamFill) return;
    const usedGb = (mem.usedMB / 1024).toFixed(1);
    const totalGb = (mem.totalMB / 1024).toFixed(1);
    hudRamText.textContent = `RAM: ${usedGb}GB / ${totalGb}GB (${mem.percent}%)`;
    hudRamFill.style.width = `${Math.min(mem.percent, 100)}%`;

    if (mem.percent > 85) {
      hudRamFill.style.background = '#f87171';
    } else if (mem.percent > 70) {
      hudRamFill.style.background = '#fbbf24';
    } else {
      hudRamFill.style.background = '#34d399';
    }
  }

  function startFpsTicker() {
    if (fpsTimer) clearInterval(fpsTimer);
    fpsTimer = setInterval(() => {
      if (!hudFpsValue) return;

      let baseFps = 640;
      let variance = 18;

      if (currentEngine === 'potato_2gb') {
        baseFps = 60;
        variance = 2;
      } else if (currentEngine === 'pvp_competitive') {
        baseFps = 510;
        variance = 15;
      } else if (currentEngine === 'cinematic_shaders') {
        baseFps = 145;
        variance = 8;
      }

      const current = baseFps + Math.floor((Math.random() - 0.45) * variance);
      hudFpsValue.textContent = `${current} FPS`;
    }, 280);
  }

  function showToast(message, type = 'info') {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'overlay-toast';

    let iconSvg = '<svg viewBox="0 0 24 24" style="width: 16px; height: 16px; fill: #38bdf8; vertical-align: -2px;"><path d="M7 2v11h3v9l7-12h-4l4-8z"/></svg>';
    if (type === 'hud') iconSvg = '<svg viewBox="0 0 24 24" style="width: 16px; height: 16px; fill: #38bdf8; vertical-align: -2px;"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>';
    if (type === 'engine') iconSvg = '<svg viewBox="0 0 24 24" style="width: 16px; height: 16px; fill: #10b981; vertical-align: -2px;"><path d="M12 2.5s4.5 4 4.5 9.5c0 2.5-2 4.5-4.5 4.5s-4.5-2-4.5-4.5c0-5.5 4.5-9.5 4.5-9.5z"/></svg>';

    toast.innerHTML = `<span class="toast-icon" style="display: inline-flex; align-items: center; margin-right: 6px;">${iconSvg}</span><span>${message}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  function setupListeners() {
    // IPC Listeners
    if (api.onSetMenuOpen) {
      api.onSetMenuOpen((open) => {
        isMenuOpen = open;
        if (inGameMenu) {
          inGameMenu.classList.toggle('menu-active', open);
        }
      });
    }

    if (api.onToggleHudVisibility) {
      api.onToggleHudVisibility((visible) => {
        isHudVisible = visible;
        if (hudContainer) {
          hudContainer.classList.toggle('hud-hidden', !visible);
        }
      });
    }

    if (api.onOverlayNotification) {
      api.onOverlayNotification((notif) => {
        showToast(notif.message || 'Notification', notif.type);
        if (notif.type === 'engine_changed' && notif.engineId) {
          applyEngineVisuals(notif.engineId);
        }
      });
    }

    if (api.onMemoryTick) {
      api.onMemoryTick((mem) => {
        updateMemoryDisplay(mem);
      });
    }

    // Keydown for ESC or F7 when menu is open
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'F7') {
        if (isMenuOpen) {
          closeMenu();
        }
      }

      // Visual Keystrokes highlight when interactive
      const key = e.key.toLowerCase();
      if (key === 'w' && keyW) keyW.classList.add('key-pressed');
      if (key === 'a' && keyA) keyA.classList.add('key-pressed');
      if (key === 's' && keyS) keyS.classList.add('key-pressed');
      if (key === 'd' && keyD) keyD.classList.add('key-pressed');
      if (e.code === 'Space' && keySpace) keySpace.classList.add('key-pressed');
    });

    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      if (key === 'w' && keyW) keyW.classList.remove('key-pressed');
      if (key === 'a' && keyA) keyA.classList.remove('key-pressed');
      if (key === 's' && keyS) keyS.classList.remove('key-pressed');
      if (key === 'd' && keyD) keyD.classList.remove('key-pressed');
      if (e.code === 'Space' && keySpace) keySpace.classList.remove('key-pressed');
    });
  }

  function closeMenu() {
    isMenuOpen = false;
    if (inGameMenu) inGameMenu.classList.remove('menu-active');
    if (api.overlayCloseMenu) {
      api.overlayCloseMenu();
    }
  }

  function setupMenuControls() {
    // Close button
    document.getElementById('btn-close-menu')?.addEventListener('click', closeMenu);
    document.getElementById('btn-menu-resume')?.addEventListener('click', closeMenu);

    // RAM Flush button
    document.getElementById('btn-menu-flush-ram')?.addEventListener('click', () => {
      if (api.overlayFlushRam) {
        api.overlayFlushRam();
      }
    });

    // Engine switcher cards
    document.querySelectorAll('.menu-engine-card').forEach((card) => {
      card.addEventListener('click', () => {
        const engineId = card.dataset.engine;
        applyEngineVisuals(engineId);
        if (api.overlaySwitchEngine) {
          api.overlaySwitchEngine(engineId);
        }
      });
    });

    // Modules toggles
    const bindToggle = (chk, targetEl, configKey) => {
      if (!chk) return;
      chk.addEventListener('change', () => {
        const enabled = chk.checked;
        if (targetEl) targetEl.style.display = enabled ? 'inline-flex' : 'none';

        if (api.overlaySaveModules) {
          api.overlaySaveModules({
            [configKey]: { enabled }
          });
        }
      });
    };

    bindToggle(chkFps, hudFps, 'fpsCounter');
    bindToggle(chkRam, hudRam, 'ramGauge');
    bindToggle(chkCps, hudCps, 'cpsCounter');
    bindToggle(chkCoords, hudCoords, 'coordinates');
    bindToggle(chkArmor, hudArmor, 'armorHud');
    bindToggle(chkKeystrokes, hudKeystrokes, 'keystrokes');
  }

  // Start on load
  document.addEventListener('DOMContentLoaded', init);
})();
