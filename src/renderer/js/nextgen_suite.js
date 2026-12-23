/**
 * VIDUIT Launcher — Liquid-Butter Interactions & Nexus Pro Lab Toolkit
 * Real, working utilities persisted in localStorage (zero fake stubs).
 */
(function () {
  const api = window.electronAPI;
  const UI_PREF_KEY = 'viduit_ui_studio_prefs';
  const WAYPOINT_KEY = 'viduit_waypoints';
  const NOTE_KEY = 'viduit_session_notes';
  const TODO_KEY = 'viduit_session_todos';
  const SEED_KEY = 'viduit_seed_book';

  const DEFAULT_PREFS = {
    theme: 'cyberpunk',
    surface: 'glass',
    tone: 'crisp',
    bgPreset: 'theme',
    bgCustom: '',
    bgBlur: 0,
    bgDim: 0.20,
    glassAlpha: 0.20,
    radius: 10,
    motion: 'snappy',
    sheen: false,
    ripple: false,
    muted: false
  };

  const BG_PRESETS = {
    theme: { label: 'Auto (Match Theme Biome)', css: 'auto' },
    nether: { label: 'Nether Fortress', css: "url('assets/wallpapers/nether.jpg')" },
    cyber_end: { label: 'Cyber End City', css: "url('assets/wallpapers/cyber_end.jpg')" },
    overworld: { label: 'Overworld Plains', css: "url('assets/wallpapers/overworld.jpg')" },
    deep_dark: { label: 'Deep Dark City', css: "url('assets/wallpapers/deep_dark.jpg')" },
    ice_peaks: { label: 'Frozen Ice Peaks', css: "url('assets/wallpapers/ice_peaks.jpg')" },
    badlands: { label: 'Badlands Mesa', css: "url('assets/wallpapers/badlands.jpg')" },
    cherry_grove: { label: 'Cherry Blossom', css: "url('assets/wallpapers/cherry_grove.jpg')" },
    solid_only: { label: 'Solid Color Only', css: 'none' }
  };

  const THEME_BIOMES = {
    cyberpunk: 'assets/wallpapers/cyber_end.jpg',
    ironman: 'assets/wallpapers/nether.jpg',
    swiss: 'assets/wallpapers/overworld.jpg',
    dark: 'assets/wallpapers/deep_dark.jpg',
    slate: 'assets/wallpapers/ice_peaks.jpg',
    sand: 'assets/wallpapers/badlands.jpg'
  };

  const LIGHT_THEMES = new Set(['swiss', 'slate', 'sand']);

  function playTonePreview(tone) {
    if (prefs.muted || tone === 'muted') return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const map = {
        crisp: { f: 680, type: 'triangle', d: 0.06 },
        cyber: { f: 920, type: 'sawtooth', d: 0.07 },
        soft: { f: 420, type: 'sine', d: 0.09 },
        retro: { f: 560, type: 'square', d: 0.06 }
      };
      const cfg = map[tone] || map.crisp;
      osc.type = cfg.type;
      osc.frequency.value = cfg.f;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + cfg.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + cfg.d);
    } catch {}
  }

  const MASTER_THEMES = [
    { id: 'cyberpunk', name: 'Cyberpunk', grad: 'linear-gradient(90deg,#fcee0a,#05d9e8,#ff2a6d)' },
    { id: 'ironman', name: 'Iron Man', grad: 'linear-gradient(90deg,#c1121f,#f4b942,#56cfe1)' },
    { id: 'swiss', name: 'Light Stone', grad: 'linear-gradient(90deg,#ecece6,#dff54c,#111111)' },
    { id: 'dark', name: 'Matte Dark', grad: '#1e2024' },
    { id: 'slate', name: 'Cool Slate', grad: 'linear-gradient(90deg,#d5dfe5,#0e7490)' },
    { id: 'sand', name: 'Warm Sand', grad: 'linear-gradient(90deg,#e5dac9,#e7cf63)' }
  ];

  const SURFACES = [
    { id: 'glass', name: 'Glassmorphism' },
    { id: 'neumo', name: 'Neomorphism' },
    { id: 'solid', name: 'Solidimorphism' },
    { id: 'bold', name: 'Bold / Hard-Edge' }
  ];

  function loadJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || '') ?? fallback; } catch { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  const prefs = { ...DEFAULT_PREFS, ...loadJSON(UI_PREF_KEY, {}) };

  function applyBackground() {
    let bg = document.getElementById('viduit-custom-bg');
    let dim = document.getElementById('viduit-custom-bg-dim');
    if (!bg) {
      bg = document.createElement('div');
      bg.id = 'viduit-custom-bg';
      document.body.prepend(bg);
    }
    if (!dim) {
      dim = document.createElement('div');
      dim.id = 'viduit-custom-bg-dim';
      bg.after(dim);
    }
    const preset = BG_PRESETS[prefs.bgPreset] || BG_PRESETS.theme;
    const isLight = LIGHT_THEMES.has(prefs.theme);
    const tintRgb = isLight ? '245, 247, 248' : '6, 9, 16';
    const dimAlpha = prefs.bgDim ?? (isLight ? 0.24 : 0.30);

    if (prefs.bgCustom) {
      bg.style.backgroundImage = `url("${prefs.bgCustom.replace(/"/g, '%22')}")`;
      bg.style.backgroundSize = 'cover';
      bg.style.display = 'block';
      dim.style.display = 'block';
      document.body.classList.add('has-custom-bg');
    } else if (preset.css === 'auto') {
      const biomePath = THEME_BIOMES[prefs.theme] || THEME_BIOMES.cyberpunk;
      bg.style.backgroundImage = `url('${biomePath}')`;
      bg.style.backgroundSize = 'cover';
      bg.style.display = 'block';
      dim.style.display = 'block';
      document.body.classList.add('has-custom-bg');
    } else if (preset.css !== 'none') {
      bg.style.backgroundImage = preset.css;
      bg.style.backgroundSize = 'cover';
      bg.style.display = 'block';
      dim.style.display = 'block';
      document.body.classList.add('has-custom-bg');
    } else {
      bg.style.display = 'none';
      dim.style.display = 'none';
      document.body.classList.remove('has-custom-bg');
    }
    bg.style.setProperty('--viduit-bg-blur', `${prefs.bgBlur || 0}px`);
    dim.style.background = `rgba(${tintRgb}, ${dimAlpha})`;
  }

  function applyPrefs() {
    document.body.setAttribute('data-master-theme', prefs.theme || 'cyberpunk');
    document.body.setAttribute('data-surface', prefs.surface || 'glass');
    document.documentElement.style.setProperty('--viduit-glass-alpha', String(prefs.glassAlpha));
    document.documentElement.style.setProperty('--viduit-radius-scale', `${prefs.radius}px`);
    document.body.classList.toggle('ui-motion-snappy', prefs.motion === 'snappy');
    document.body.classList.toggle('ui-motion-eco', prefs.motion === 'eco');
    document.body.classList.toggle('ui-sheen-on', Boolean(prefs.sheen));
    if (window.soundEngine) window.soundEngine.muted = Boolean(prefs.muted);
    applyBackground();
    saveJSON(UI_PREF_KEY, prefs);
  }

  function copyText(txt) {
    navigator.clipboard?.writeText(txt).then(
      () => window.toast?.success('Copied', txt.length > 40 ? `${txt.slice(0, 40)}...` : txt),
      () => window.toast?.info('Copy', txt)
    );
  }

  // Pointer-tracked specular sheen + water click ripple
  function initButterButtonPhysics() {
    document.addEventListener('pointermove', (e) => {
      if (!prefs.sheen || document.body.classList.contains('low-spec-ui')) return;
      const target = e.target.closest('button, .sidebar-item, .engine-card, .inst-row-card');
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${e.clientX - r.left}px`);
      target.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
      if (!prefs.ripple || prefs.motion === 'eco' || document.body.classList.contains('low-spec-ui')) return;
      const target = e.target.closest('button, .sidebar-item, .loader-pill, .cape-cat-chip, .nexus-tab-btn');
      if (!target || target.disabled) return;
      const r = target.getBoundingClientRect();
      const size = Math.max(r.width, r.height) * 0.65;
      const rip = document.createElement('span');
      rip.className = 'viduit-ripple';
      rip.style.width = `${size}px`;
      rip.style.height = `${size}px`;
      rip.style.left = `${e.clientX - r.left - size / 2}px`;
      rip.style.top = `${e.clientY - r.top - size / 2}px`;
      target.appendChild(rip);
      rip.addEventListener('animationend', () => rip.remove());
    }, { passive: true });
  }

  // Inject Nexus Pro Lab button in titlebar & modal
  function mountNexusProLab() {
    const rightBar = document.querySelector('.titlebar-right');
    const logsLink = document.getElementById('link-view-logs');
    if (rightBar && !document.getElementById('btn-open-theme-lab')) {
      const tbtn = document.createElement('button');
      tbtn.type = 'button';
      tbtn.id = 'btn-open-theme-lab';
      tbtn.className = 'titlebar-chip-btn';
      tbtn.title = 'Switch Theme';
      tbtn.textContent = 'Themes';
      tbtn.addEventListener('click', () => window.openNexusProLab?.('studio'));
      rightBar.insertBefore(tbtn, logsLink || rightBar.firstChild);
    }
    if (rightBar && !document.getElementById('btn-open-nexus-lab')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-open-nexus-lab';
      btn.className = 'titlebar-chip-btn';
      btn.title = 'Open Tools (Ctrl+Shift+P)';
      btn.textContent = 'Tools';
      rightBar.insertBefore(btn, logsLink || rightBar.firstChild);
    }

    if (document.getElementById('modal-nexus-lab')) return;
    const modal = document.createElement('div');
    modal.id = 'modal-nexus-lab';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="nexus-pro-card">
        <div class="nexus-header">
          <div>
            <h3 class="modal-title" style="margin: 0; font-size: 15px;">Tools &amp; Preferences</h3>
            <div class="muted-ink-caption" style="margin-top: 2px;">PvP tester, calculators, waypoints, notes, and appearance</div>
          </div>
          <button type="button" id="btn-close-nexus-lab" class="btn-mini-chip">ESC</button>
        </div>
        <div class="nexus-tabs">
          <button type="button" class="nexus-tab-btn active" data-ntab="pvp">PvP &amp; Commands</button>
          <button type="button" class="nexus-tab-btn" data-ntab="world">World Calcs</button>
          <button type="button" class="nexus-tab-btn" data-ntab="extras">Extras+</button>
          <button type="button" class="nexus-tab-btn" data-ntab="notes">Waypoints &amp; Notes</button>
          <button type="button" class="nexus-tab-btn" data-ntab="studio">Themes &amp; Materials</button>
        </div>
        <div id="nexus-body" class="nexus-body"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const openLab = (tab = 'pvp') => {
      modal.style.display = 'flex';
      modal.classList.add('active');
      renderTab(tab);
    };
    const closeLab = () => {
      modal.classList.remove('active');
      modal.style.display = 'none';
    };

    document.getElementById('btn-open-nexus-lab')?.addEventListener('click', () => openLab('pvp'));
    document.getElementById('btn-close-nexus-lab')?.addEventListener('click', closeLab);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeLab(); });
    modal.querySelectorAll('.nexus-tab-btn').forEach((tb) => {
      tb.addEventListener('click', () => {
        modal.querySelectorAll('.nexus-tab-btn').forEach((x) => x.classList.remove('active'));
        tb.classList.add('active');
        renderTab(tb.dataset.ntab);
      });
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        openLab('pvp');
      } else if (e.key === 'Escape' && modal.classList.contains('active')) {
        closeLab();
      }
    });

    window.openNexusProLab = openLab;
  }

  function renderTab(tab) {
    const body = document.getElementById('nexus-body');
    if (!body) return;
    body.innerHTML = '';

    if (tab === 'pvp') {
      // 1. Live CPS Tester
      const cpsPanel = panel('Live CPS Click Tester', `
        <button type="button" id="nx-cps-pad" class="nexus-cps-pad">CLICK FAST HERE (5s Test)</button>
        <div class="nexus-row" style="justify-content: space-between;">
          <span class="nexus-output" id="nx-cps-out" style="flex:1;">CPS: 0.0 • Peak: 0.0 • Left: 5.0s</span>
          <button type="button" id="nx-cps-reset" class="btn-mini-chip">Reset</button>
        </div>
      `);
      // 2. MOTD / Color Code Builder
      const motdPanel = panel('MOTD & § Color Code Builder', `
        <input id="nx-motd-in" class="nexus-input" value="§b§lVIDUIT §fSurvival §a1.21.11" />
        <div id="nx-motd-prev" class="nexus-motd-preview"></div>
        <div class="nexus-row">
          <button type="button" class="btn-mini-chip" data-cc="§b">Aqua</button>
          <button type="button" class="btn-mini-chip" data-cc="§a">Green</button>
          <button type="button" class="btn-mini-chip" data-cc="§6">Gold</button>
          <button type="button" class="btn-mini-chip" data-cc="§c">Red</button>
          <button type="button" class="btn-mini-chip" data-cc="§l">Bold</button>
          <button type="button" id="nx-motd-copy" class="btn-mini-chip">Copy</button>
        </div>
      `);
      // 3. Command Generator
      const cmdPanel = panel('Quick Command Generator', `
        <div class="nexus-row">
          <select id="nx-cmd-type" class="nexus-input">
            <option value="give">/give item</option>
            <option value="effect">/effect buff</option>
            <option value="tp">/tp coords</option>
            <option value="gamemode">/gamemode</option>
          </select>
          <input id="nx-cmd-arg" class="nexus-input" value="diamond_sword" placeholder="item / effect / coords" />
          <input id="nx-cmd-amt" class="nexus-input" style="max-width:70px;" value="1" />
        </div>
        <div id="nx-cmd-out" class="nexus-output">/give @p minecraft:diamond_sword 1</div>
        <button type="button" id="nx-cmd-copy" class="btn-mini-chip">Copy Command</button>
      `);
      // 4. Break Reminder Timer
      const timerPanel = panel('Session Break Timer', `
        <div class="nexus-row">
          <input id="nx-timer-min" class="nexus-input" type="number" min="5" max="240" value="45" />
          <button type="button" id="nx-timer-start" class="btn-mini-chip">Start Reminder</button>
        </div>
        <div id="nx-timer-status" class="nexus-output">Ready (minutes)</div>
      `);
      body.append(cpsPanel, motdPanel, cmdPanel, timerPanel);

      // Wire CPS
      let clicks = [], peak = 0, running = false, startAt = 0, raf = null;
      const pad = cpsPanel.querySelector('#nx-cps-pad');
      const out = cpsPanel.querySelector('#nx-cps-out');
      const tick = () => {
        if (!running) return;
        const elapsed = (Date.now() - startAt) / 1000;
        const left = Math.max(0, 5 - elapsed);
        const cps = elapsed > 0.1 ? clicks.length / Math.min(elapsed, 5) : clicks.length;
        if (cps > peak) peak = cps;
        out.textContent = `CPS: ${cps.toFixed(1)} • Peak: ${peak.toFixed(1)} • Left: ${left.toFixed(1)}s`;
        if (left <= 0) {
          running = false;
          pad.textContent = `DONE! ${(clicks.length / 5).toFixed(1)} CPS — Click to retry`;
        } else {
          raf = requestAnimationFrame(tick);
        }
      };
      pad.addEventListener('click', () => {
        if (!running) { clicks = []; peak = 0; running = true; startAt = Date.now(); pad.textContent = 'GO! KEEP CLICKING!'; tick(); }
        clicks.push(Date.now());
      });
      cpsPanel.querySelector('#nx-cps-reset').addEventListener('click', () => {
        running = false; cancelAnimationFrame(raf); clicks = []; peak = 0;
        pad.textContent = 'CLICK FAST HERE (5s Test)';
        out.textContent = 'CPS: 0.0 • Peak: 0.0 • Left: 5.0s';
      });

      // Wire MOTD
      const motdIn = motdPanel.querySelector('#nx-motd-in');
      const motdPrev = motdPanel.querySelector('#nx-motd-prev');
      const colors = { '0':'#000','1':'#00a','2':'#0a0','3':'#0aa','4':'#a00','5':'#a0a','6':'#fa0','7':'#aaa','8':'#555','9':'#55f','a':'#5f5','b':'#5ff','c':'#f55','d':'#f5f','e':'#ff5','f':'#fff' };
      const drawMotd = () => {
        motdPrev.innerHTML = '';
        let col = '#fff', bold = false, span = document.createElement('span');
        const txt = motdIn.value;
        for (let i = 0; i < txt.length; i++) {
          if (txt[i] === '§' && i + 1 < txt.length) {
            const c = txt[++i].toLowerCase();
            if (colors[c]) col = colors[c];
            else if (c === 'l') bold = true;
            else if (c === 'r') { col = '#fff'; bold = false; }
            span = document.createElement('span');
            span.style.color = col;
            if (bold) span.style.fontWeight = '800';
            motdPrev.appendChild(span);
          } else {
            if (!span.parentNode) { span.style.color = col; motdPrev.appendChild(span); }
            span.textContent += txt[i];
          }
        }
      };
      motdIn.addEventListener('input', drawMotd);
      drawMotd();
      motdPanel.querySelectorAll('[data-cc]').forEach((b) => b.addEventListener('click', () => { motdIn.value += b.dataset.cc; drawMotd(); motdIn.focus(); }));
      motdPanel.querySelector('#nx-motd-copy').addEventListener('click', () => copyText(motdIn.value));

      // Wire Command Generator
      const cType = cmdPanel.querySelector('#nx-cmd-type');
      const cArg = cmdPanel.querySelector('#nx-cmd-arg');
      const cAmt = cmdPanel.querySelector('#nx-cmd-amt');
      const cOut = cmdPanel.querySelector('#nx-cmd-out');
      const drawCmd = () => {
        const a = (cArg.value || '').trim();
        const n = (cAmt.value || '1').trim();
        if (cType.value === 'give') cOut.textContent = `/give @p minecraft:${a || 'diamond'} ${n}`;
        else if (cType.value === 'effect') cOut.textContent = `/effect give @p minecraft:${a || 'speed'} ${n || 60} 1`;
        else if (cType.value === 'tp') cOut.textContent = `/tp @p ${a || '0 100 0'}`;
        else cOut.textContent = `/gamemode ${a || 'creative'} @p`;
      };
      [cType, cArg, cAmt].forEach((el) => el.addEventListener('input', drawCmd));
      cmdPanel.querySelector('#nx-cmd-copy').addEventListener('click', () => copyText(cOut.textContent));

      // Wire Break Timer
      timerPanel.querySelector('#nx-timer-start').addEventListener('click', () => {
        const mins = Math.max(5, Math.min(240, parseInt(timerPanel.querySelector('#nx-timer-min').value, 10) || 45));
        clearTimeout(window.__viduitBreakTimer);
        window.__viduitBreakTimer = setTimeout(() => {
          window.toast?.info('Break Reminder', `You played ${mins} min — grab water & stretch!`);
        }, mins * 60000);
        timerPanel.querySelector('#nx-timer-status').textContent = `Reminder set for ${mins} minutes.`;
      });
      return;
    }

    if (tab === 'world') {
      const portalPanel = panel('Nether ↔ Overworld Converter', `
        <div class="nexus-row">
          <input id="nx-ox" class="nexus-input" type="number" placeholder="X" value="800" />
          <input id="nx-oz" class="nexus-input" type="number" placeholder="Z" value="-400" />
          <select id="nx-dim" class="nexus-input">
            <option value="toNether">Overworld → Nether</option>
            <option value="toOver">Nether → Overworld</option>
          </select>
        </div>
        <div id="nx-portal-out" class="nexus-output">Nether: X=100, Z=-50</div>
        <button type="button" id="nx-portal-copy" class="btn-mini-chip">Copy /tp Command</button>
      `);
      const chunkPanel = panel('Chunk & .mca Region Finder', `
        <div class="nexus-row">
          <input id="nx-bx" class="nexus-input" type="number" placeholder="Block X" value="1024" />
          <input id="nx-bz" class="nexus-input" type="number" placeholder="Block Z" value="-512" />
        </div>
        <div id="nx-chunk-out" class="nexus-output">Chunk: (64, -32) • Region: r.2.-1.mca</div>
      `);
      const redstonePanel = panel('Redstone Tick ↔ Seconds', `
        <div class="nexus-row">
          <input id="nx-ticks" class="nexus-input" type="number" min="1" value="20" />
          <span class="muted-ink-caption" style="margin:0;">Game Ticks (20t = 1s)</span>
        </div>
        <div id="nx-tick-out" class="nexus-output">1.00s • 10 redstone ticks • 2.5 repeaters</div>
      `);
      const advisorPanel = panel('Live RAM & JVM Advisor', `
        <div id="nx-adv-out" class="nexus-output">Checking host specs...</div>
      `);
      body.append(portalPanel, chunkPanel, redstonePanel, advisorPanel);

      const calcPortal = () => {
        const x = Number(portalPanel.querySelector('#nx-ox').value || 0);
        const z = Number(portalPanel.querySelector('#nx-oz').value || 0);
        const dir = portalPanel.querySelector('#nx-dim').value;
        const rx = dir === 'toNether' ? Math.floor(x / 8) : Math.floor(x * 8);
        const rz = dir === 'toNether' ? Math.floor(z / 8) : Math.floor(z * 8);
        portalPanel.querySelector('#nx-portal-out').textContent = `${dir === 'toNether' ? 'Nether' : 'Overworld'}: X=${rx}, Z=${rz}`;
        portalPanel.querySelector('#nx-portal-copy').onclick = () => copyText(`/tp @p ${rx} ~ ${rz}`);
      };
      portalPanel.querySelectorAll('input,select').forEach((e) => e.addEventListener('input', calcPortal));
      calcPortal();

      const calcChunk = () => {
        const x = Number(chunkPanel.querySelector('#nx-bx').value || 0);
        const z = Number(chunkPanel.querySelector('#nx-bz').value || 0);
        const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
        const rx = Math.floor(x / 512), rz = Math.floor(z / 512);
        chunkPanel.querySelector('#nx-chunk-out').textContent = `Chunk: (${cx}, ${cz}) • Region: r.${rx}.${rz}.mca`;
      };
      chunkPanel.querySelectorAll('input').forEach((e) => e.addEventListener('input', calcChunk));
      calcChunk();

      const calcTick = () => {
        const t = Math.max(1, Number(redstonePanel.querySelector('#nx-ticks').value || 1));
        redstonePanel.querySelector('#nx-tick-out').textContent = `${(t / 20).toFixed(2)}s • ${(t / 2).toFixed(1)} redstone ticks • ${(t / 8).toFixed(2)} repeaters`;
      };
      redstonePanel.querySelector('#nx-ticks').addEventListener('input', calcTick);

      api?.getSystemInfo?.().then((info) => {
        if (!info) return;
        advisorPanel.querySelector('#nx-adv-out').textContent =
          `Host: ${info.totalGB} GB RAM (${info.freeGB} GB free) • Safe Heap: ${info.recommendedRAM} MB • Engine: ${info.recommendedEngine}`;
      }).catch(() => {});
      return;
    }

    if (tab === 'notes') {
      const wpPanel = panel('Saved Waypoints', `
        <div class="nexus-row">
          <input id="nx-wp-name" class="nexus-input" placeholder="Base / End Portal" />
          <input id="nx-wp-x" class="nexus-input" type="number" placeholder="X" style="max-width:66px;" />
          <input id="nx-wp-z" class="nexus-input" type="number" placeholder="Z" style="max-width:66px;" />
          <button type="button" id="nx-wp-add" class="btn-mini-chip">Add</button>
        </div>
        <div id="nx-wp-list" class="nexus-list"></div>
      `);
      const todoPanel = panel('World Todo Checklist', `
        <div class="nexus-row">
          <input id="nx-todo-in" class="nexus-input" placeholder="Build iron farm..." />
          <button type="button" id="nx-todo-add" class="btn-mini-chip">Add</button>
        </div>
        <div id="nx-todo-list" class="nexus-list"></div>
      `);
      const notePanel = panel('Session Notes', `
        <textarea id="nx-notes" class="nexus-input" rows="5" placeholder="Coords, trades, server IP, reminders..."></textarea>
      `);
      const seedPanel = panel('Seed Notebook', `
        <div class="nexus-row">
          <input id="nx-seed-in" class="nexus-input" placeholder="Paste world seed..." />
          <button type="button" id="nx-seed-add" class="btn-mini-chip">Save</button>
        </div>
        <div id="nx-seed-list" class="nexus-list"></div>
      `);
      body.append(wpPanel, todoPanel, notePanel, seedPanel);

      const renderWps = () => {
        const wps = loadJSON(WAYPOINT_KEY, []);
        const list = wpPanel.querySelector('#nx-wp-list');
        list.innerHTML = '';
        wps.forEach((w, i) => {
          const row = document.createElement('div');
          row.className = 'nexus-list-item';
          row.innerHTML = `<span></span><button type="button" class="btn-mini-chip">×</button>`;
          row.firstChild.textContent = `${w.name} (${w.x}, ${w.z} → N:${Math.floor(w.x / 8)},${Math.floor(w.z / 8)})`;
          row.lastChild.onclick = () => { wps.splice(i, 1); saveJSON(WAYPOINT_KEY, wps); renderWps(); };
          list.appendChild(row);
        });
      };
      wpPanel.querySelector('#nx-wp-add').onclick = () => {
        const name = wpPanel.querySelector('#nx-wp-name').value.trim();
        if (!name) return;
        const wps = loadJSON(WAYPOINT_KEY, []);
        wps.push({ name, x: Number(wpPanel.querySelector('#nx-wp-x').value || 0), z: Number(wpPanel.querySelector('#nx-wp-z').value || 0) });
        saveJSON(WAYPOINT_KEY, wps);
        wpPanel.querySelector('#nx-wp-name').value = '';
        renderWps();
      };
      renderWps();

      const renderTodos = () => {
        const items = loadJSON(TODO_KEY, []);
        const list = todoPanel.querySelector('#nx-todo-list');
        list.innerHTML = '';
        items.forEach((it, i) => {
          const row = document.createElement('div');
          row.className = 'nexus-list-item';
          const lbl = document.createElement('label');
          lbl.style.cssText = 'display:flex;align-items:center;gap:6px;cursor:pointer;';
          const chk = document.createElement('input');
          chk.type = 'checkbox'; chk.checked = Boolean(it.done);
          chk.onchange = () => { items[i].done = chk.checked; saveJSON(TODO_KEY, items); renderTodos(); };
          const span = document.createElement('span');
          span.textContent = it.text;
          if (it.done) span.style.textDecoration = 'line-through';
          lbl.append(chk, span);
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'btn-mini-chip'; del.textContent = '×';
          del.onclick = () => { items.splice(i, 1); saveJSON(TODO_KEY, items); renderTodos(); };
          row.append(lbl, del);
          list.appendChild(row);
        });
      };
      todoPanel.querySelector('#nx-todo-add').onclick = () => {
        const text = todoPanel.querySelector('#nx-todo-in').value.trim();
        if (!text) return;
        const items = loadJSON(TODO_KEY, []);
        items.push({ text, done: false });
        saveJSON(TODO_KEY, items);
        todoPanel.querySelector('#nx-todo-in').value = '';
        renderTodos();
      };
      renderTodos();

      const notes = notePanel.querySelector('#nx-notes');
      notes.value = localStorage.getItem(NOTE_KEY) || '';
      notes.addEventListener('input', () => localStorage.setItem(NOTE_KEY, notes.value));

      const renderSeeds = () => {
        const seeds = loadJSON(SEED_KEY, []);
        const list = seedPanel.querySelector('#nx-seed-list');
        list.innerHTML = '';
        seeds.forEach((s, i) => {
          const row = document.createElement('div');
          row.className = 'nexus-list-item';
          const txt = document.createElement('span');
          txt.textContent = s;
          txt.style.cursor = 'pointer';
          txt.onclick = () => copyText(s);
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'btn-mini-chip'; del.textContent = '×';
          del.onclick = () => { seeds.splice(i, 1); saveJSON(SEED_KEY, seeds); renderSeeds(); };
          row.append(txt, del);
          list.appendChild(row);
        });
      };
      seedPanel.querySelector('#nx-seed-add').onclick = () => {
        const s = seedPanel.querySelector('#nx-seed-in').value.trim();
        if (!s) return;
        const seeds = loadJSON(SEED_KEY, []);
        seeds.unshift(s);
        saveJSON(SEED_KEY, seeds);
        seedPanel.querySelector('#nx-seed-in').value = '';
        renderSeeds();
      };
      renderSeeds();
      return;
    }

    if (tab === 'extras') {
      // 1. Speedrun / PvP Stopwatch
      const swPanel = panel('Speedrun Stopwatch', `
        <div id="nx-sw-out" class="nexus-output" style="font-size:16px;text-align:center;">00:00.00</div>
        <div class="nexus-row">
          <button type="button" id="nx-sw-start" class="btn-mini-chip">Start</button>
          <button type="button" id="nx-sw-lap" class="btn-mini-chip">Lap</button>
          <button type="button" id="nx-sw-reset" class="btn-mini-chip">Reset</button>
        </div>
        <div id="nx-sw-laps" class="nexus-list"></div>
      `);
      // 2. Build Material Estimator (blocks -> stacks & shulkers)
      const matPanel = panel('Build Material Calculator', `
        <div class="nexus-row">
          <input id="nx-ml" class="nexus-input" type="number" min="1" value="16" placeholder="L" />
          <input id="nx-mw" class="nexus-input" type="number" min="1" value="16" placeholder="W" />
          <input id="nx-mh" class="nexus-input" type="number" min="1" value="1" placeholder="H" />
        </div>
        <div id="nx-mat-out" class="nexus-output">256 blocks • 4 stacks • 0.15 shulkers</div>
      `);
      // 3. Mouse eDPI & cm/360° Sensitivity Converter
      const dpiPanel = panel('Aim eDPI Converter', `
        <div class="nexus-row">
          <input id="nx-dpi" class="nexus-input" type="number" value="800" placeholder="DPI" />
          <input id="nx-sens" class="nexus-input" type="number" value="100" placeholder="MC %" />
        </div>
        <div id="nx-dpi-out" class="nexus-output">eDPI: 800 • MC 100%</div>
      `);
      // 4. XP Level to Total Points Calculator
      const xpPanel = panel('Minecraft XP Level Calculator', `
        <div class="nexus-row">
          <input id="nx-lvl" class="nexus-input" type="number" min="0" value="30" placeholder="Level" />
        </div>
        <div id="nx-xp-out" class="nexus-output">Level 30 = 1,395 total XP</div>
      `);
      body.append(swPanel, matPanel, dpiPanel, xpPanel);

      let swRun = false, swBase = 0, swElapsed = 0, swRaf = null;
      const fmt = (ms) => {
        const s = Math.floor(ms / 1000);
        const m = Math.floor(s / 60);
        const cs = Math.floor((ms % 1000) / 10);
        return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      };
      const swOut = swPanel.querySelector('#nx-sw-out');
      const swTick = () => {
        if (!swRun) return;
        swOut.textContent = fmt(swElapsed + (performance.now() - swBase));
        swRaf = requestAnimationFrame(swTick);
      };
      swPanel.querySelector('#nx-sw-start').onclick = (e) => {
        if (!swRun) { swRun = true; swBase = performance.now(); e.target.textContent = 'Pause'; swTick(); }
        else { swRun = false; swElapsed += performance.now() - swBase; cancelAnimationFrame(swRaf); e.target.textContent = 'Resume'; }
      };
      swPanel.querySelector('#nx-sw-lap').onclick = () => {
        const item = document.createElement('div');
        item.className = 'nexus-list-item';
        item.textContent = `Lap ${swPanel.querySelector('#nx-sw-laps').children.length + 1}: ${swOut.textContent}`;
        swPanel.querySelector('#nx-sw-laps').prepend(item);
      };
      swPanel.querySelector('#nx-sw-reset').onclick = () => {
        swRun = false; swElapsed = 0; cancelAnimationFrame(swRaf);
        swOut.textContent = '00:00.00';
        swPanel.querySelector('#nx-sw-start').textContent = 'Start';
        swPanel.querySelector('#nx-sw-laps').innerHTML = '';
      };

      const calcMat = () => {
        const b = Math.max(1, Number(matPanel.querySelector('#nx-ml').value || 1))
                * Math.max(1, Number(matPanel.querySelector('#nx-mw').value || 1))
                * Math.max(1, Number(matPanel.querySelector('#nx-mh').value || 1));
        matPanel.querySelector('#nx-mat-out').textContent = `${b.toLocaleString()} blocks • ${(b / 64).toFixed(1)} stacks • ${(b / 1728).toFixed(2)} shulkers`;
      };
      matPanel.querySelectorAll('input').forEach((i) => i.addEventListener('input', calcMat));
      calcMat();

      const calcDpi = () => {
        const dpi = Math.max(50, Number(dpiPanel.querySelector('#nx-dpi').value || 800));
        const sens = Math.max(1, Number(dpiPanel.querySelector('#nx-sens').value || 100));
        const edpi = Math.round(dpi * (sens / 100));
        dpiPanel.querySelector('#nx-dpi-out').textContent = `eDPI: ${edpi} • MC ${sens}% @ ${dpi} DPI`;
      };
      dpiPanel.querySelectorAll('input').forEach((i) => i.addEventListener('input', calcDpi));
      calcDpi();

      const calcXp = () => {
        const L = Math.max(0, Math.floor(Number(xpPanel.querySelector('#nx-lvl').value || 0)));
        const xp = L <= 16 ? L * L + 6 * L : (L <= 31 ? Math.round(2.5 * L * L - 40.5 * L + 360) : Math.round(4.5 * L * L - 162.5 * L + 2220));
        xpPanel.querySelector('#nx-xp-out').textContent = `Level ${L} = ${xp.toLocaleString()} total XP`;
      };
      xpPanel.querySelector('#nx-lvl').addEventListener('input', calcXp);
      calcXp();
      return;
    }

    if (tab === 'studio') {
      const swatches = MASTER_THEMES.map((t) =>
        `<button type="button" class="theme-swatch-btn ${prefs.theme === t.id ? 'active' : ''}" data-mtheme="${t.id}">
          <span class="theme-swatch-orb" style="background:${t.grad}"></span>
          <span>${t.name}</span>
        </button>`
      ).join('');
      const surfChips = SURFACES.map((s) =>
        `<button type="button" class="surface-chip-btn ${prefs.surface === s.id ? 'active' : ''}" data-surface="${s.id}">${s.name}</button>`
      ).join('');
      const themePanel = panel('Color Themes', `
        <div class="theme-swatch-grid">${swatches}</div>
      `);
      const surfacePanel = panel('Material Style (Every Button & Card)', `
        <div class="surface-grid">${surfChips}</div>
        <div class="nexus-row">
          <button type="button" id="nx-export-theme" class="btn-mini-chip" style="flex:1;">Copy Preset JSON</button>
          <button type="button" id="nx-import-theme" class="btn-mini-chip" style="flex:1;">Paste / Import JSON</button>
        </div>
        <input id="nx-import-input" class="nexus-input" placeholder='Paste preset JSON here...' style="display:none;" />
      `);
      const uiPanel = panel('Glass, Tone & Motion', `
        <label class="muted-ink-caption">Glass Opacity: <strong id="nx-alpha-lbl">${Math.round(prefs.glassAlpha * 100)}%</strong></label>
        <input id="nx-alpha" type="range" min="0.06" max="0.65" step="0.02" value="${prefs.glassAlpha}" />
        <label class="muted-ink-caption">Corner Radius: <strong id="nx-rad-lbl">${prefs.radius}px</strong></label>
        <input id="nx-rad" type="range" min="0" max="24" step="1" value="${prefs.radius}" />
        <label class="muted-ink-caption">Sound Tone Pack</label>
        <select id="nx-tone" class="nexus-input">
          <option value="crisp" ${prefs.tone === 'crisp' ? 'selected' : ''}>Crisp</option>
          <option value="cyber" ${prefs.tone === 'cyber' ? 'selected' : ''}>Cyber</option>
          <option value="soft" ${prefs.tone === 'soft' ? 'selected' : ''}>Soft</option>
          <option value="retro" ${prefs.tone === 'retro' ? 'selected' : ''}>Retro</option>
        </select>
        <label class="muted-ink-caption">Animation Feel</label>
        <select id="nx-motion" class="nexus-input">
          <option value="butter" ${prefs.motion === 'butter' ? 'selected' : ''}>Smooth</option>
          <option value="snappy" ${prefs.motion === 'snappy' ? 'selected' : ''}>Snappy</option>
          <option value="eco" ${prefs.motion === 'eco' ? 'selected' : ''}>Eco / Off</option>
        </select>
        <label class="nexus-row"><input type="checkbox" id="nx-mute" ${prefs.muted ? 'checked' : ''} /> <span>Mute UI Sounds</span></label>
        <button type="button" id="nx-reset-ui" class="btn-mini-chip">Reset Default</button>
      `);
      const bgChips = Object.entries(BG_PRESETS).map(([k, v]) =>
        `<button type="button" class="surface-chip-btn ${prefs.bgPreset === k && !prefs.bgCustom ? 'active' : ''}" data-bgpreset="${k}">${v.label}</button>`
      ).join('');
      const bgPanel = panel('Custom Background', `
        <div class="surface-grid">${bgChips}</div>
        <div class="nexus-row">
          <input id="nx-bg-url" class="nexus-input" placeholder="Paste image URL (https://...)" />
          <button type="button" id="nx-bg-apply-url" class="btn-mini-chip">Set</button>
        </div>
        <div class="nexus-row">
          <label class="btn-mini-chip" style="flex:1;text-align:center;cursor:pointer;">Upload Image<input id="nx-bg-file" type="file" accept="image/*" style="display:none;" /></label>
          <button type="button" id="nx-bg-clear" class="btn-mini-chip">Clear</button>
        </div>
        <label class="muted-ink-caption">Blur: <strong id="nx-blur-lbl">${prefs.bgBlur || 0}px</strong></label>
        <input id="nx-bg-blur" type="range" min="0" max="20" step="1" value="${prefs.bgBlur || 0}" />
        <label class="muted-ink-caption">Dim: <strong id="nx-dim-lbl">${Math.round((prefs.bgDim ?? 0.2) * 100)}%</strong></label>
        <input id="nx-bg-dim" type="range" min="0" max="0.75" step="0.05" value="${prefs.bgDim ?? 0.2}" />
      `);
      body.append(themePanel, surfacePanel, bgPanel, uiPanel);

      bgPanel.querySelectorAll('[data-bgpreset]').forEach((b) => {
        b.onclick = () => {
          prefs.bgPreset = b.dataset.bgpreset;
          prefs.bgCustom = '';
          applyPrefs();
          window.toast?.success('Wallpaper Updated', BG_PRESETS[prefs.bgPreset]?.label || 'Theme Default');
          renderTab('studio');
        };
      });
      bgPanel.querySelector('#nx-bg-apply-url').onclick = () => {
        let u = bgPanel.querySelector('#nx-bg-url').value.trim();
        if (!u) return;
        if (/^[a-zA-Z]:[\\/]/.test(u)) u = `file:///${u.replace(/\\/g, '/')}`;
        prefs.bgCustom = u;
        applyPrefs();
        window.toast?.success('Wallpaper Applied', 'Custom wallpaper URL loaded.');
        renderTab('studio');
      };
      bgPanel.querySelector('#nx-bg-file').onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const rawUrl = String(reader.result || '');
          const img = new Image();
          img.onload = () => {
            try {
              const maxW = 1920;
              const maxH = 1080;
              const scale = Math.min(1, maxW / img.width, maxH / img.height);
              const cv = document.createElement('canvas');
              cv.width = Math.max(1, Math.round(img.width * scale));
              cv.height = Math.max(1, Math.round(img.height * scale));
              cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
              prefs.bgCustom = cv.toDataURL('image/jpeg', 0.84);
            } catch {
              prefs.bgCustom = rawUrl;
            }
            applyPrefs();
            window.toast?.success('Wallpaper Applied', `Loaded "${file.name}".`);
            renderTab('studio');
          };
          img.onerror = () => {
            prefs.bgCustom = rawUrl;
            applyPrefs();
            renderTab('studio');
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      };
      bgPanel.querySelector('#nx-bg-clear').onclick = () => {
        prefs.bgCustom = '';
        prefs.bgPreset = 'theme';
        applyPrefs();
        window.toast?.info('Wallpaper Cleared', 'Restored theme default background.');
        renderTab('studio');
      };
      bgPanel.querySelector('#nx-bg-blur').oninput = (e) => { prefs.bgBlur = Number(e.target.value); bgPanel.querySelector('#nx-blur-lbl').textContent = `${prefs.bgBlur}px`; applyBackground(); saveJSON(UI_PREF_KEY, prefs); };
      bgPanel.querySelector('#nx-bg-dim').oninput = (e) => { prefs.bgDim = Number(e.target.value); bgPanel.querySelector('#nx-dim-lbl').textContent = `${Math.round(prefs.bgDim * 100)}%`; applyBackground(); saveJSON(UI_PREF_KEY, prefs); };

      themePanel.querySelectorAll('[data-mtheme]').forEach((b) => {
        b.onclick = () => { prefs.theme = b.dataset.mtheme; applyPrefs(); playTonePreview(prefs.tone); renderTab('studio'); };
      });
      surfacePanel.querySelectorAll('[data-surface]').forEach((b) => {
        b.onclick = () => { prefs.surface = b.dataset.surface; applyPrefs(); playTonePreview(prefs.tone); renderTab('studio'); };
      });
      surfacePanel.querySelector('#nx-export-theme').onclick = () => copyText(JSON.stringify({ theme: prefs.theme, surface: prefs.surface, tone: prefs.tone, glassAlpha: prefs.glassAlpha, radius: prefs.radius }));
      const impIn = surfacePanel.querySelector('#nx-import-input');
      surfacePanel.querySelector('#nx-import-theme').onclick = () => {
        if (impIn.style.display === 'none') { impIn.style.display = 'block'; impIn.focus(); return; }
        try {
          const parsed = JSON.parse(impIn.value.trim());
          if (parsed.theme && MASTER_THEMES.some((t) => t.id === parsed.theme)) prefs.theme = parsed.theme;
          if (parsed.surface && SURFACES.some((s) => s.id === parsed.surface)) prefs.surface = parsed.surface;
          if (typeof parsed.glassAlpha === 'number') prefs.glassAlpha = Math.max(0.06, Math.min(0.65, parsed.glassAlpha));
          if (typeof parsed.radius === 'number') prefs.radius = Math.max(0, Math.min(24, parsed.radius));
          if (parsed.tone) prefs.tone = parsed.tone;
          applyPrefs();
          renderTab('studio');
          window.toast?.success('Preset Imported', 'Applied custom theme preset.');
        } catch {
          window.toast?.error('Invalid Preset', 'Paste valid JSON exported from Copy Preset JSON.');
        }
      };
      uiPanel.querySelector('#nx-tone').onchange = (e) => { prefs.tone = e.target.value; applyPrefs(); playTonePreview(prefs.tone); };
      uiPanel.querySelector('#nx-alpha').oninput = (e) => {
        prefs.glassAlpha = Number(e.target.value);
        uiPanel.querySelector('#nx-alpha-lbl').textContent = `${Math.round(prefs.glassAlpha * 100)}%`;
        applyPrefs();
      };
      uiPanel.querySelector('#nx-rad').oninput = (e) => {
        prefs.radius = Number(e.target.value);
        uiPanel.querySelector('#nx-rad-lbl').textContent = `${prefs.radius}px`;
        applyPrefs();
      };
      uiPanel.querySelector('#nx-motion').onchange = (e) => { prefs.motion = e.target.value; applyPrefs(); };
      uiPanel.querySelector('#nx-mute').onchange = (e) => { prefs.muted = e.target.checked; applyPrefs(); };
      uiPanel.querySelector('#nx-reset-ui').onclick = () => {
        Object.assign(prefs, DEFAULT_PREFS);
        applyPrefs();
        renderTab('studio');
      };
      return;
    }
  }

  function panel(title, innerHtml) {
    const el = document.createElement('div');
    el.className = 'nexus-panel';
    el.innerHTML = `<h4>${title}</h4>${innerHtml}`;
    return el;
  }

  function initAnimatedSplash() {
    const splash = document.getElementById('splash-loading-screen');
    const bar = document.getElementById('splash-bar');
    const pct = document.getElementById('splash-percent');
    const status = document.getElementById('splash-status');
    if (!splash) return;

    const steps = [
      { id: 'mem', p: 20, msg: 'Scanning system memory...' },
      { id: 'java', p: 42, msg: 'Matching Java runtimes...' },
      { id: 'skin', p: 64, msg: 'Syncing skins & capes...' },
      { id: 'mods', p: 84, msg: 'Indexing mod loaders...' },
      { id: 'ui', p: 100, msg: `Ready (${prefs.theme.toUpperCase()} / ${prefs.surface.toUpperCase()})` }
    ];
    let done = false;
    const hideSplash = () => {
      if (done) return;
      done = true;
      splash.style.transition = 'opacity 0.28s ease';
      splash.style.opacity = '0';
      setTimeout(() => { splash.style.display = 'none'; }, 290);
    };
    splash.addEventListener('click', hideSplash);

    steps.forEach((st, idx) => {
      setTimeout(() => {
        if (done) return;
        if (bar) bar.style.width = `${st.p}%`;
        if (pct) pct.textContent = `${st.p}%`;
        if (status) status.textContent = st.msg;
        splash.querySelectorAll('.splash-step-chip').forEach((chip, ci) => {
          chip.classList.toggle('done', ci < idx);
          chip.classList.toggle('active', ci === idx);
        });
        if (idx === steps.length - 1) setTimeout(hideSplash, 260);
      }, idx * 240);
    });
  }

  function boot() {
    window.setViduitTheme = (id) => {
      if (MASTER_THEMES.some((t) => t.id === id)) { prefs.theme = id; applyPrefs(); playTonePreview(prefs.tone); }
    };
    window.setViduitSurface = (id) => {
      if (SURFACES.some((s) => s.id === id)) { prefs.surface = id; applyPrefs(); playTonePreview(prefs.tone); }
    };
    applyPrefs();
    initAnimatedSplash();
    initButterButtonPhysics();
    mountNexusProLab();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
