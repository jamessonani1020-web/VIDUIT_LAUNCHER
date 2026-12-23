/**
 * VIDUIT Launcher — Interactive Frontend Enhancements & Safety Layer
 * Self-contained module loaded after app.js to keep core launch flow untouched.
 */
(function () {
  const api = window.electronAPI;
  if (!api) return;

  let cachedSettings = {};
  let cachedSysInfo = null;
  let cachedLogsRaw = '';
  let activeLogLevel = 'ALL';
  let logAutoScroll = true;
  let activeCapeCat = 'all';
  const dlQueue = new Map();
  let favCapes = new Set();

  try {
    favCapes = new Set(JSON.parse(localStorage.getItem('viduit_fav_capes') || '[]'));
  } catch (e) {
    favCapes = new Set();
  }

  function saveFavCapes() {
    try {
      localStorage.setItem('viduit_fav_capes', JSON.stringify([...favCapes]));
    } catch (e) {}
  }

  function applyThemeAndPerformanceUI(s, sys) {
    const lowSpec = (sys && sys.totalGB && sys.totalGB <= 4.5) || (s && s.fpsProfile === 'potato_2gb');
    document.body.classList.toggle('low-spec-ui', Boolean(lowSpec));
    if (typeof window.setViduitTheme === 'function' && s && typeof s.darkTheme === 'boolean') {
      const cur = document.body.getAttribute('data-master-theme');
      if (s.darkTheme && (cur === 'swiss' || cur === 'slate' || cur === 'sand')) {
        window.setViduitTheme('dark');
      }
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach((m) => {
      m.classList.remove('active');
      if (['modal-command-palette', 'modal-custom-confirm', 'modal-custom-prompt', 'modal-download-compat', 'modal-nexus-lab'].includes(m.id)) {
        m.style.display = 'none';
      }
    });
    const q = document.getElementById('dl-queue-popover');
    if (q) q.style.display = 'none';
  }

  function initGlobalShortcutsAndModals() {
    // Clean handlers for #modal-download-compat (replaced inline onclick)
    const dlModal = document.getElementById('modal-download-compat');
    const closeDl = () => {
      if (typeof window.closeDownloadCompatModal === 'function') {
        window.closeDownloadCompatModal();
      } else if (dlModal) {
        dlModal.classList.remove('active');
        dlModal.style.display = 'none';
      }
    };
    dlModal?.addEventListener('click', (e) => { if (e.target === dlModal) closeDl(); });
    document.getElementById('btn-close-dl-modal')?.addEventListener('click', closeDl);
    document.getElementById('btn-cancel-dl-modal')?.addEventListener('click', closeDl);

    // Unified backdrop close for Discord & Crash Logs
    ['modal-discord', 'modal-crash-logs', 'modal-edit-installation'].forEach((id) => {
      const m = document.getElementById(id);
      m?.addEventListener('click', (e) => {
        if (e.target === m) {
          m.classList.remove('active');
          if (id === 'modal-edit-installation') m.style.display = 'none';
        }
      });
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        closeAllModals();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        document.getElementById('link-view-logs')?.click();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btn-play-game')?.click();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !inInput) {
        const navMap = {
          '1': 'btn-accounts-back',
          '2': 'nav-btn-installations',
          '3': 'nav-btn-client',
          '4': 'nav-btn-accounts',
          '5': 'nav-btn-settings'
        };
        const targetId = navMap[e.key];
        if (targetId) {
          e.preventDefault();
          document.getElementById(targetId)?.click();
        }
      }
    });
  }

  // Command Palette (Ctrl+K)
  function getCommandItems() {
    return [
      { label: 'Go to Home & 3D Skin Stage', tag: 'View', run: () => document.getElementById('btn-accounts-back')?.click() },
      { label: 'Open Installations & Mod Hub', tag: 'View', run: () => document.getElementById('nav-btn-installations')?.click() },
      { label: 'Open VIDUIT Apex Client Engines', tag: 'View', run: () => document.getElementById('nav-btn-client')?.click() },
      { label: 'Open Accounts & Cape Vault', tag: 'View', run: () => document.getElementById('nav-btn-accounts')?.click() },
      { label: 'Open Launcher Settings', tag: 'View', run: () => document.getElementById('nav-btn-settings')?.click() },
      { label: 'Play Active Minecraft Instance', tag: 'Launch', run: () => document.getElementById('btn-play-game')?.click() },
      { label: 'Create New Installation', tag: 'Action', run: () => document.getElementById('btn-new-installation')?.click() },
      { label: 'Activate 3-4GB RAM & Cool Mode', tag: 'Perf', run: () => document.getElementById('btn-toggle-lowspec-mode')?.click() },
      { label: 'Flush Unused RAM Now', tag: 'Perf', run: () => document.getElementById('btn-flush-ram-now')?.click() },
      { label: 'Open Game Diagnostics & Error Logs', tag: 'Debug', run: () => document.getElementById('link-view-logs')?.click() },
      { label: 'Open Mods Folder', tag: 'Folder', run: () => api.openModsFolder?.(null) },
      { label: 'Open Config Folder', tag: 'Folder', run: () => api.openConfigFolder?.(null) },
      { label: 'Open Tools & Calculators (Ctrl+Shift+P)', tag: 'Tools', run: () => window.openNexusProLab?.('pvp') },
      { label: 'Open Themes & Materials', tag: 'Theme', run: () => window.openNexusProLab?.('studio') },
      { label: 'Theme: Cyberpunk', tag: 'Theme', run: () => window.setViduitTheme?.('cyberpunk') },
      { label: 'Theme: Iron Man', tag: 'Theme', run: () => window.setViduitTheme?.('ironman') },
      { label: 'Theme: Light Stone', tag: 'Theme', run: () => window.setViduitTheme?.('swiss') },
      { label: 'Surface: Glassmorphism', tag: 'Style', run: () => window.setViduitSurface?.('glass') },
      { label: 'Surface: Neomorphism', tag: 'Style', run: () => window.setViduitSurface?.('neumo') },
      { label: 'Surface: Solidimorphism', tag: 'Style', run: () => window.setViduitSurface?.('solid') },
      { label: 'Surface: Bold / Hard-Edge', tag: 'Style', run: () => window.setViduitSurface?.('bold') },
      { label: 'Toggle Light / Dark Theme', tag: 'Theme', run: () => {
        const cur = document.body.getAttribute('data-master-theme');
        window.setViduitTheme?.(cur === 'swiss' || cur === 'slate' || cur === 'sand' ? 'cyberpunk' : 'swiss');
      } }
    ];
  }

  function renderPalette(query = '') {
    const list = document.getElementById('cmd-palette-results');
    if (!list) return;
    const q = query.trim().toLowerCase();
    const matches = getCommandItems().filter((i) => !q || i.label.toLowerCase().includes(q) || i.tag.toLowerCase().includes(q));
    list.innerHTML = '';
    if (matches.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding: 14px; text-align: center; font-size: 12px; opacity: 0.7;';
      empty.textContent = 'No matching actions found.';
      list.appendChild(empty);
      return;
    }
    matches.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-palette-item${idx === 0 ? ' selected' : ''}`;
      const lbl = document.createElement('span');
      lbl.textContent = item.label;
      const tag = document.createElement('span');
      tag.className = 'cmd-palette-tag';
      tag.textContent = item.tag;
      btn.append(lbl, tag);
      btn.addEventListener('click', () => {
        closeAllModals();
        item.run();
      });
      list.appendChild(btn);
    });
  }

  function openCommandPalette() {
    const modal = document.getElementById('modal-command-palette');
    const input = document.getElementById('cmd-palette-input');
    if (!modal || !input) return;
    modal.style.display = 'flex';
    modal.classList.add('active');
    input.value = '';
    renderPalette('');
    setTimeout(() => input.focus(), 30);
  }

  function initCommandPalette() {
    const modal = document.getElementById('modal-command-palette');
    const input = document.getElementById('cmd-palette-input');
    document.getElementById('btn-open-cmd-palette')?.addEventListener('click', openCommandPalette);
    document.getElementById('btn-close-cmd-palette')?.addEventListener('click', closeAllModals);
    modal?.addEventListener('click', (e) => { if (e.target === modal) closeAllModals(); });
    input?.addEventListener('input', () => renderPalette(input.value));
    input?.addEventListener('keydown', (e) => {
      const items = Array.from(document.querySelectorAll('#cmd-palette-results .cmd-palette-item'));
      if (!items.length) return;
      let idx = items.findIndex((el) => el.classList.contains('selected'));
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items.forEach((el) => el.classList.remove('selected'));
        const next = items[(idx + 1) % items.length];
        next.classList.add('selected');
        next.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items.forEach((el) => el.classList.remove('selected'));
        const prev = items[(idx - 1 + items.length) % items.length];
        prev.classList.add('selected');
        prev.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        const active = items[idx >= 0 ? idx : 0];
        if (active) active.click();
      }
    });
  }

  // Live Hardware Telemetry Pill (pauses when hidden)
  function initTelemetryAndHealth() {
    const ramText = document.getElementById('telemetry-ram-text');
    const netDot = document.getElementById('telemetry-net-dot');
    const hJava = document.getElementById('health-java');
    const hRam = document.getElementById('health-ram');
    const hSkin = document.getElementById('health-skin');

    const refresh = async () => {
      if (document.hidden) return;
      try {
        const info = await api.getSystemInfo();
        cachedSysInfo = info;
        if (ramText && info?.totalGB) {
          ramText.textContent = `${info.freeGB ?? '?'} / ${info.totalGB} GB`;
        }
        if (hRam && info?.totalGB) {
          hRam.textContent = info.totalGB <= 4.5 ? 'Cool RAM' : 'RAM OK';
          hRam.classList.toggle('warn', info.totalGB <= 3.5);
        }
        applyThemeAndPerformanceUI(cachedSettings, info);
      } catch (e) {}
      if (netDot) netDot.classList.toggle('offline', !navigator.onLine);
    };

    const refreshBadges = async () => {
      try {
        const javas = (await api.getInstalledJavas()) || [];
        if (hJava) {
          hJava.textContent = javas.length > 0 ? `Java ${Math.max(...javas.map((j) => j.major || 0))}` : 'No Java';
          hJava.classList.toggle('warn', javas.length === 0);
        }
      } catch (e) {}
      try {
        const accData = await api.getAccounts();
        if (hSkin) {
          hSkin.textContent = accData?.activeAccount?.skinUrl ? 'Skin Sync' : 'Default';
          hSkin.classList.remove('warn');
        }
      } catch (e) {}
    };

    refresh();
    refreshBadges();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    setInterval(refresh, 7000);
  }

  // 4-Step Launch Progress Stepper + Download Queue Tray
  function initLaunchStepperAndQueue() {
    const stepper = document.getElementById('launch-stepper');
    const qBtn = document.getElementById('btn-dl-queue-tray');
    const qCount = document.getElementById('dl-queue-count');
    const qPop = document.getElementById('dl-queue-popover');
    const qList = document.getElementById('dl-queue-list');

    const setStep = (activeStep) => {
      if (!stepper) return;
      stepper.style.display = activeStep > 0 ? 'flex' : 'none';
      stepper.querySelectorAll('.step-dot').forEach((dot) => {
        const n = parseInt(dot.dataset.step, 10);
        dot.classList.toggle('done', n < activeStep);
        dot.classList.toggle('active', n === activeStep);
      });
    };

    const renderQueue = () => {
      if (!qBtn || !qCount || !qList) return;
      const items = [...dlQueue.entries()];
      qBtn.style.display = items.length > 0 ? 'inline-flex' : 'none';
      qCount.textContent = String(items.length);
      qList.innerHTML = '';
      items.forEach(([name, pct]) => {
        const row = document.createElement('div');
        row.className = 'dl-queue-item';
        const nm = document.createElement('span');
        nm.textContent = name;
        nm.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
        const pc = document.createElement('span');
        pc.textContent = `${pct}%`;
        row.append(nm, pc);
        qList.appendChild(row);
      });
    };

    qBtn?.addEventListener('click', () => {
      if (!qPop) return;
      qPop.style.display = qPop.style.display === 'none' ? 'block' : 'none';
    });
    document.getElementById('btn-close-dl-queue')?.addEventListener('click', () => {
      if (qPop) qPop.style.display = 'none';
    });

    api.onLaunchStatus?.((data) => {
      if (data.phase === 'init') setStep(1);
      else if (data.phase === 'skin' || data.phase === 'sync') setStep(2);
      else if (data.phase === 'download') setStep(3);
      else if (data.phase === 'launched') {
        setStep(4);
        dlQueue.clear();
        renderQueue();
      }
    });
    api.onLaunchProgress?.((data) => {
      if (data.percent !== undefined) setStep(3);
    });
    api.onLaunchDownload?.((data) => {
      if (data.name && data.percent !== undefined) {
        if (data.percent >= 100) dlQueue.delete(data.name);
        else dlQueue.set(data.name, data.percent);
        renderQueue();
      }
    });
    api.onLaunchError?.(() => {
      setStep(0);
      dlQueue.clear();
      renderQueue();
    });
  }

  // Upgraded Log Console (Search, Severity Pills, Auto-Scroll, Save, Smart Crash Fix)
  function initLogConsoleUpgrades() {
    const pre = document.getElementById('crash-logs-console');
    const search = document.getElementById('log-search-input');
    const btnAuto = document.getElementById('btn-toggle-log-autoscroll');
    const btnSave = document.getElementById('btn-save-crash-logs');
    const fixBtn = document.getElementById('btn-crash-smart-fix');
    if (!pre) return;

    const detectSmartFix = (text) => {
      if (!fixBtn) return;
      if (/Incompatible mods found|requires version/i.test(text)) {
        fixBtn.style.display = 'inline-flex';
        fixBtn.textContent = 'Fix: Open Mods Folder';
        fixBtn.onclick = () => api.openModsFolder?.(null);
      } else if (/OutOfMemoryError/i.test(text)) {
        fixBtn.style.display = 'inline-flex';
        fixBtn.textContent = 'Fix: Enable Cool Low-RAM Mode';
        fixBtn.onclick = () => document.getElementById('btn-toggle-lowspec-mode')?.click();
      } else if (/UnsupportedClassVersionError|Java Runtime/i.test(text)) {
        fixBtn.style.display = 'inline-flex';
        fixBtn.textContent = 'Fix: Check / Install Java in Settings';
        fixBtn.onclick = () => {
          closeAllModals();
          document.getElementById('nav-btn-settings')?.click();
        };
      } else {
        fixBtn.style.display = 'none';
      }
    };

    const applyFilter = () => {
      if (!cachedLogsRaw) return;
      const q = (search?.value || '').trim().toLowerCase();
      const lines = cachedLogsRaw.split(/\r?\n/).filter((line) => {
        if (activeLogLevel !== 'ALL') {
          if (activeLogLevel === 'ERROR' && !/ERROR|Exception|FATAL|CRASH/i.test(line)) return false;
          if (activeLogLevel === 'WARN' && !/WARN/i.test(line)) return false;
          if (activeLogLevel === 'INFO' && !/INFO/i.test(line)) return false;
        }
        if (q && !line.toLowerCase().includes(q)) return false;
        return true;
      });
      pre.textContent = lines.join('\n') || '(No lines match current filter)';
      if (logAutoScroll) pre.scrollTop = pre.scrollHeight;
      detectSmartFix(cachedLogsRaw);
    };

    document.querySelectorAll('.log-filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.log-filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeLogLevel = pill.dataset.logLevel || 'ALL';
        applyFilter();
      });
    });

    search?.addEventListener('input', applyFilter);
    btnAuto?.addEventListener('click', () => {
      logAutoScroll = !logAutoScroll;
      btnAuto.classList.toggle('active', logAutoScroll);
    });
    btnSave?.addEventListener('click', () => {
      const text = cachedLogsRaw || pre.textContent || '';
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `viduit-launcher-${new Date().toISOString().slice(0, 10)}.log`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

    // Observe when app.js updates #crash-logs-console
    const mo = new MutationObserver(() => {
      if (!search?.value && activeLogLevel === 'ALL') {
        cachedLogsRaw = pre.textContent || '';
        detectSmartFix(cachedLogsRaw);
        if (logAutoScroll) pre.scrollTop = pre.scrollHeight;
      }
    });
    mo.observe(pre, { childList: true, characterData: true, subtree: true });
  }

  // Home 3D Studio: Flip, Snapshot PNG, Wave Pose, Drag-and-Drop Upload & ResizeObserver
  function initStudioEnhancements() {
    const canvas = document.getElementById('skinview3d-canvas');
    const dropzone = document.getElementById('home-skin-dropzone');
    const flipBtn = document.getElementById('home-btn-flip-3d');
    const snapBtn = document.getElementById('home-btn-snapshot-3d');
    const waveBtn = document.getElementById('anim-btn-wave');

    flipBtn?.addEventListener('click', () => {
      if (typeof window.toggleHomeSkinFlip === 'function') {
        window.toggleHomeSkinFlip();
      } else {
        document.getElementById('anim-btn-rotate-view')?.click();
      }
    });

    snapBtn?.addEventListener('click', () => {
      if (!canvas) return;
      try {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = 'viduit-avatar.png';
        a.click();
        window.toast?.success('Snapshot Saved', 'Exported crisp 3D avatar PNG.');
      } catch (e) {
        window.toast?.error('Snapshot Error', 'Could not export canvas image.');
      }
    });

    // Wave pose is handled directly by app.js with real skinview3d WaveAnimation.

    if (dropzone) {
      ['dragenter', 'dragover'].forEach((ev) => {
        dropzone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropzone.classList.add('drop-active');
        });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dropzone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropzone.classList.remove('drop-active');
        });
      });
      dropzone.addEventListener('drop', (e) => {
        const file = e.dataTransfer?.files?.[0];
        if (!file || !/\.png$/i.test(file.name)) {
          window.toast?.warning('Invalid File', 'Drop a valid .png skin or cape file.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (typeof window.applyDroppedSkinOrCape === 'function' && dataUrl) {
            window.applyDroppedSkinOrCape(dataUrl, file.name);
          } else {
            document.getElementById('btn-skin-upload-file')?.click();
          }
        };
        reader.readAsDataURL(file);
      });
    }

    // ResizeObserver keeps 3D canvas clean on maximize/resize
    if (window.ResizeObserver && canvas && dropzone) {
      const ro = new ResizeObserver(() => {
        const w = Math.max(180, dropzone.clientWidth - 20);
        const h = Math.max(220, Math.min(360, dropzone.clientHeight - 60));
        if (w > 0 && h > 0) {
          canvas.style.width = `${w}px`;
          canvas.style.height = `${h}px`;
        }
      });
      ro.observe(dropzone);
    }
  }

  // Cape Vault Category Chips
  function initCapeCategoryChips() {
    const search = document.getElementById('cape-vault-search-input');
    const chips = document.querySelectorAll('.cape-cat-chip');
    const applyCatFilter = () => {
      const grid = document.getElementById('cape-presets-grid');
      if (!grid) return;
      Array.from(grid.children).forEach((card) => {
        const txt = (card.textContent || '').toLowerCase();
        const key = card.dataset.capeId || txt.trim();
        let show = true;
        if (activeCapeCat === 'fav') show = favCapes.has(key);
        else if (activeCapeCat !== 'all') show = txt.includes(activeCapeCat);
        card.style.display = show ? '' : 'none';
      });
    };

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        activeCapeCat = chip.dataset.capeCat || 'all';
        if (search && activeCapeCat !== 'all' && activeCapeCat !== 'fav') {
          search.value = activeCapeCat;
          search.dispatchEvent(new Event('input'));
        } else if (search && activeCapeCat === 'all') {
          search.value = '';
          search.dispatchEvent(new Event('input'));
        } else {
          applyCatFilter();
        }
      });
    });
  }

  // Live Theme & Accent listeners in Settings
  function initThemeSettingsLive() {
    const darkChk = document.getElementById('setting-dark-theme');
    const accentSel = document.getElementById('setting-accent');
    darkChk?.addEventListener('change', () => {
      cachedSettings.darkTheme = darkChk.checked;
      applyThemeAndPerformanceUI(cachedSettings, cachedSysInfo);
    });
    accentSel?.addEventListener('change', () => {
      cachedSettings.accentColor = accentSel.value;
      applyThemeAndPerformanceUI(cachedSettings, cachedSysInfo);
    });
  }

  async function boot() {
    try {
      cachedSettings = (await api.getSettings()) || {};
      cachedSysInfo = (await api.getSystemInfo()) || null;
      applyThemeAndPerformanceUI(cachedSettings, cachedSysInfo);
    } catch (e) {}

    initGlobalShortcutsAndModals();
    initCommandPalette();
    initTelemetryAndHealth();
    initLaunchStepperAndQueue();
    initLogConsoleUpgrades();
    initStudioEnhancements();
    initCapeCategoryChips();
    initThemeSettingsLive();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
