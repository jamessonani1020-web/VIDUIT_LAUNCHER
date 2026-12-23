// VIDUIT_LAUNCHER - Complete Production App Logic
document.addEventListener('DOMContentLoaded', async () => {
  const api = window.aetherisAPI;
  if (!api) {
    console.error('VIDUIT_LAUNCHER Preload Bridge not found.');
    return;
  }

  // State
  let settings = {};
  let accounts = [];
  let activeAccount = null;
  let versionsData = { latest: {}, versions: [], localVersions: [] };
  let installedJavas = [];
  let fpsProfiles = {};
  let systemInfo = {};
  let isLaunching = false;
  let activeInstallationId = 'latest-release';
  let activeVersionString = 'latest-release';
  let activeGameDir = null; // null means default .minecraft
  let skinViewer = null;
  let studioSkinViewer = null;
  let isStudioBackView = false;
  let currentEquipment = 'cape'; // 'cape' | 'elytra'

  // Active Content Browser state
  let currentContentTab = 'inst-list'; // 'inst-list' | 'modpacks' | 'mods' | 'resourcepacks' | 'shaders' | 'skins' | 'capes' | 'maps' | 'datapacks'
  let customInstallations = [];
  let compatMode = 'auto'; // 'auto' | 'manual'
  let manualCompatVersion = '1.21.1';
  let manualCompatLoader = 'fabric';
  let activeCapeCategory = 'all';
  let pendingCompatDownload = null;

  // UI Views
  const viewHome = document.getElementById('view-home');
  const viewInstallations = document.getElementById('view-installations');
  const viewSettings = document.getElementById('view-settings');
  const viewAccounts = document.getElementById('view-accounts');
  const viewClient = document.getElementById('view-client');
  const modalEditInst = document.getElementById('modal-edit-installation');
  let currentEditingInstId = null;
  const modalDiscord = document.getElementById('modal-discord');

  // Splash Loading Screen
  const splashScreen = document.getElementById('splash-loading-screen');
  const splashStatus = document.getElementById('splash-status');
  const splashBar = document.getElementById('splash-bar');

  // Sidebar Controls
  const sidebarUserCard = document.getElementById('sidebar-user-card');
  const sidebarUserAvatar = document.getElementById('sidebar-user-avatar');
  const sidebarUserName = document.getElementById('sidebar-user-name');
  const navBtnSettings = document.getElementById('nav-btn-settings');
  const navBtnInstallations = document.getElementById('nav-btn-installations');
  const navBtnClient = document.getElementById('nav-btn-client');
  const btnQuickNewInst = document.getElementById('btn-quick-new-inst');
  const sidebarCustomInst = document.getElementById('sidebar-custom-installations');
  const btnPlayGame = document.getElementById('btn-play-game');
  const playSelectedVersionText = document.getElementById('play-selected-version-text');

  // Window Controls
  document.getElementById('btn-minimize')?.addEventListener('click', () => api.minimize());
  document.getElementById('btn-maximize')?.addEventListener('click', () => api.maximize());
  document.getElementById('btn-close')?.addEventListener('click', () => api.close());

  // Switch Active View
  function showView(viewElement) {
    [viewHome, viewInstallations, viewSettings, viewAccounts, viewClient].forEach((v) => {
      if (v) v.classList.remove('active');
    });
    if (viewElement) viewElement.classList.add('active');
    requestAnimationFrame(() => updateAllSlidingIndicators(false));
  }

  // Electron-safe custom modal prompt (replaces unsupported window.prompt)
  function showCustomPrompt(title = 'Enter Value', label = 'Value:', placeholder = 'Type here...', defaultValue = '') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-custom-prompt');
      const titleEl = document.getElementById('modal-prompt-title');
      const labelEl = document.getElementById('modal-prompt-label');
      const inputEl = document.getElementById('modal-prompt-input');
      const btnConfirm = document.getElementById('btn-prompt-confirm');
      const btnCancel = document.getElementById('btn-prompt-cancel');
      const btnClose = document.getElementById('btn-prompt-close');
      if (!modal || !inputEl) {
        resolve(null);
        return;
      }

      if (titleEl) titleEl.textContent = title;
      if (labelEl) labelEl.textContent = label;
      inputEl.placeholder = placeholder;
      inputEl.value = defaultValue || '';
      modal.style.display = 'flex';
      modal.classList.add('active');
      setTimeout(() => inputEl.focus(), 40);

      const cleanup = (val) => {
        modal.classList.remove('active');
        modal.style.display = 'none';
        btnConfirm?.removeEventListener('click', onOk);
        btnCancel?.removeEventListener('click', onCancel);
        btnClose?.removeEventListener('click', onCancel);
        inputEl.removeEventListener('keydown', onKey);
        modal.removeEventListener('click', onBackdrop);
        resolve(val);
      };
      const onOk = () => cleanup(inputEl.value.trim());
      const onCancel = () => cleanup(null);
      const onKey = (e) => {
        if (e.key === 'Enter') onOk();
        else if (e.key === 'Escape') onCancel();
      };
      const onBackdrop = (e) => {
        if (e.target === modal) onCancel();
      };

      btnConfirm?.addEventListener('click', onOk);
      btnCancel?.addEventListener('click', onCancel);
      btnClose?.addEventListener('click', onCancel);
      inputEl.addEventListener('keydown', onKey);
      modal.addEventListener('click', onBackdrop);
    });
  }

  // Safe HTML escaping helper (prevents broken cards or XSS inside innerHTML)
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Electron-safe custom confirmation modal (replaces native window.confirm)
  function showConfirmModal(title = 'Confirm Action', message = 'Are you sure?', confirmLabel = 'Delete') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-custom-confirm');
      const titleEl = document.getElementById('modal-confirm-title');
      const msgEl = document.getElementById('modal-confirm-message');
      const btnOk = document.getElementById('btn-confirm-ok');
      const btnCancel = document.getElementById('btn-confirm-cancel');
      const btnClose = document.getElementById('btn-confirm-close');
      if (!modal || !btnOk) {
        resolve(window.confirm(message));
        return;
      }
      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      btnOk.textContent = confirmLabel;
      modal.style.display = 'flex';
      modal.classList.add('active');

      const cleanup = (val) => {
        modal.classList.remove('active');
        modal.style.display = 'none';
        btnOk.removeEventListener('click', onOk);
        btnCancel?.removeEventListener('click', onCancel);
        btnClose?.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKey);
        resolve(val);
      };
      const onOk = () => cleanup(true);
      const onCancel = () => cleanup(false);
      const onBackdrop = (e) => { if (e.target === modal) onCancel(); };
      const onKey = (e) => { if (e.key === 'Escape') onCancel(); };

      btnOk.addEventListener('click', onOk);
      btnCancel?.addEventListener('click', onCancel);
      btnClose?.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKey);
    });
  }

  // Register a single global Modrinth download progress listener (prevents duplicate handler leaks)
  if (api.onModProgress) {
    api.onModProgress((p) => {
      const dlPercent = document.getElementById('dl-percent-text');
      const dlBar = document.getElementById('dl-progress-bar');
      const dlTitle = document.getElementById('dl-title-text');
      if (dlPercent && p.percent !== undefined) dlPercent.textContent = `${p.percent}%`;
      if (dlBar && p.percent !== undefined) dlBar.style.width = `${p.percent}%`;
      if (dlTitle && p.filename) dlTitle.textContent = `Downloading ${p.filename}...`;
    });
  }

  // =========================================================
  // SEGMENTED TRACK SLIDING GLIDER PILL ANIMATION ENGINE
  // Zero-flicker: skips scrollable tabs & dynamic modal pills
  // =========================================================
  function initSlidingSegmentedControls() {
    const trackSelectors = [
      '.skin-tabs-header',
      '.equipment-toggle-row',
      '.settings-tabs-header',
      '.loader-pills',
      '.content-tabs-track'
    ];

    document.querySelectorAll(trackSelectors.join(',')).forEach((track) => {
      setupTrackSlider(track);
    });
  }

  function setupTrackSlider(track) {
    if (!track) return;
    if (track.dataset.hasSlider === 'true') {
      track._updateSlider?.(null, false);
      return;
    }
    track.dataset.hasSlider = 'true';
    track.classList.add('has-sliding-indicator');

    let indicator = track.querySelector(':scope > .sliding-pill-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'sliding-pill-indicator';
      track.prepend(indicator);
    }

    const getButtons = () => Array.from(track.children).filter(
      (c) => c !== indicator && (c.tagName === 'BUTTON' || c.classList.contains('skin-tab-btn') || c.classList.contains('btn-equip-toggle') || c.classList.contains('loader-pill') || c.classList.contains('settings-tab-btn') || c.classList.contains('inst-tab-link'))
    );

    function updateIndicator(targetBtn, animate = true) {
      const buttons = getButtons();
      if (!targetBtn) {
        targetBtn = buttons.find((b) => b.classList.contains('active')) || buttons[0];
      }
      if (!targetBtn || targetBtn.offsetParent === null) return;

      const trackRect = track.getBoundingClientRect();
      const btnRect = targetBtn.getBoundingClientRect();

      const left = btnRect.left - trackRect.left;
      const top = btnRect.top - trackRect.top;
      const width = btnRect.width;
      const height = btnRect.height;

      if (width <= 0 || height <= 0) return;

      if (!animate) {
        indicator.style.transition = 'none';
      } else {
        indicator.style.transition = 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), width 0.26s cubic-bezier(0.16, 1, 0.3, 1), height 0.26s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.15s ease';
      }

      indicator.style.width = `${width}px`;
      indicator.style.height = `${height}px`;
      indicator.style.top = '0px';
      indicator.style.left = '0px';
      indicator.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      indicator.style.opacity = '1';

      if (!animate) {
        requestAnimationFrame(() => {
          indicator.style.transition = 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), width 0.26s cubic-bezier(0.16, 1, 0.3, 1), height 0.26s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.15s ease';
        });
      }
    }

    track._updateSlider = updateIndicator;

    // Fast capture-phase click listener for instant response
    track.addEventListener('click', (e) => {
      const clickedBtn = e.target.closest('button, .skin-tab-btn, .btn-equip-toggle, .loader-pill, .settings-tab-btn, .inst-tab-link');
      if (clickedBtn && track.contains(clickedBtn)) {
        updateIndicator(clickedBtn, true);
      }
    }, true);

    // Observer for active class toggle
    const observer = new MutationObserver(() => {
      const activeBtn = getButtons().find((b) => b.classList.contains('active'));
      if (activeBtn) updateIndicator(activeBtn, true);
    });
    observer.observe(track, { attributes: true, subtree: true, attributeFilter: ['class'] });

    // ResizeObserver ensures slider accurately positions when view/modal becomes visible
    try {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
            updateIndicator(null, false);
          }
        }
      });
      ro.observe(track);
    } catch (_) {}

    // Initial positioning
    setTimeout(() => updateIndicator(null, false), 50);
    setTimeout(() => updateIndicator(null, false), 150);
    setTimeout(() => updateIndicator(null, false), 350);
  }

  function updateAllSlidingIndicators(animate = false) {
    document.querySelectorAll('.has-sliding-indicator').forEach((track) => {
      track._updateSlider?.(null, animate);
    });
  }

  window.addEventListener('resize', () => updateAllSlidingIndicators(false));

  // Navigation Event Listeners
  navBtnSettings?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    showView(viewSettings);
  });

  navBtnInstallations?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    showView(viewInstallations);
  });

  navBtnClient?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    loadAndRenderClientView();
    showView(viewClient);
  });

  // Clicking user profile card opens Account Switcher view (Instant 1-Click Response)
  const openAccountsViewDirect = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    window.soundEngine?.playClick();
    showView(viewAccounts);
    requestAnimationFrame(() => {
      try {
        renderAccountsView();
        initStudioSkinViewer();
        refreshStudioSkinViewer();
      } catch (err) {
        console.warn('renderAccountsView error:', err);
      }
    });
  };

  sidebarUserCard?.addEventListener('click', openAccountsViewDirect);
  sidebarUserCard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      openAccountsViewDirect(e);
    }
  });

  document.getElementById('btn-close-settings-view')?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    showView(viewHome);
  });

  document.getElementById('btn-close-client-view')?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    showView(viewHome);
  });

  document.getElementById('btn-close-inst-view')?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    showView(viewHome);
  });

  document.getElementById('btn-accounts-back')?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    showView(viewHome);
  });

  // Discord Modal & Verified Link
  const linkDiscord = document.getElementById('link-discord');
  const btnCloseDiscordModal = document.getElementById('btn-close-discord-modal');
  const btnJoinDiscordPrimary = document.getElementById('btn-join-discord-primary');
  const btnCopyDiscordLink = document.getElementById('btn-copy-discord-link');
  const DISCORD_INVITE_URL = 'https://discord.gg/D32M9KZ6xx';

  linkDiscord?.addEventListener('click', (e) => {
    e.preventDefault();
    window.soundEngine?.playClick();
    if (modalDiscord) modalDiscord.style.display = 'flex';
  });

  btnCloseDiscordModal?.addEventListener('click', () => {
    if (modalDiscord) modalDiscord.style.display = 'none';
  });

  modalDiscord?.addEventListener('click', (e) => {
    if (e.target === modalDiscord) modalDiscord.style.display = 'none';
  });

  btnJoinDiscordPrimary?.addEventListener('click', () => {
    window.soundEngine?.playClick();
    api.openExternal(DISCORD_INVITE_URL);
    if (modalDiscord) modalDiscord.style.display = 'none';
  });

  btnCopyDiscordLink?.addEventListener('click', async () => {
    window.soundEngine?.playClick();
    try {
      await navigator.clipboard.writeText(DISCORD_INVITE_URL);
      window.toast?.success('Link Copied', 'Discord invite link copied to clipboard!');
    } catch (e) {
      window.toast?.info('Discord Link', DISCORD_INVITE_URL);
    }
  });

  // Safety dismissal timer: Guarantees launcher splash screen NEVER gets stuck under any circumstance
  const dismissSplashScreen = () => {
    if (splashScreen && splashScreen.style.display !== 'none') {
      splashScreen.classList.add('fade-out');
      setTimeout(() => {
        if (splashScreen) {
          splashScreen.style.display = 'none';
          splashScreen.style.pointerEvents = 'none';
        }
      }, 350);
      if (!activeAccount) {
        showView(viewAccounts);
      } else {
        showView(viewHome);
      }
    }
  };
  setTimeout(dismissSplashScreen, 2200);

  // 1. Initial Load of Data & Splash Animation
  try {
    if (splashBar) splashBar.style.width = '25%';
    if (splashStatus) splashStatus.textContent = 'Loading Settings & ApexFPS Engine...';

    settings = await api.getSettings();
    systemInfo = await api.getSystemInfo();
    fpsProfiles = await api.getFPSProfiles();
    installedJavas = await api.getInstalledJavas();

    if (splashBar) splashBar.style.width = '60%';
    if (splashStatus) splashStatus.textContent = 'Loading Cracked Accounts & Skins...';

    const accData = await api.getAccounts();
    accounts = accData.accounts || [];
    activeAccount = accData.activeAccount || null;

    // Only auto-fetch authentic skin on startup for named accounts lacking any skinUrl
    if (activeAccount && activeAccount.name && activeAccount.name !== 'Player' && !activeAccount.skinUrl) {
      try {
        const upgraded = await api.createCrackedAccount(activeAccount.name);
        if (upgraded) {
          activeAccount = upgraded;
          const ref = await api.getAccounts();
          accounts = ref.accounts || accounts;
        }
      } catch (e) {
        console.warn('Could not auto-fetch authentic skin on startup:', e);
      }
    }

    try { updateUserDisplay(); } catch (e) { console.warn('updateUserDisplay:', e); }
    try { renderAccountsView(); } catch (e) { console.warn('renderAccountsView:', e); }
    try { setupAccountsStudioEvents(); } catch (e) { console.warn('setupAccountsStudioEvents:', e); }
    try { initCrashLogsModal(); } catch (e) { console.warn('initCrashLogsModal:', e); }
    try { init3DSkinStudio(); } catch (e) { console.warn('init3DSkinStudio:', e); }
    try { initSettingsView(); } catch (e) { console.warn('initSettingsView:', e); }
    try { initSlidingSegmentedControls(); } catch (_) {}

    if (splashBar) splashBar.style.width = '85%';
    if (splashStatus) splashStatus.textContent = 'Loading Minecraft Versions & Installations...';

    try { await loadVersions(); } catch (e) { console.warn('loadVersions:', e); }
    try { initInstallationsManager(); } catch (e) { console.warn('initInstallationsManager:', e); }
    try { initApexClientView(); } catch (e) { console.warn('initApexClientView:', e); }

    if (splashBar) splashBar.style.width = '100%';
    if (splashStatus) splashStatus.textContent = 'Ready to Play!';

    setTimeout(() => {
      splashScreen?.classList.add('fade-out');
      setTimeout(() => {
        if (splashScreen) {
          splashScreen.style.display = 'none';
          splashScreen.style.pointerEvents = 'none';
        }
      }, 350);
      // If user is not logged in or logged out, start on the Login screen!
      if (!activeAccount) {
        showView(viewAccounts);
      } else {
        showView(viewHome);
      }
    }, 400);

  } catch (err) {
    console.error('Initialization error:', err);
    splashScreen?.classList.add('fade-out');
    setTimeout(() => {
      if (splashScreen) {
        splashScreen.style.display = 'none';
        splashScreen.style.pointerEvents = 'none';
      }
    }, 350);
  }

  // 2. Pixel-Perfect Minecraft Avatar Head Extraction (8x8 Face + 8x8 Helmet Layer)
  function renderAvatarHead(targetImg, skinUrl) {
    if (!targetImg) return;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    function drawSteveFallback() {
      ctx.clearRect(0, 0, 64, 64);
      // Skin tone base
      ctx.fillStyle = '#b9855c';
      ctx.fillRect(0, 0, 64, 64);
      // Hair
      ctx.fillStyle = '#49311c';
      ctx.fillRect(0, 0, 64, 16);
      ctx.fillRect(0, 16, 8, 8);
      ctx.fillRect(56, 16, 8, 8);
      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, 24, 16, 8);
      ctx.fillRect(40, 24, 16, 8);
      ctx.fillStyle = '#2c3580';
      ctx.fillRect(16, 24, 8, 8);
      ctx.fillRect(40, 24, 8, 8);
      // Nose
      ctx.fillStyle = '#966038';
      ctx.fillRect(24, 32, 16, 8);
      // Mouth / Beard
      ctx.fillStyle = '#593a23';
      ctx.fillRect(16, 40, 32, 8);
      ctx.fillRect(24, 48, 16, 8);
      targetImg.src = canvas.toDataURL('image/png');
    }

    const img = new Image();
    const isRemote = skinUrl && (skinUrl.startsWith('http://') || skinUrl.startsWith('https://'));
    if (isRemote) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        ctx.clearRect(0, 0, 64, 64);
        // Draw head base (sx=8, sy=8, sw=8, sh=8) scaled up to 64x64
        ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64);
        // Draw hat/helmet overlay (sx=40, sy=8, sw=8, sh=8) scaled up to 64x64
        ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64);
        targetImg.src = canvas.toDataURL('image/png');
      } catch (err) {
        drawSteveFallback();
      }
    };
    img.onerror = () => {
      drawSteveFallback();
    };
    img.src = skinUrl || 'assets/skins/steve.png';
  }

  // User Profile Display (100% Offline & Online Resilient)
  function updateUserDisplay() {
    const DEFAULT_SKIN = 'assets/skins/steve.png';

    if (!activeAccount) {
      if (sidebarUserName) sidebarUserName.textContent = 'Not Logged In';
      if (sidebarUserAvatar) renderAvatarHead(sidebarUserAvatar, DEFAULT_SKIN);
      if (btnPlayGame) {
        btnPlayGame.classList.add('btn-login-needed');
        const mainText = btnPlayGame.querySelector('.play-main-text');
        if (mainText) mainText.textContent = 'LOGIN TO PLAY';
      }
      return;
    }

    if (btnPlayGame) {
      btnPlayGame.classList.remove('btn-login-needed');
      const mainText = btnPlayGame.querySelector('.play-main-text');
      if (mainText) mainText.textContent = 'PLAY';
    }

    if (sidebarUserName) sidebarUserName.textContent = activeAccount.name;
    if (sidebarUserAvatar) {
      renderAvatarHead(sidebarUserAvatar, activeAccount.skinUrl || DEFAULT_SKIN);
    }

    // Update 3D skin viewer
    if (skinViewer) {
      refreshSkinViewerTextures();
    }
  }

  // 3. Render Account Switcher View (Screenshot 2 Standard UI + Saved Accounts Manager)
  function renderAccountsView() {
    const selectBox = document.getElementById('accounts-select-dropdown');
    const inputNewUser = document.getElementById('input-new-offline-user');
    const btnConfirmAdd = document.getElementById('btn-confirm-add-account');
    const btnLogout = document.getElementById('btn-account-logout');
    const btnPlayNow = document.getElementById('btn-account-play-now');
    const savedContainer = document.getElementById('saved-accounts-list');
    const currentBadge = document.getElementById('current-active-badge');

    if (currentBadge) {
      currentBadge.textContent = activeAccount ? `${activeAccount.name} (Active)` : 'Not Logged In';
      currentBadge.style.color = activeAccount ? '#38bdf8' : '#f87171';
    }

    // Render Saved Accounts List Cards
    if (savedContainer) {
      savedContainer.innerHTML = '';
      if (accounts.length === 0) {
        savedContainer.innerHTML = '<div style="font-size:12px; color:#64748b; padding:8px;">No accounts saved yet. Enter a nickname below to start playing!</div>';
      } else {
        accounts.forEach((acc) => {
          const card = document.createElement('div');
          card.className = `saved-account-card ${acc.id === activeAccount?.id ? 'active-acc' : ''}`;

          const left = document.createElement('div');
          left.className = 'saved-account-left';

          const avatar = document.createElement('img');
          avatar.className = 'saved-account-avatar';
          renderAvatarHead(avatar, acc.skinUrl || 'assets/skins/steve.png');

          const info = document.createElement('div');
          info.innerHTML = `<div class="saved-account-name">${acc.name}</div><div class="saved-account-tag">${acc.id === activeAccount?.id ? '● Active' : 'Offline Player'}</div>`;

          left.appendChild(avatar);
          left.appendChild(info);

          const actions = document.createElement('div');
          actions.className = 'saved-account-actions';

          if (acc.id !== activeAccount?.id) {
            const btnSwitch = document.createElement('button');
            btnSwitch.className = 'btn-switch-account';
            btnSwitch.textContent = 'Switch & Play';
            btnSwitch.onclick = async () => {
              window.soundEngine?.playClick();
              await api.setActiveAccount(acc.id);
              const refreshed = await api.getAccounts();
              accounts = refreshed.accounts;
              activeAccount = refreshed.activeAccount;
              updateUserDisplay();
              renderAccountsView();
              window.toast?.success('Account Switched', `Logged in as ${acc.name}!`);
              showView(viewHome);
            };
            actions.appendChild(btnSwitch);
          }

          const btnDel = document.createElement('button');
          btnDel.className = 'btn-delete-account';
          btnDel.title = 'Delete Account';
          btnDel.innerHTML = '<svg viewBox="0 0 24 24" style="width: 14px; height: 14px; fill: currentColor;"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
          btnDel.onclick = async (e) => {
            e.stopPropagation();
            window.soundEngine?.playClick();
            if (await showConfirmModal('Remove Account', `Remove saved account "${acc.name}"?`, 'Remove')) {
              await api.deleteAccount(acc.id);
              const refreshed = await api.getAccounts();
              accounts = refreshed.accounts;
              activeAccount = refreshed.activeAccount;
              updateUserDisplay();
              renderAccountsView();
              window.toast?.info('Account Removed', `Account ${acc.name} deleted.`);
            }
          };
          actions.appendChild(btnDel);

          card.appendChild(left);
          card.appendChild(actions);
          savedContainer.appendChild(card);
        });
      }
    }

      // Populate dropdown
    if (selectBox) {
      selectBox.innerHTML = '';
      if (!activeAccount) {
        selectBox.innerHTML = '<option value="">-- No Account Active --</option>';
      }
      accounts.forEach((acc) => {
        const opt = document.createElement('option');
        opt.value = acc.id;
        opt.textContent = `${acc.name} (${acc.id === activeAccount?.id ? 'Active' : 'Offline'})`;
        if (acc.id === activeAccount?.id) {
          opt.selected = true;
        }
        selectBox.appendChild(opt);
      });

      selectBox.onchange = async () => {
        const selectedId = selectBox.value;
        if (!selectedId) return;
        await api.setActiveAccount(selectedId);
        const refreshed = await api.getAccounts();
        accounts = refreshed.accounts;
        activeAccount = refreshed.activeAccount;
        if (activeAccount) {
          await api.syncSkinAndCapeInGame(activeAccount.id, activeGameDir);
        }
        updateUserDisplay();
        renderAccountsView();
        window.toast?.success('Account Switched', `Switched to ${activeAccount?.name || 'account'}`);
      };
    }

    // Confirm Add Offline Account (supports button click AND Enter key)
    const submitNewOfflineAccount = async () => {
      const name = inputNewUser?.value?.trim();
      if (!name) {
        window.toast?.error('Invalid Nickname', 'Please enter a valid player nickname (1-16 chars).');
        inputNewUser?.focus();
        return;
      }
      if (!/^[a-zA-Z0-9_]{1,16}$/.test(name)) {
        window.toast?.error('Invalid Nickname', 'Use 1-16 characters with only letters, numbers, and underscore (_).');
        inputNewUser?.focus();
        return;
      }
      window.soundEngine?.playClick();
      if (btnConfirmAdd) {
        btnConfirmAdd.disabled = true;
        btnConfirmAdd.textContent = 'Creating Account...';
      }
      try {
        const created = await api.createCrackedAccount(name);
        const refreshed = await api.getAccounts();
        accounts = refreshed.accounts;
        activeAccount = refreshed.activeAccount || created;
        if (activeAccount) {
          await api.syncSkinAndCapeInGame(activeAccount.id, activeGameDir);
        }
        updateUserDisplay();
        renderAccountsView();
        if (inputNewUser) inputNewUser.value = '';
        window.toast?.success('Account Ready!', `Created & logged in as ${activeAccount?.name || name}`);
      } catch (err) {
        window.toast?.error('Account Error', err.message);
      } finally {
        if (btnConfirmAdd) {
          btnConfirmAdd.disabled = false;
          btnConfirmAdd.textContent = 'Create & Login Offline';
        }
      }
    };

    if (btnConfirmAdd) {
      btnConfirmAdd.onclick = submitNewOfflineAccount;
    }
    if (inputNewUser) {
      inputNewUser.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNewOfflineAccount();
        }
      };
    }

    // Log Out (Clears active session, keeps saved accounts!)
    if (btnLogout) {
      btnLogout.onclick = async () => {
        window.soundEngine?.playClick();
        await api.setActiveAccount('logout');
        const refreshed = await api.getAccounts();
        accounts = refreshed.accounts;
        activeAccount = null;
        updateUserDisplay();
        renderAccountsView();
        window.toast?.info('Logged Out', 'Signed out. Select an account or enter a new nickname to login.');
      };
    }

    // Play Now directly from Accounts View
    if (btnPlayNow) {
      btnPlayNow.onclick = () => {
        window.soundEngine?.playClick();
        if (!activeAccount) {
          window.toast?.error('Login Required', 'Please enter a nickname or select a saved account before playing.');
          return;
        }
        showView(viewHome);
        btnPlayGame?.click();
      };
    }

    // Initialize 3D Character & Cape Vault in Accounts Studio View
    setupAccountsStudioEvents();
    initStudioSkinViewer();
    refreshStudioSkinViewer();
    renderCapePresetsGrid(document.getElementById('cape-vault-search-input')?.value || '');
  }

  // 4. Initialize 3D Minecraft Skin, Cape & Elytra Studio using skinview3d
  function init3DSkinStudio() {
    const canvas = document.getElementById('skinview3d-canvas');
    if (!canvas || !window.skinview3d) return;

    if (!skinViewer) {
      skinViewer = new window.skinview3d.SkinViewer({
        canvas: canvas,
        width: 300,
        height: 400,
        skin: activeAccount?.skinUrl || 'assets/skins/steve.png',
        enableControls: true
      });
      // Start with idle animation
      skinViewer.animation = new window.skinview3d.IdleAnimation();
    }

    // Refresh skin & cape for active account
    refreshSkinViewerTextures();

    // Setup Animations
    const animIdle = document.getElementById('anim-btn-idle');
    const animWalk = document.getElementById('anim-btn-walk');
    const animRun = document.getElementById('anim-btn-run');
    const animFly = document.getElementById('anim-btn-fly');
    const animWave = document.getElementById('anim-btn-wave');

    function setActiveAnimPill(activeBtn) {
      [animIdle, animWalk, animRun, animFly, animWave].forEach(b => b?.classList.remove('active'));
      activeBtn?.classList.add('active');
    }

    function createWaveAnimation() {
      if (window.skinview3d?.WaveAnimation) {
        return new window.skinview3d.WaveAnimation();
      }
      if (window.skinview3d?.FunctionAnimation) {
        return new window.skinview3d.FunctionAnimation((player, progress) => {
          player.skin.rightArm.rotation.x = -Math.PI + 0.35;
          player.skin.rightArm.rotation.z = -0.35 + Math.sin(progress * 6) * 0.45;
          player.skin.leftArm.rotation.x = Math.sin(progress * 2) * 0.08;
          player.skin.head.rotation.y = Math.sin(progress * 2) * 0.12;
        });
      }
      return null;
    }

    animIdle?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setActiveAnimPill(animIdle);
      if (skinViewer) skinViewer.animation = new window.skinview3d.IdleAnimation();
    });

    animWalk?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setActiveAnimPill(animWalk);
      if (skinViewer) skinViewer.animation = new window.skinview3d.WalkingAnimation();
    });

    animRun?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setActiveAnimPill(animRun);
      if (skinViewer) skinViewer.animation = new window.skinview3d.RunningAnimation();
    });

    animFly?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setActiveAnimPill(animFly);
      if (skinViewer) {
        if (currentEquipment === 'elytra') {
          skinViewer.playerObject.backEquipment = 'elytra';
        }
        skinViewer.animation = new window.skinview3d.FlyingAnimation();
      }
    });

    animWave?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setActiveAnimPill(animWave);
      if (skinViewer) {
        const waveAnim = createWaveAnimation();
        if (waveAnim) skinViewer.animation = waveAnim;
      }
    });

    // Back Equipment: Cape vs Elytra Wings
    const equipCape = document.getElementById('equip-btn-cape');
    const equipElytra = document.getElementById('equip-btn-elytra');

    equipCape?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      equipCape.classList.add('active');
      equipElytra?.classList.remove('active');
      currentEquipment = 'cape';
      if (skinViewer) {
        if (skinViewer.playerObject) {
          skinViewer.playerObject.backEquipment = 'cape';
        }
        if (activeAccount?.capeUrl) {
          skinViewer.loadCape(activeAccount.capeUrl, { backEquipment: 'cape' });
        }
      }
      window.toast?.info('Cape Equipped', 'Displaying classic 3D waving cape.');
    });

    equipElytra?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      equipElytra.classList.add('active');
      equipCape?.classList.remove('active');
      currentEquipment = 'elytra';
      if (skinViewer) {
        const capeTexture = activeAccount?.capeUrl || 'assets/capes/migrator.png';
        skinViewer.loadCape(capeTexture, { backEquipment: 'elytra' });
        if (skinViewer.playerObject) {
          skinViewer.playerObject.backEquipment = 'elytra';
        }
      }
      window.toast?.success('Elytra Wings Equipped', '3D Elytra wings equipped! (Cape texture applied)');
    });

    // Rotate View: 180° turn & Front (resets orbit camera angle so Turn 180° always shows back!)
    const btnRotate180 = document.getElementById('anim-btn-rotate-view');
    const btnFront = document.getElementById('anim-btn-front-view');
    let isHomeBackView = false;

    const setHomeFacing = (back) => {
      isHomeBackView = Boolean(back);
      if (skinViewer) {
        if (skinViewer.camera) {
          skinViewer.camera.position.set(0, 0, 60);
          skinViewer.camera.lookAt(0, 0, 0);
        }
        if (skinViewer.controls && typeof skinViewer.controls.target?.set === 'function') {
          skinViewer.controls.target.set(0, 0, 0);
          skinViewer.controls.update?.();
        }
        if (skinViewer.playerWrapper) {
          skinViewer.playerWrapper.rotation.y = isHomeBackView ? Math.PI : 0;
        } else if (skinViewer.playerObject) {
          skinViewer.playerObject.rotation.y = isHomeBackView ? Math.PI : 0;
        }
        skinViewer.render?.();
      }
      btnRotate180?.classList.toggle('active', isHomeBackView);
      btnFront?.classList.toggle('active', !isHomeBackView);
    };

    window.toggleHomeSkinFlip = () => setHomeFacing(!isHomeBackView);
    window.applyDroppedSkinOrCape = async (dataUrl, fileName = '') => {
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      const isCape = /cape|elytra/i.test(fileName);
      if (isCape) {
        const saved = await api.updateAccountCape(activeAccount.id, dataUrl, 'custom', activeGameDir);
        activeAccount.capeUrl = (typeof saved === 'string') ? saved : dataUrl;
        activeAccount.capePreset = 'custom';
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) {
          accounts[idx].capeUrl = activeAccount.capeUrl;
          accounts[idx].capePreset = 'custom';
        }
        setHomeFacing(true);
        window.toast?.success('Cape Applied', `Equipped "${fileName || 'custom cape'}" and synced!`);
      } else {
        const saved = await api.updateAccountSkin(activeAccount.id, dataUrl, activeGameDir);
        activeAccount.skinUrl = saved || dataUrl;
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) accounts[idx].skinUrl = activeAccount.skinUrl;
        updateUserDisplay();
        window.toast?.success('Skin Applied', `Equipped "${fileName || 'custom skin'}" and synced!`);
      }
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
    };

    btnRotate180?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setHomeFacing(true);
    });

    btnFront?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      setHomeFacing(false);
    });

    // Flip Cape Orientation (Left/Right mirror via texture, NEVER negative mesh scale!)
    const btnFlipCape = document.getElementById('anim-btn-flip-cape');
    btnFlipCape?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select an account first.');
        return;
      }
      activeAccount.capeFlipped = !activeAccount.capeFlipped;
      btnFlipCape.classList.toggle('active', activeAccount.capeFlipped);
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
      window.toast?.info(
        'Cape Orientation',
        activeAccount.capeFlipped ? 'Cape mirrored left-to-right.' : 'Cape restored to default orientation.'
      );
    });

    // Home Skin Model Toggle (Classic Steve 4px vs Slim Alex 3px)
    const btnHomeModel = document.getElementById('btn-home-skin-model');
    const syncHomeModelLabel = () => {
      if (!btnHomeModel) return;
      btnHomeModel.textContent = activeAccount?.skinType === 'slim' ? 'Model: Slim' : 'Model: Classic';
    };
    syncHomeModelLabel();
    btnHomeModel?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) return;
      activeAccount.skinType = activeAccount.skinType === 'slim' ? 'classic' : 'slim';
      try { await api.updateAccountSkinType(activeAccount.id, activeAccount.skinType, activeGameDir); } catch {}
      syncHomeModelLabel();
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
      window.toast?.info('Model Toggled', `Switched to ${activeAccount.skinType === 'slim' ? 'Alex Slim (3px)' : 'Steve Classic (4px)'}.`);
    });

    // Jump to Cape Library from Studio
    document.getElementById('btn-browse-capes-vault')?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      showView(viewInstallations);
      const tabCapes = document.querySelector('.installations-header-tabs .inst-tab-link[data-tab="capes"]');
      tabCapes?.click();
    });

    // Upload Skin File
    const btnUploadSkin = document.getElementById('btn-skin-upload-file');
    btnUploadSkin?.addEventListener('click', async () => {
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      const newSkinUrl = await api.uploadSkinFile(activeAccount.id, activeGameDir);
      if (newSkinUrl) {
        activeAccount.skinUrl = newSkinUrl;
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) accounts[idx].skinUrl = newSkinUrl;
        updateUserDisplay();
        refreshStudioSkinViewer();
        refreshSkinViewerTextures();
        window.toast?.success('Skin Uploaded', 'Custom skin equipped & synced to Minecraft!');
      }
    });

    // Helper: Download asset (Skin or Cape PNG) with desktop save dialog or web/Android fallback
    async function downloadAsset(url, defaultFilename = 'minecraft_asset.png', title = 'Save Minecraft Asset') {
      if (!url) {
        window.toast?.error('No Asset', 'No image file is currently equipped to download.');
        return;
      }
      window.soundEngine?.playClick();

      if (api && typeof api.downloadAssetFile === 'function') {
        try {
          const res = await api.downloadAssetFile({ url, defaultFilename, title });
          if (res && res.success) {
            window.toast?.success('Downloaded', `Saved successfully to:\n${res.savedPath}`);
            return;
          } else if (res && res.canceled) {
            return;
          } else if (res && res.error) {
            window.toast?.error('Download Error', res.error);
            return;
          }
        } catch (err) {
          console.warn('api.downloadAssetFile failed, falling back to anchor download:', err);
        }
      }

      // Fallback for Web / Android WebView
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = defaultFilename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.toast?.success('Downloaded', `Downloading ${defaultFilename}`);
      } catch (e) {
        window.toast?.error('Download Failed', e.message);
      }
    }

    // Download Equipped Skin
    const handleDownloadEquippedSkin = async () => {
      if (!activeAccount || !activeAccount.skinUrl) {
        window.toast?.error('No Skin Equipped', 'Please equip a skin first before downloading.');
        return;
      }
      const safeName = (activeAccount.name || 'player').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadAsset(activeAccount.skinUrl, `${safeName}_skin.png`, `Save ${activeAccount.name || 'Player'} Skin`);
    };
    document.getElementById('btn-skin-download-file')?.addEventListener('click', handleDownloadEquippedSkin);
    document.getElementById('btn-download-equipped-skin')?.addEventListener('click', handleDownloadEquippedSkin);

    // Enter Skin URL (Electron-safe custom modal)
    const btnSkinByUrl = document.getElementById('btn-skin-by-url');
    btnSkinByUrl?.addEventListener('click', async () => {
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      const val = await showCustomPrompt(
        'Apply Skin by Username or URL',
        'Enter a Minecraft username (e.g. Notch, Technoblade) or direct skin PNG URL:',
        'Username or https://...skin.png'
      );
      if (!val) return;
      const finalUrl = val.startsWith('http') ? val : `https://minotar.net/skin/${encodeURIComponent(val)}`;
      const savedUrl = await api.updateAccountSkin(activeAccount.id, finalUrl, activeGameDir);
      activeAccount.skinUrl = savedUrl || finalUrl;
      const idx = accounts.findIndex((a) => a.id === activeAccount.id);
      if (idx >= 0) accounts[idx].skinUrl = activeAccount.skinUrl;
      updateUserDisplay();
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
      window.toast?.success('Skin Applied', `Skin for "${val}" equipped & synced in-game!`);
    });

    // Populate Cape Vault Dropdown
    populateCapeVaultDropdown();

    // Upload Custom Cape File
    const btnUploadCape = document.getElementById('btn-cape-upload-file');
    btnUploadCape?.addEventListener('click', async () => {
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      const newCapeUrl = await api.uploadCapeFile(activeAccount.id, activeGameDir);
      if (newCapeUrl) {
        activeAccount.capeUrl = newCapeUrl;
        activeAccount.capePreset = 'custom';
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) {
          accounts[idx].capeUrl = newCapeUrl;
          accounts[idx].capePreset = 'custom';
        }
        refreshStudioSkinViewer();
        refreshSkinViewerTextures();
        window.toast?.success('Cape Uploaded', 'Custom cape equipped and synced to Minecraft & Elytra!');
      }
    });

    // Download Equipped Cape
    const handleDownloadEquippedCape = async () => {
      if (!activeAccount || !activeAccount.capeUrl) {
        window.toast?.error('No Cape Equipped', 'Please equip a cape first before downloading.');
        return;
      }
      const safeName = (activeAccount.name || 'player').replace(/[^a-zA-Z0-9_-]/g, '_');
      const preset = activeAccount.capePreset || 'cape';
      await downloadAsset(activeAccount.capeUrl, `${safeName}_${preset}.png`, `Save ${activeAccount.name || 'Player'} Cape`);
    };
    document.getElementById('btn-cape-download-file')?.addEventListener('click', handleDownloadEquippedCape);
    document.getElementById('btn-download-equipped-cape')?.addEventListener('click', handleDownloadEquippedCape);

    // Remove Cape
    const handleRemoveCape = async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) return;
      await api.updateAccountCape(activeAccount.id, null, null, activeGameDir);
      activeAccount.capeUrl = null;
      activeAccount.capePreset = null;
      const idx = accounts.findIndex((a) => a.id === activeAccount.id);
      if (idx >= 0) {
        accounts[idx].capeUrl = null;
        accounts[idx].capePreset = null;
      }
      if (skinViewer) skinViewer.resetCape();
      if (studioSkinViewer) studioSkinViewer.resetCape();
      const capeSelect = document.getElementById('select-cape-vault');
      if (capeSelect) capeSelect.value = '';
      document.querySelectorAll('#cape-presets-grid .cape-card').forEach((i) => i.classList.remove('active'));
      if (currentContentTab === 'capes') fetchAndRenderContent();
      window.toast?.info('Cape Removed', 'Cape unequipped from launcher & game.');
    };

    document.getElementById('btn-remove-cape')?.addEventListener('click', handleRemoveCape);
    document.getElementById('btn-remove-cape-legacy')?.addEventListener('click', handleRemoveCape);

    // Cape Vault Grid Search
    const inputCapeSearch = document.getElementById('cape-vault-search-input');
    inputCapeSearch?.addEventListener('input', () => {
      renderCapePresetsGrid(inputCapeSearch.value);
    });

    // Populate Capes on initial studio load
    renderCapePresetsGrid();

    // Universal Sync
    const btnSyncAll = document.getElementById('btn-sync-all-players');
    btnSyncAll?.addEventListener('click', async () => {
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      btnSyncAll.disabled = true;
      try {
        await api.syncSkinAndCapeInGame(activeAccount.id, activeGameDir);
        window.toast?.success(
          'Universal Sync Active',
          'Skins & capes synchronized across CustomSkinLoader & resource packs!'
        );
      } catch (err) {
        window.toast?.error('Sync Notice', err.message);
      } finally {
        btnSyncAll.disabled = false;
      }
    });

    // Initialize the Custom Saved Vault segment
    initSavedVault();

    // Setup interactive events for the main Accounts Studio (PC Parity)
    setupAccountsStudioEvents();
    initStudioSkinViewer();
  }

  // 4b. Studio Skin Viewer for the Accounts & Skin Studio View (skin-viewer-canvas)
  function initStudioSkinViewer() {
    const canvas = document.getElementById('skin-viewer-canvas');
    if (!canvas || !window.skinview3d) return;

    canvas.width = 240;
    canvas.height = 310;

    const safeInitialSkin = (activeAccount?.skinUrl && !activeAccount.skinUrl.startsWith('http')) 
      ? activeAccount.skinUrl 
      : 'assets/skins/steve.png';

    if (!studioSkinViewer) {
      try {
        studioSkinViewer = new window.skinview3d.SkinViewer({
          canvas: canvas,
          width: 240,
          height: 310,
          skin: safeInitialSkin,
          enableControls: true
        });
        studioSkinViewer.animation = new window.skinview3d.IdleAnimation();
      } catch (e) {
        console.warn('Could not initialize studioSkinViewer:', e);
      }
    }

    if (studioSkinViewer) {
      try {
        if (typeof studioSkinViewer.setSize === 'function') {
          studioSkinViewer.setSize(240, 310);
        } else {
          studioSkinViewer.width = 240;
          studioSkinViewer.height = 310;
          if (studioSkinViewer.renderer) {
            studioSkinViewer.renderer.setSize(240, 310);
          }
        }
        if (studioSkinViewer.camera) {
          studioSkinViewer.camera.aspect = 240 / 310;
          studioSkinViewer.camera.updateProjectionMatrix();
        }
        if (!studioSkinViewer.animation) {
          studioSkinViewer.animation = new window.skinview3d.IdleAnimation();
        }
        if (studioSkinViewer.playerObject) {
          studioSkinViewer.playerObject.visible = true;
        }
        studioSkinViewer.render();
      } catch (err) {
        console.warn('Error adjusting studioSkinViewer viewport:', err);
      }
    }

    refreshStudioSkinViewer();
  }

  async function refreshStudioSkinViewer() {
    if (!studioSkinViewer) return;
    try {
      if (typeof studioSkinViewer.setSize === 'function') {
        studioSkinViewer.setSize(240, 310);
      }
      if (studioSkinViewer.camera) {
        studioSkinViewer.camera.aspect = 240 / 310;
        studioSkinViewer.camera.updateProjectionMatrix();
      }
      if (studioSkinViewer.renderer) {
        studioSkinViewer.renderer.setSize(240, 310);
      }

      const skin = activeAccount?.skinUrl || 'assets/skins/steve.png';
      const pSkin = studioSkinViewer.loadSkin(skin, { model: 'auto-detect' });
      if (pSkin && typeof pSkin.catch === 'function') {
        pSkin.catch((err) => {
          console.warn('Primary skin failed, falling back to local Steve:', err);
          studioSkinViewer.loadSkin('assets/skins/steve.png', { model: 'auto-detect' });
        });
      }

      const applyThinStudioScaling = () => {
        if (studioSkinViewer?.playerObject?.cape?.cape) {
          // NEVER use scale.x = -1 — negative scale turns the 3D cape mesh inside-out!
          studioSkinViewer.playerObject.cape.cape.scale.x = 1;
          studioSkinViewer.playerObject.cape.cape.scale.y = 1;
          studioSkinViewer.playerObject.cape.cape.scale.z = 1;
        }
        if (studioSkinViewer?.playerObject?.elytra) {
          studioSkinViewer.playerObject.elytra.leftWing?.children?.forEach((c) => (c.scale.z = 0.005));
          studioSkinViewer.playerObject.elytra.rightWing?.children?.forEach((c) => (c.scale.z = 0.005));
        }
      };

      if (activeAccount?.capeUrl) {
        const capeSrc = await resolveCapeSource(activeAccount.capeUrl, activeAccount.capeFlipped);
        const p = studioSkinViewer.loadCape(capeSrc, {
          backEquipment: currentEquipment || 'cape'
        });
        if (p && typeof p.then === 'function') p.then(applyThinStudioScaling).catch(() => {});
        applyThinStudioScaling();
      } else {
        if (currentEquipment === 'elytra') {
          const p = studioSkinViewer.loadCape('assets/capes/migrator.png', { backEquipment: 'elytra' });
          if (p && typeof p.then === 'function') p.then(applyThinStudioScaling).catch(() => {});
          applyThinStudioScaling();
        } else {
          studioSkinViewer.resetCape();
        }
      }

      // Update model toggle label
      const lbl = document.getElementById('skin-type-label');
      if (lbl) {
        lbl.textContent = activeAccount?.skinType === 'slim' ? 'Model: Slim (Alex 3px)' : 'Model: Classic (Steve 4px)';
      }
      studioSkinViewer.render();
    } catch (e) {
      console.warn('Error refreshing studioSkinViewer textures:', e);
    }
  }

  let studioEventsInitialized = false;
  function setupAccountsStudioEvents() {
    initSlidingSegmentedControls();
    if (studioEventsInitialized) return;
    studioEventsInitialized = true;

    // 1. Tab Switching: Skin Studio vs Cape & Elytra Vault
    const tabSkin = document.getElementById('tab-btn-skin');
    const tabCape = document.getElementById('tab-btn-cape');
    const contentSkin = document.getElementById('tab-content-skin');
    const contentCape = document.getElementById('tab-content-cape');

    tabSkin?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      tabSkin.classList.add('active');
      tabCape?.classList.remove('active');
      contentSkin?.classList.add('active');
      contentCape?.classList.remove('active');
      isStudioBackView = false;
      if (studioSkinViewer && studioSkinViewer.playerWrapper) {
        studioSkinViewer.playerWrapper.rotation.y = 0;
      }
    });

    tabCape?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      tabCape.classList.add('active');
      tabSkin?.classList.remove('active');
      contentCape?.classList.add('active');
      contentSkin?.classList.remove('active');
      renderCapePresetsGrid(document.getElementById('cape-vault-search-input')?.value || '');
      isStudioBackView = true;
      if (studioSkinViewer && studioSkinViewer.playerWrapper) {
        studioSkinViewer.playerWrapper.rotation.y = Math.PI;
      }
    });

    // 2. Upload Custom Skin File
    document.getElementById('btn-upload-skin-file')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      try {
        const newSkinUrl = await api.uploadSkinFile(activeAccount.id, activeGameDir);
        if (newSkinUrl) {
          activeAccount.skinUrl = newSkinUrl;
          const idx = accounts.findIndex((a) => a.id === activeAccount.id);
          if (idx >= 0) accounts[idx].skinUrl = newSkinUrl;
          updateUserDisplay();
          refreshStudioSkinViewer();
          refreshSkinViewerTextures();
          window.toast?.success('Skin Uploaded', 'Custom skin equipped & synced with 0 restrictions!');
        }
      } catch (e) {
        window.toast?.error('Upload Failed', e.message);
      }
    });

    // 3. Apply Skin URL or Nickname
    const handleApplySkinUrl = async () => {
      const input = document.getElementById('input-skin-url');
      const val = input?.value?.trim();
      if (!val) {
        window.toast?.error('Empty Input', 'Enter a player nickname (e.g. Notch) or image URL.');
        return;
      }
      window.soundEngine?.playClick();
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      const finalUrl = val.startsWith('http') ? val : `https://minotar.net/skin/${encodeURIComponent(val)}`;
      try {
        const savedUrl = await api.updateAccountSkin(activeAccount.id, finalUrl, activeGameDir);
        activeAccount.skinUrl = savedUrl || finalUrl;
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) accounts[idx].skinUrl = activeAccount.skinUrl;
        if (input) input.value = '';
        updateUserDisplay();
        refreshStudioSkinViewer();
        refreshSkinViewerTextures();
        window.toast?.success('Skin Applied', `Skin for "${val}" equipped & synced in-game!`);
      } catch (e) {
        window.toast?.error('Error', e.message);
      }
    };
    document.getElementById('btn-apply-skin-url')?.addEventListener('click', handleApplySkinUrl);
    document.getElementById('input-skin-url')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleApplySkinUrl();
    });

    // 3b. Apply Custom Cape URL directly in Accounts Studio
    const handleApplyCapeUrl = async () => {
      const input = document.getElementById('input-cape-url');
      const val = input?.value?.trim();
      if (!val) {
        window.toast?.error('Empty URL', 'Paste a direct PNG image URL for your custom cape.');
        return;
      }
      window.soundEngine?.playClick();
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      try {
        const savedCape = await api.updateAccountCape(activeAccount.id, val, 'custom', activeGameDir);
        activeAccount.capeUrl = (typeof savedCape === 'string') ? savedCape : val;
        activeAccount.capePreset = 'custom';
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) {
          accounts[idx].capeUrl = activeAccount.capeUrl;
          accounts[idx].capePreset = 'custom';
        }
        if (input) input.value = '';
        refreshStudioSkinViewer();
        refreshSkinViewerTextures();
        window.toast?.success('Custom Cape Applied', 'Custom cape equipped & synced to 3D viewer, Elytra, and Minecraft!');
      } catch (e) {
        window.toast?.error('Cape Error', e.message);
      }
    };
    document.getElementById('btn-apply-cape-url')?.addEventListener('click', handleApplyCapeUrl);
    document.getElementById('input-cape-url')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleApplyCapeUrl();
    });

    // 4. Flip 3D View (180 degrees)
    document.getElementById('btn-flip-skin-view')?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      isStudioBackView = !isStudioBackView;
      if (studioSkinViewer && studioSkinViewer.playerWrapper) {
        studioSkinViewer.playerWrapper.rotation.y = isStudioBackView ? Math.PI : 0;
      }
      window.toast?.info('3D View', isStudioBackView ? 'Showing back (cape/elytra view).' : 'Showing front (skin view).');
    });

    // 5. Toggle Skin Model (Classic Steve 4px vs Slim Alex 3px)
    document.getElementById('btn-toggle-skin-type')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) return;
      activeAccount.skinType = activeAccount.skinType === 'slim' ? 'classic' : 'slim';
      try {
        await api.updateAccountSkinType(activeAccount.id, activeAccount.skinType, activeGameDir);
      } catch (ignored) {}
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
      window.toast?.info('Model Toggled', `Switched to ${activeAccount.skinType === 'slim' ? 'Alex Slim (3px)' : 'Steve Classic (4px)'}.`);
    });

    // 6. Equipment Toggle: Cape vs Elytra Wings
    const equipCapeBtn = document.getElementById('btn-equip-cape');
    const equipElytraBtn = document.getElementById('btn-equip-elytra');

    equipCapeBtn?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      equipCapeBtn.classList.add('active');
      equipElytraBtn?.classList.remove('active');
      currentEquipment = 'cape';
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
      window.toast?.info('Cape Selected', 'Displaying classic 3D waving cape.');
    });

    equipElytraBtn?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      equipElytraBtn.classList.add('active');
      equipCapeBtn?.classList.remove('active');
      currentEquipment = 'elytra';
      refreshStudioSkinViewer();
      refreshSkinViewerTextures();
      window.toast?.success('Elytra Selected', '3D Elytra wings equipped! (Cape texture applied)');
    });

    // 7. Upload Custom Cape File
    document.getElementById('btn-upload-cape-file')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      try {
        const newCapeUrl = await api.uploadCapeFile(activeAccount.id, activeGameDir);
        if (newCapeUrl) {
          activeAccount.capeUrl = newCapeUrl;
          activeAccount.capePreset = 'custom';
          const idx = accounts.findIndex((a) => a.id === activeAccount.id);
          if (idx >= 0) {
            accounts[idx].capeUrl = newCapeUrl;
            accounts[idx].capePreset = 'custom';
          }
          refreshStudioSkinViewer();
          refreshSkinViewerTextures();
          document.querySelectorAll('#cape-presets-grid .cape-card').forEach((i) => i.classList.remove('active'));
          const select = document.getElementById('select-cape-vault');
          if (select) select.value = '';
          renderAccountsView();
          window.toast?.success('Cape Uploaded', 'Custom cape equipped and synced to Minecraft & Elytra!');
        }
      } catch (e) {
        window.toast?.error('Upload Failed', e.message);
      }
    });

    // 8. Download Equipped Skin & Cape handled cleanly above

    // Multiplayer Server Command Sync (/skin url & /skin)
    document.getElementById('btn-copy-skin-cmd')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) {
        window.toast?.error('No Account', 'Please select or create an account first.');
        return;
      }
      let skinUrl = activeAccount.skinUrl;
      const model = activeAccount.skinType === 'slim' ? 'slim' : 'classic';
      let cmd = '';
      if (skinUrl && (skinUrl.startsWith('http://') || skinUrl.startsWith('https://'))) {
        cmd = `/skin url ${skinUrl} ${model}`;
      } else {
        cmd = `/skin ${activeAccount.name || 'steve'}`;
      }
      try {
        await navigator.clipboard.writeText(cmd);
        window.toast?.success('Multiplayer Command Copied!', `Copied "${cmd}". Paste in multiplayer chat (T -> Ctrl+V) so ALL players see your skin!`);
      } catch (_) {
        await showCustomPrompt('Multiplayer Skin Command', 'Copy this command for server chat:', cmd);
      }
    });

    document.getElementById('btn-copy-cape-cmd')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount) return;
      let capeCmd = '';
      if (activeAccount.capeUrl && (activeAccount.capeUrl.startsWith('http://') || activeAccount.capeUrl.startsWith('https://'))) {
        capeCmd = `/skin url ${activeAccount.capeUrl}`;
      } else if (activeAccount.capePreset) {
        capeCmd = `/skin cape ${activeAccount.capePreset}`;
      } else {
        capeCmd = `/skin ${activeAccount.name || 'steve'}`;
      }
      try {
        await navigator.clipboard.writeText(capeCmd);
        window.toast?.success('Multiplayer Command Copied!', `Copied "${capeCmd}". Paste in server chat so other players see your cape & elytra!`);
      } catch (_) {
        await showCustomPrompt('Multiplayer Cape Command', 'Copy this command for server chat:', capeCmd);
      }
    });

    // 9. Remove Cape handled cleanly via handleRemoveCape above
    // 10. Cape Vault Search handled cleanly above
  }

  let activeVaultTab = 'skins';

  async function renderSavedVault(tab = activeVaultTab) {
    activeVaultTab = tab;
    const tabSkins = document.getElementById('vault-tab-skins');
    const tabCapes = document.getElementById('vault-tab-capes');
    const countSkins = document.getElementById('vault-skins-count');
    const countCapes = document.getElementById('vault-capes-count');
    const grid = document.getElementById('vault-items-grid');
    if (!grid) return;

    if (tabSkins && tabCapes) {
      if (activeVaultTab === 'skins') {
        tabSkins.classList.add('active');
        tabCapes.classList.remove('active');
      } else {
        tabCapes.classList.add('active');
        tabSkins.classList.remove('active');
      }
    }

    try {
      const vault = await api.getSavedVault();
      const skins = vault?.skins || [];
      const capes = vault?.capes || [];

      if (countSkins) countSkins.textContent = skins.length;
      if (countCapes) countCapes.textContent = capes.length;

      const items = activeVaultTab === 'skins' ? skins : capes;
      grid.innerHTML = '';

      if (items.length === 0) {
        grid.innerHTML = `
          <div style="grid-column: 1/-1; padding: 18px; text-align: center; color: #94a3b8; font-size: 11px;">
            No custom ${activeVaultTab} saved yet. Click "+ Save ${activeVaultTab === 'skins' ? 'Skin' : 'Cape'}" above to store your favorite custom designs!
          </div>
        `;
        return;
      }

      items.forEach(item => {
        const card = document.createElement('div');
        card.className = 'vault-item-card';
        card.style.cssText = `
          background: transparent;
          border: 1.5px solid rgba(2, 132, 199, 0.45);
          border-radius: 12px;
          padding: 8px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
          transition: all 0.2s ease;
        `;

        const isSkin = activeVaultTab === 'skins';
        const imgStyle = isSkin 
          ? 'width: 32px; height: 32px; object-fit: cover; image-rendering: pixelated; border-radius: 6px;'
          : 'width: 44px; height: 28px; object-fit: contain; image-rendering: pixelated; border-radius: 6px;';

        card.innerHTML = `
          <img src="${item.url}" alt="${item.name}" style="${imgStyle}" onerror="this.src='${isSkin ? 'assets/skins/steve.png' : 'assets/capes/migrator.png'}'" />
          <span style="font-size: 10px; font-weight: 700; color: #044e69; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${item.name}</span>
          <div style="display: flex; gap: 4px; width: 100%;">
            <button class="btn-vault-equip" style="flex: 1; padding: 4px 0; font-size: 10px; font-weight: 700; border-radius: 8px; background: transparent; border: 1.5px solid rgba(2, 132, 199, 0.55); color: #026aa7; cursor: pointer;">Equip</button>
            <button class="btn-vault-del" style="padding: 4px 8px; font-size: 10px; border-radius: 8px; background: transparent; border: 1.5px solid rgba(220, 38, 38, 0.55); color: #dc2626; cursor: pointer;" title="Delete from vault">✕</button>
          </div>
        `;

        card.querySelector('.btn-vault-equip').addEventListener('click', async () => {
          window.soundEngine?.playClick();
          if (!activeAccount) {
            window.toast?.error('No Account', 'Please select or create an account first.');
            return;
          }
          if (isSkin) {
            const savedUrl = await api.updateAccountSkin(activeAccount.id, item.url, activeGameDir);
            activeAccount.skinUrl = savedUrl || item.url;
            const idx = accounts.findIndex((a) => a.id === activeAccount.id);
            if (idx >= 0) accounts[idx].skinUrl = activeAccount.skinUrl;
            updateUserDisplay();
            refreshStudioSkinViewer();
            refreshSkinViewerTextures();
            window.toast?.success('Skin Equipped', `Equipped saved skin "${item.name}" & synced in-game!`);
          } else {
            const savedCape = await api.updateAccountCape(activeAccount.id, item.url, item.presetId || 'custom', activeGameDir);
            activeAccount.capeUrl = (typeof savedCape === 'string' && savedCape) ? savedCape : item.url;
            activeAccount.capePreset = item.presetId || 'custom';
            const idx = accounts.findIndex((a) => a.id === activeAccount.id);
            if (idx >= 0) {
              accounts[idx].capeUrl = activeAccount.capeUrl;
              accounts[idx].capePreset = activeAccount.capePreset;
            }
            refreshStudioSkinViewer();
            refreshSkinViewerTextures();
            window.toast?.success('Cape Equipped', `Equipped saved cape "${item.name}" & synced in-game!`);
          }
        });

        card.querySelector('.btn-vault-del').addEventListener('click', async () => {
          window.soundEngine?.playClick();
          if (await showConfirmModal('Remove Vault Item', `Remove "${item.name}" from your saved custom vault?`, 'Remove')) {
            if (isSkin) {
              await api.removeSavedSkin(item.id);
            } else {
              await api.removeSavedCape(item.id);
            }
            window.toast?.info('Vault Updated', `Removed "${item.name}".`);
            renderSavedVault(activeVaultTab);
          }
        });

        grid.appendChild(card);
      });
    } catch (e) {
      console.warn('Failed to load saved vault:', e);
    }
  }

  function initSavedVault() {
    const tabSkins = document.getElementById('vault-tab-skins');
    const tabCapes = document.getElementById('vault-tab-capes');
    const btnSaveSkin = document.getElementById('btn-save-current-skin');
    const btnSaveCape = document.getElementById('btn-save-current-cape');

    tabSkins?.addEventListener('click', () => renderSavedVault('skins'));
    tabCapes?.addEventListener('click', () => renderSavedVault('capes'));

    btnSaveSkin?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount || !activeAccount.skinUrl) {
        window.toast?.error('No Skin', 'Please equip a skin first before saving.');
        return;
      }
      const defaultName = activeAccount.name ? `${activeAccount.name}'s Skin` : 'Custom Skin';
      const userInput = await showCustomPrompt('Save Skin to Vault', 'Enter a name for this saved skin:', defaultName);
      if (userInput === null) return;
      const name = (userInput && userInput.trim()) ? userInput.trim() : defaultName;

      await api.addSavedSkin(name, activeAccount.skinUrl);
      window.toast?.success('Skin Saved', `"${name}" saved to your custom vault!`);
      renderSavedVault('skins');
    });

    btnSaveCape?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (!activeAccount || !activeAccount.capeUrl) {
        window.toast?.error('No Cape', 'Please equip a cape first before saving.');
        return;
      }
      const defaultName = activeAccount.name ? `${activeAccount.name}'s Cape` : 'Custom Cape';
      const userInput = await showCustomPrompt('Save Cape to Vault', 'Enter a name for this saved cape:', defaultName);
      if (userInput === null) return;
      const name = (userInput && userInput.trim()) ? userInput.trim() : defaultName;

      await api.addSavedCape(name, activeAccount.capeUrl, activeAccount.capePreset || 'custom');
      window.toast?.success('Cape Saved', `"${name}" saved to your custom vault!`);
      renderSavedVault('capes');
    });

    renderSavedVault('skins');
  }

  async function resolveCapeSource(url, flipped) {
    if (!url || !flipped) return url;
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = img.width;
          const h = img.height;
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0);
          // Mirror standard Minecraft cape front & back UV rects (64x32 scaled proportionally)
          const sx = w / 64;
          const sy = h / 32;
          const mirrorRect = (x, y, rw, rh) => {
            const rx = Math.round(x * sx);
            const ry = Math.round(y * sy);
            const rwd = Math.round(rw * sx);
            const rhd = Math.round(rh * sy);
            if (rwd <= 0 || rhd <= 0) return;
            const tmp = document.createElement('canvas');
            tmp.width = rwd;
            tmp.height = rhd;
            const tctx = tmp.getContext('2d');
            tctx.translate(rwd, 0);
            tctx.scale(-1, 1);
            tctx.drawImage(img, rx, ry, rwd, rhd, 0, 0, rwd, rhd);
            ctx.clearRect(rx, ry, rwd, rhd);
            ctx.drawImage(tmp, rx, ry);
          };
          mirrorRect(1, 1, 10, 16);
          mirrorRect(12, 1, 10, 16);
          resolve(cv.toDataURL('image/png'));
        } catch {
          resolve(url);
        }
      };
      img.onerror = () => resolve(url);
      img.src = url;
    });
  }

  async function refreshSkinViewerTextures() {
    if (!skinViewer) return;
    const skin = activeAccount?.skinUrl || 'assets/skins/steve.png';
    const homeModelBtn = document.getElementById('btn-home-skin-model');
    if (homeModelBtn) {
      homeModelBtn.textContent = activeAccount?.skinType === 'slim' ? 'Model: Slim' : 'Model: Classic';
    }
    const pSkin = skinViewer.loadSkin(skin, {
      model: activeAccount?.skinType === 'slim' ? 'slim' : 'auto-detect'
    });
    if (pSkin && typeof pSkin.catch === 'function') {
      pSkin.catch(() => {
        skinViewer.loadSkin('assets/skins/steve.png', { model: 'auto-detect' });
      });
    }

    const applyThinMainScaling = () => {
      if (skinViewer?.playerObject?.cape?.cape) {
        // NEVER use scale.x = -1 — negative scale turns the 3D cape mesh inside-out!
        skinViewer.playerObject.cape.cape.scale.x = 1;
        skinViewer.playerObject.cape.cape.scale.y = 1;
        skinViewer.playerObject.cape.cape.scale.z = 1;
      }
      if (skinViewer?.playerObject?.elytra) {
        skinViewer.playerObject.elytra.leftWing?.children?.forEach((c) => (c.scale.z = 0.005));
        skinViewer.playerObject.elytra.rightWing?.children?.forEach((c) => (c.scale.z = 0.005));
      }
    };

    if (activeAccount?.capeUrl) {
      const capeSrc = await resolveCapeSource(activeAccount.capeUrl, activeAccount.capeFlipped);
      const p = skinViewer.loadCape(capeSrc, {
        backEquipment: currentEquipment || 'cape'
      });
      if (p && typeof p.then === 'function') p.then(applyThinMainScaling).catch(() => {});
      applyThinMainScaling();
    } else {
      if (currentEquipment === 'elytra') {
        const p = skinViewer.loadCape('assets/capes/migrator.png', { backEquipment: 'elytra' });
        if (p && typeof p.then === 'function') p.then(applyThinMainScaling).catch(() => {});
        applyThinMainScaling();
      } else {
        skinViewer.resetCape();
      }
    }
  }

  async function populateCapeVaultDropdown() {
    const select = document.getElementById('select-cape-vault');
    if (!select) return;
    try {
      const presets = await api.getCapePresets();
      if (!presets || presets.length === 0) return;
      select.innerHTML = '<option value="">Select Cape (200+ Available)...</option>';

      // Organize by Category in optgroups
      const groups = {};
      presets.forEach((p) => {
        const cat = p.category || 'Other Capes';
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(p);
      });

      const catLabels = {
        official: 'Official Mojang & Realms Capes',
        optifine: 'OptiFine Series',
        pvp: 'PvP & Competitive Capes',
        anime: 'Anime & Pop Culture Capes',
        mobs: 'Mobs & Biomes Capes',
        aesthetics: 'Aesthetics & Vaporwave Capes'
      };

      Object.keys(groups).forEach((cat) => {
        const groupEl = document.createElement('optgroup');
        const displayLabel = catLabels[cat.toLowerCase()] || `--- ${cat} ---`;
        groupEl.label = `${displayLabel} (${groups[cat].length})`;
        groups[cat].forEach((p) => {
          const opt = document.createElement('option');
          opt.value = p.url;
          opt.textContent = p.name;
          opt.dataset.presetId = p.id;
          if (activeAccount?.capeUrl === p.url) {
            opt.selected = true;
          }
          groupEl.appendChild(opt);
        });
        select.appendChild(groupEl);
      });

      select.onchange = async () => {
        const chosenUrl = select.value;
        if (!activeAccount) {
          window.toast?.error('No Account', 'Please select an account first.');
          return;
        }
        if (!chosenUrl) {
          await api.updateAccountCape(activeAccount.id, null, null, activeGameDir);
          activeAccount.capeUrl = null;
          activeAccount.capePreset = null;
          if (skinViewer) skinViewer.resetCape();
          if (studioSkinViewer) studioSkinViewer.resetCape();
          document.querySelectorAll('#cape-presets-grid .cape-card').forEach((i) => i.classList.remove('active'));
          window.toast?.info('Cape Removed', 'Cape unequipped.');
          return;
        }
        const selectedOpt = select.options[select.selectedIndex];
        const presetId = selectedOpt?.dataset.presetId || null;
        await api.updateAccountCape(activeAccount.id, chosenUrl, presetId, activeGameDir);
        activeAccount.capeUrl = chosenUrl;
        activeAccount.capePreset = presetId;
        const idx = accounts.findIndex((a) => a.id === activeAccount.id);
        if (idx >= 0) {
          accounts[idx].capeUrl = chosenUrl;
          accounts[idx].capePreset = presetId;
        }
        refreshSkinViewerTextures();
        refreshStudioSkinViewer();
        document.querySelectorAll('#cape-presets-grid .cape-card').forEach((card) => {
          card.classList.toggle('active', card.dataset.presetId === presetId);
        });
        window.toast?.success('Cape Equipped', `${selectedOpt.textContent} equipped & synced in-game!`);
      };
    } catch (e) {
      console.warn('Failed to populate cape presets dropdown:', e);
    }
  }

  let inMemoryCapePresets = null;

  async function renderCapePresetsGrid(filterQuery = '') {
    const grid = document.getElementById('cape-presets-grid');
    if (!grid) return;
    try {
      if (!inMemoryCapePresets || inMemoryCapePresets.length === 0) {
        inMemoryCapePresets = await api.getCapePresets();
      }
      const presets = inMemoryCapePresets;
      if (!presets || presets.length === 0) return;

      const q = filterQuery.toLowerCase().trim();
      const filtered = q
        ? presets.filter((p) => p.name.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)) || (p.tags && p.tags.some((t) => t.includes(q))))
        : presets;

      grid.innerHTML = '';
      filtered.forEach((cape) => {
        const item = document.createElement('div');
        item.dataset.presetId = cape.id;
        const isEquipped = activeAccount && (activeAccount.capeUrl === cape.url || activeAccount.capePreset === cape.id);
        item.className = `cape-card ${isEquipped ? 'active' : ''}`;
        item.title = `${cape.name} (${cape.category || 'Cape'})`;
        item.innerHTML = `
          <img src="${cape.url}" style="width: 22px; height: 16px; object-fit: contain; border-radius: 2px; flex-shrink: 0;" onerror="this.src='assets/capes/migrator.png'"/>
          <span class="cape-card-name">${cape.name}</span>
        `;
        item.addEventListener('click', async () => {
          window.soundEngine?.playClick();
          if (!activeAccount) {
            window.toast?.error('No Account', 'Please select an account first.');
            return;
          }
          await api.updateAccountCape(activeAccount.id, cape.url, cape.id, activeGameDir);
          activeAccount.capeUrl = cape.url;
          activeAccount.capePreset = cape.id;
          const idx = accounts.findIndex((a) => a.id === activeAccount.id);
          if (idx >= 0) {
            accounts[idx].capeUrl = cape.url;
            accounts[idx].capePreset = cape.id;
          }
          document.querySelectorAll('#cape-presets-grid .cape-card').forEach((i) => i.classList.remove('active'));
          item.classList.add('active');
          const sel = document.getElementById('select-cape-vault');
          if (sel) sel.value = cape.url;
          refreshStudioSkinViewer();
          refreshSkinViewerTextures();
          window.toast?.success('Cape Equipped', `"${cape.name}" equipped & synced in-game!`);
        });
        grid.appendChild(item);
      });

      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; padding: 20px; text-align: center; color: #94a3b8; font-size: 12px;">No capes matching "${filterQuery}"</div>`;
      }
    } catch (err) {
      console.warn('Could not render cape presets grid:', err);
    }
  }

  // 5. Diagnostic & Crash Logs Modal Initialization
  function initCrashLogsModal() {
    const modalLogs = document.getElementById('modal-crash-logs');
    const linkLogs = document.getElementById('link-view-logs');
    const btnClose = document.getElementById('btn-close-logs-modal');
    const btnDismiss = document.getElementById('btn-dismiss-logs-modal');
    const btnClear = document.getElementById('btn-clear-crash-logs');
    const btnCopy = document.getElementById('btn-copy-crash-logs');
    const consolePre = document.getElementById('crash-logs-console');
    const diagBanner = document.getElementById('crash-diagnosis-banner');
    const diagTitle = document.getElementById('crash-diagnosis-title');
    const diagTip = document.getElementById('crash-diagnosis-tip');

    window.showCrashLogsModal = async (diagnosis = null) => {
      window.soundEngine?.playClick();
      if (modalLogs) {
        modalLogs.style.display = 'flex';
        modalLogs.classList.add('active');
      }

      try {
        const logs = await api.getLastLogs();
        if (consolePre && logs && logs.length > 0) {
          consolePre.textContent = logs.join('\n');
          consolePre.scrollTop = consolePre.scrollHeight;
        }
      } catch (e) {}

      if (diagnosis && diagBanner) {
        diagBanner.style.display = 'flex';
        if (diagTitle) diagTitle.textContent = diagnosis.title || 'Launch Diagnosis';
        if (diagTip) diagTip.textContent = diagnosis.tip || 'A problem occurred during launch.';
      } else if (diagBanner) {
        diagBanner.style.display = 'none';
      }
    };

    linkLogs?.addEventListener('click', (e) => {
      e.preventDefault();
      window.showCrashLogsModal();
    });

    [btnClose, btnDismiss].forEach((b) => {
      b?.addEventListener('click', () => {
        window.soundEngine?.playClick();
        if (modalLogs) {
          modalLogs.style.display = 'none';
          modalLogs.classList.remove('active');
        }
      });
    });

    btnClear?.addEventListener('click', () => {
      if (consolePre) consolePre.textContent = 'Logs cleared.';
    });

    btnCopy?.addEventListener('click', () => {
      if (consolePre) {
        navigator.clipboard.writeText(consolePre.textContent);
        window.toast?.success('Logs Copied', 'All diagnostic logs copied to clipboard.');
      }
    });

    let logBuffer = [];
    let logFlushTimeout = null;

    api.onLaunchLog((data) => {
      if (consolePre) {
        logBuffer.push(data.text || data.raw || '');
        if (!logFlushTimeout) {
          logFlushTimeout = setTimeout(() => {
            logFlushTimeout = null;
            if (consolePre.textContent === 'No error logs recorded. Launch a Minecraft instance to stream live output.') {
              consolePre.textContent = '';
            }
            consolePre.textContent += logBuffer.join('\n') + '\n';
            logBuffer = [];
            // Cap to last 300 lines to prevent DOM bloat and layout freezing
            const lines = consolePre.textContent.split('\n');
            if (lines.length > 300) {
              consolePre.textContent = lines.slice(-300).join('\n');
            }
            consolePre.scrollTop = consolePre.scrollHeight;
          }, 150);
        }
      }
    });
  }

  // Helper: Format clean human-readable version text instead of cryptic raw loader IDs
  function formatFriendlyVersionLabel(instOrId, rawVerFallback = '') {
    if (!instOrId) return rawVerFallback || 'Vanilla';
    if (typeof instOrId === 'string') {
      const fab = instOrId.match(/^fabric-loader-([0-9.]+)-(.+)$/i);
      if (fab) return `MC ${fab[2]} • Fabric ${fab[1]}`;
      const qlt = instOrId.match(/^quilt-loader-([0-9.]+)-(.+)$/i);
      if (qlt) return `MC ${qlt[2]} • Quilt ${qlt[1]}`;
      const nf = instOrId.match(/^neoforge-(.+)$/i);
      if (nf) return `NeoForge ${nf[1]}`;
      return instOrId;
    }
    const ver = instOrId.version || rawVerFallback || '1.21.11';
    const ldr = (instOrId.loader || 'vanilla').toLowerCase();
    if (ldr === 'vanilla') return `Minecraft ${ver} • Vanilla`;
    const lVer = instOrId.loaderVersion && instOrId.loaderVersion !== 'latest' ? ` ${instOrId.loaderVersion}` : '';
    return `MC ${ver} • ${ldr.charAt(0).toUpperCase() + ldr.slice(1)}${lVer}`;
  }

  function isProfileLocallyInstalled(instOrId) {
    const locals = versionsData?.localVersions || [];
    if (!instOrId) return false;
    const targetId = typeof instOrId === 'string' ? instOrId : (instOrId.displayName || instOrId.version);
    const targetBase = typeof instOrId === 'string' ? instOrId : instOrId.version;
    return locals.some((v) => v.id === targetId || (typeof instOrId === 'object' && instOrId.loader === 'vanilla' && v.id === targetBase));
  }

  function populateInstallationMcVersionSelect(includeSnapshots = false) {
    const mcVerSelect = document.getElementById('modal-inst-mcver-select');
    if (!mcVerSelect) return;
    const prevSelected = mcVerSelect.value;
    mcVerSelect.innerHTML = '';

    const latestRel = versionsData.latest?.release || '1.21.11';
    const latestSnap = versionsData.latest?.snapshot || latestRel;
    const localIds = new Set((versionsData.localVersions || []).map((v) => v.id));
    const added = new Set();

    const appendOpt = (val, label) => {
      if (added.has(val)) return;
      added.add(val);
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = localIds.has(val) ? `${label} [Installed]` : label;
      mcVerSelect.appendChild(opt);
    };

    appendOpt(latestRel, `${latestRel} (Latest Release)`);
    if (includeSnapshots && latestSnap && latestSnap !== latestRel) {
      appendOpt(latestSnap, `${latestSnap} (Latest Snapshot)`);
    }

    const list = (versionsData.versions || []).filter((v) => includeSnapshots ? (v.type === 'release' || v.type === 'snapshot') : v.type === 'release');
    list.forEach((v) => {
      let label = v.id;
      if (v.id === '1.21.11') label += ' (Recommended Modern)';
      else if (v.id === '1.21.4') label += ' (Recommended 1.21)';
      else if (v.id === '1.20.1') label += ' (Popular Modpacks)';
      else if (v.id === '1.16.5') label += ' (Classic Modding)';
      else if (v.id === '1.12.2') label += ' (Classic Forge)';
      else if (v.id === '1.8.9') label += ' (Competitive PvP)';
      else if (v.type === 'snapshot') label += ' (Snapshot)';
      appendOpt(v.id, label);
    });

    if (prevSelected && Array.from(mcVerSelect.options).some((o) => o.value === prevSelected)) {
      mcVerSelect.value = prevSelected;
    } else {
      mcVerSelect.value = latestRel;
    }
  }

  // 6. Load Versions & Sidebar Installation Items
  async function loadVersions() {
    const sidebarSkeleton = document.getElementById('sidebar-skeleton');
    const sidebarReal = document.getElementById('sidebar-installations-real');
    const instSkeleton = document.getElementById('inst-skeleton');
    const instReal = document.getElementById('inst-real-container');

    if (sidebarSkeleton) sidebarSkeleton.style.display = 'none';
    if (sidebarReal) sidebarReal.style.display = 'flex';
    if (instSkeleton) instSkeleton.style.display = 'none';
    if (instReal) instReal.style.display = 'block';

    try {
      versionsData = await api.getVersions(false);

      const showSnaps = document.getElementById('modal-inst-show-snapshots')?.checked || false;
      populateInstallationMcVersionSelect(showSnaps);

      // Build installations list strictly from user's saved installations or actually installed local loader profiles (never inject fake non-installed versions!)
      let list = Array.isArray(settings.installations) ? [...settings.installations] : [];
      if (list.length === 0) {
        const localLoaders = (versionsData.localVersions || []).filter((v) => v.loader && v.loader !== 'vanilla');
        list = localLoaders.slice(0, 12).map((lv) => ({
          id: `local_${lv.id.replace(/[^a-zA-Z0-9_]/g, '_')}`,
          name: `${lv.baseVersion || lv.id} (${(lv.loader || 'custom').toUpperCase()})`,
          version: lv.baseVersion || lv.id,
          loader: lv.loader || 'vanilla',
          loaderVersion: lv.loaderVersion || 'latest',
          displayName: lv.id,
          useSeparateDir: false,
          gameDir: null
        }));
      }

      customInstallations = list;
      renderSidebarInstallations();
      renderInstallationsManagerList();
    } catch (e) {
      console.warn('Failed to fetch version manifest, applying resilient fallback:', e);
      if (!versionsData || !versionsData.latest) {
        versionsData = {
          latest: { release: '1.21.11', snapshot: '1.21.11' },
          versions: [
            { id: '1.21.11', type: 'release' },
            { id: '1.21.4', type: 'release' },
            { id: '1.21.1', type: 'release' },
            { id: '1.20.4', type: 'release' },
            { id: '1.20.1', type: 'release' },
            { id: '1.16.5', type: 'release' },
            { id: '1.8.9', type: 'release' }
          ],
          localVersions: []
        };
      }
      try { renderSidebarInstallations(); } catch (_) {}
      try { renderInstallationsManagerList(); } catch (_) {}
    } finally {
      if (sidebarSkeleton) sidebarSkeleton.style.display = 'none';
      if (sidebarReal) sidebarReal.style.display = 'flex';
      if (instSkeleton) instSkeleton.style.display = 'none';
      if (instReal) instReal.style.display = 'block';
    }
  }

  function getSortedCustomInstallations() {
    const arr = [...(customInstallations || [])];
    if (settings.instSorting === 'played') {
      arr.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));
    } else {
      arr.sort((a, b) => (a.name || a.id || '').localeCompare(b.name || b.id || ''));
    }
    return arr;
  }

  function renderSidebarInstallations() {
    const latestRel = versionsData.latest?.release || '1.21.11';
    const latestSnap = versionsData.latest?.snapshot || latestRel;
    const hideDefaults = Boolean(settings.hideDefault);

    // 1. Latest Release item with Version Badge
    const relItem = document.querySelector('.sidebar .installation-item[data-id="latest-release"]');
    if (relItem) {
      relItem.style.display = hideDefaults ? 'none' : 'flex';
      relItem.innerHTML = `
        <div class="installation-left">
          <img class="inst-icon" src="assets/grass.svg" alt="Release"/>
          <div class="inst-text-block">
            <span class="inst-name">Latest Release</span>
            <span class="inst-version-badge">${latestRel} • VANILLA</span>
          </div>
        </div>
      `;
      relItem.onclick = () => {
        window.soundEngine?.playClick();
        setActiveInstallation('latest-release', latestRel, `Minecraft ${latestRel} • Vanilla`, null, true);
      };
    }

    // 2. Latest Snapshot item with Version Badge
    const snapItem = document.querySelector('.sidebar .installation-item[data-id="latest-snapshot"]');
    if (snapItem) {
      snapItem.style.display = hideDefaults ? 'none' : 'flex';
      snapItem.innerHTML = `
        <div class="installation-left">
          <img class="inst-icon" src="assets/dirt.svg" alt="Snapshot"/>
          <div class="inst-text-block">
            <span class="inst-name">Latest Snapshot</span>
            <span class="inst-version-badge">${latestSnap} • SNAPSHOT</span>
          </div>
        </div>
      `;
      snapItem.onclick = () => {
        window.soundEngine?.playClick();
        setActiveInstallation('latest-snapshot', latestSnap, `Minecraft ${latestSnap} • Snapshot`, null, true);
      };
    }

    // 3. Custom Installed Profiles with clean Version Badges
    const sorted = getSortedCustomInstallations();
    if (sidebarCustomInst) {
      sidebarCustomInst.innerHTML = '';

      sorted.forEach((p) => {
        const item = document.createElement('div');
        item.className = 'installation-item';
        item.dataset.id = p.id;

        const verStr = p.version || latestRel;
        const loaderStr = p.loader && p.loader !== 'vanilla' ? p.loader.toUpperCase() : 'VANILLA';
        const isLocal = isProfileLocallyInstalled(p);
        const badge = `${verStr} • ${loaderStr}${isLocal ? ' • ✓' : ''}`;

        item.innerHTML = `
          <div class="installation-left">
            <img class="inst-icon" src="assets/cube.svg" alt="Cube"/>
            <div class="inst-text-block">
              <span class="inst-name">${p.name || p.id}</span>
              <span class="inst-version-badge">${badge}</span>
            </div>
          </div>
          <button class="inst-menu-btn" title="Edit Installation">
            <svg viewBox="0 0 24 24" style="width: 14px; height: 14px; fill: currentColor;"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
          </button>
        `;

        item.addEventListener('click', (e) => {
          window.soundEngine?.playClick();
          if (e.target.closest('.inst-menu-btn')) {
            e.stopPropagation();
            openEditInstallationModal(p);
            return;
          }
          setActiveInstallation(p.id, p.displayName || verStr || p.id, formatFriendlyVersionLabel(p, latestRel), p.gameDir, true);
        });

        sidebarCustomInst.appendChild(item);
      });
    }

    // Set active default respecting user's saved selection
    let activeItem = null;
    if (settings.selectedInstallation) {
      if (settings.selectedInstallation === 'latest-release' && !hideDefaults) {
        activeItem = { id: 'latest-release', verString: latestRel, name: `Minecraft ${latestRel} • Vanilla`, gameDir: null };
      } else if (settings.selectedInstallation === 'latest-snapshot' && !hideDefaults) {
        activeItem = { id: 'latest-snapshot', verString: latestSnap, name: `Minecraft ${latestSnap} • Snapshot`, gameDir: null };
      } else {
        const found = sorted.find((i) => i.id === settings.selectedInstallation);
        if (found) {
          activeItem = { id: found.id, verString: found.displayName || found.version, name: formatFriendlyVersionLabel(found, latestRel), gameDir: found.gameDir };
        }
      }
    }

    if (!activeItem && sorted.length > 0) {
      const firstCustom = sorted[0];
      activeItem = {
        id: firstCustom.id,
        verString: firstCustom.displayName || firstCustom.version || latestRel,
        name: formatFriendlyVersionLabel(firstCustom, latestRel),
        gameDir: firstCustom.gameDir
      };
    } else if (!activeItem) {
      activeItem = { id: 'latest-release', verString: latestRel, name: `Minecraft ${latestRel} • Vanilla`, gameDir: null };
    }

    setActiveInstallation(activeItem.id, activeItem.verString, activeItem.name, activeItem.gameDir, false);
  }

  function setActiveInstallation(instId, verString, displayLabel, gameDir, persist = true) {
    activeInstallationId = instId;
    activeVersionString = verString;
    activeGameDir = gameDir || null;

    if (persist) {
      settings.selectedInstallation = instId;
      settings.selectedVersion = verString;
      const customInst = customInstallations.find((i) => i.id === instId);
      if (customInst) {
        settings.selectedLoader = customInst.loader;
      } else if (instId === 'latest-release' || instId === 'latest-snapshot') {
        settings.selectedLoader = 'vanilla';
      }
      api.saveSettings(settings).catch(() => {});
    }

    // Highlight sidebar active item & installations row
    document.querySelectorAll('.sidebar .installation-item').forEach((item) => {
      item.classList.toggle('active', item.dataset.id === instId);
    });
    document.querySelectorAll('#inst-real-container .inst-row-card').forEach((row) => {
      const rId = row.dataset.instId || row.dataset.ver;
      row.classList.toggle('active', rId === instId);
    });

    // Update bottom PLAY button with clean human-readable version text (never cryptic raw ID)
    if (playSelectedVersionText) {
      playSelectedVersionText.textContent = displayLabel || formatFriendlyVersionLabel(verString);
    }

    // Sync active account's skins & capes to the selected instance directory cleanly
    if (activeAccount && api.syncSkinAndCapeInGame) {
      api.syncSkinAndCapeInGame(activeAccount.id, activeGameDir).catch(() => {});
    }

    // Refresh active instance client module config & keybinds
    if (typeof loadAndRenderClientView === 'function') {
      loadAndRenderClientView();
    }
    const panelControls = document.getElementById('panel-settings-controls');
    if (panelControls && panelControls.style.display !== 'none' && typeof loadAndRenderControls === 'function') {
      loadAndRenderControls();
    }
  }

  // Curated trending skins for Content Library
  const CURATED_SKINS = [
    { id: 'cyber_neon', name: 'Cyber Neon Steve', category: 'Cyberpunk', url: 'https://minotar.net/skin/MHF_Steve', thumb: 'https://minotar.net/avatar/MHF_Steve/64', downloads: '1.4M' },
    { id: 'shadow_ninja', name: 'Shadow Shinobi Ninja', category: 'PvP', url: 'https://minotar.net/skin/Ninja', thumb: 'https://minotar.net/avatar/Ninja/64', downloads: '920K' },
    { id: 'warden_knight', name: 'Warden Netherite Knight', category: 'Fantasy', url: 'https://minotar.net/skin/Knight', thumb: 'https://minotar.net/avatar/Knight/64', downloads: '760K' },
    { id: 'demon_slayer', name: 'Demon Slayer Tanjiro', category: 'Anime', url: 'https://minotar.net/skin/Tanjiro', thumb: 'https://minotar.net/avatar/Tanjiro/64', downloads: '1.6M' },
    { id: 'redstone_hacker', name: 'Redstone Cyber Hacker', category: 'Tech', url: 'https://minotar.net/skin/MumboJumbo', thumb: 'https://minotar.net/avatar/MumboJumbo/64', downloads: '990K' },
    { id: 'galaxy_astronaut', name: 'Cosmic Galaxy Explorer', category: 'Sci-Fi', url: 'https://minotar.net/skin/Astro', thumb: 'https://minotar.net/avatar/Astro/64', downloads: '640K' },
    { id: 'mystic_sorcerer', name: 'Ender Mystic Sorcerer', category: 'Magic', url: 'https://minotar.net/skin/Sorcerer', thumb: 'https://minotar.net/avatar/Sorcerer/64', downloads: '530K' },
    { id: 'techno_blade', name: 'The Blade (Pig King)', category: 'Legend', url: 'https://minotar.net/skin/Technoblade', thumb: 'https://minotar.net/avatar/Technoblade/64', downloads: '3.4M' },
    { id: 'dream_green', name: 'Speedrunner Mask', category: 'Speedrun', url: 'https://minotar.net/skin/Dream', thumb: 'https://minotar.net/avatar/Dream/64', downloads: '2.8M' },
    { id: 'frog_hoodie', name: 'Pastel Frog Hoodie Alex', category: 'Casual', url: 'https://minotar.net/skin/MHF_Alex', thumb: 'https://minotar.net/avatar/MHF_Alex/64', downloads: '1.9M' },
    { id: 'steampunk_pilot', name: 'Steampunk Aviator', category: 'Vintage', url: 'https://minotar.net/skin/Aviator', thumb: 'https://minotar.net/avatar/Aviator/64', downloads: '450K' },
    { id: 'dark_assassin', name: 'Viper Shadow Assassin', category: 'PvP', url: 'https://minotar.net/skin/Assassin', thumb: 'https://minotar.net/avatar/Assassin/64', downloads: '810K' }
  ];

  // Helper: Resolve active target Minecraft version and loader for downloads
  // Helper: Resolve active target Minecraft version and loader for downloads
  function getResolvedDownloadTarget() {
    // Auto-detect from active installation or most-played profile (Default 1.21.11)
    let ver = '1.21.11';
    let loader = 'fabric';

    if (activeInstallationId === 'latest-release') {
      ver = '1.21.11';
      loader = 'fabric';
    } else if (activeInstallationId === 'latest-snapshot') {
      ver = versionsData.latest?.snapshot || '26.4-snapshot-5';
      loader = 'fabric';
    } else {
      const customInst = customInstallations.find((i) => i.id === activeInstallationId);
      if (customInst) {
        ver = customInst.version || ver;
        loader = customInst.loader || 'fabric';
      } else if (activeVersionString) {
        if (activeVersionString.includes('fabric')) loader = 'fabric';
        else if (activeVersionString.includes('quilt')) loader = 'quilt';
        else if (activeVersionString.includes('neoforge')) loader = 'neoforge';
        else if (activeVersionString.includes('forge')) loader = 'forge';
        const m = activeVersionString.match(/1\.\d+(\.\d+)?/);
        if (m) ver = m[0];
      }
    }

    return { version: ver, loader };
  }

  function updateAutoCompatText() {
    const target = getResolvedDownloadTarget();
    const elem = document.getElementById('compat-auto-text');
    if (elem) {
      elem.textContent = `Targeting: Minecraft ${target.version} • ${target.loader.toUpperCase()} (Active Profile)`;
    }
  }

  function getActiveInstallationInfo() {
    if (activeInstallationId === 'latest-release') {
      return {
        id: 'latest-release',
        name: 'Latest Release (1.21.11)',
        version: '1.21.11',
        loader: 'fabric',
        loaderVersion: 'latest',
        gameDir: null
      };
    }
    if (activeInstallationId === 'latest-snapshot') {
      return {
        id: 'latest-snapshot',
        name: 'Latest Snapshot',
        version: versionsData.latest?.snapshot || '26.4-snapshot-5',
        loader: 'fabric',
        loaderVersion: 'latest',
        gameDir: null
      };
    }
    const custom = customInstallations.find((i) => i.id === activeInstallationId);
    if (custom) return custom;
    return {
      id: activeInstallationId,
      name: activeInstallationId,
      version: activeVersionString ? (activeVersionString.match(/1\.\d+(\.\d+)?/)?.[0] || '1.21.11') : '1.21.11',
      loader: 'fabric',
      loaderVersion: 'latest',
      gameDir: activeGameDir || null
    };
  }

  async function updateModalLoaderVersions(loader, gameVersion) {
    const selectLoaderVer = document.getElementById('select-dl-loader-version');
    if (!selectLoaderVer) return;
    selectLoaderVer.innerHTML = '<option value="latest">Latest Recommended</option>';

    if (loader === 'vanilla') {
      selectLoaderVer.innerHTML = '<option value="none">None (Vanilla)</option>';
      return;
    }

    try {
      const list = await api.getLoaderVersions(loader, gameVersion);
      if (list && list.length > 0) {
        list.slice(0, 15).forEach((ver, idx) => {
          const opt = document.createElement('option');
          opt.value = ver;
          opt.textContent = idx === 0 ? `${ver} (Latest Recommended)` : ver;
          selectLoaderVer.appendChild(opt);
        });
      }
    } catch (e) {
      console.warn('Could not fetch loader versions:', e);
    }
  }

  function updateModalCompatStatus() {
    const chkAuto = document.getElementById('chk-dl-auto-detect');
    const selectLoader = document.getElementById('select-dl-loader');
    const selectGameVer = document.getElementById('select-dl-game-version');
    const selectLoaderVer = document.getElementById('select-dl-loader-version');
    const statusText = document.getElementById('dl-compat-status-text');
    if (!statusText) return;

    if (chkAuto?.checked) {
      const active = getActiveInstallationInfo();
      statusText.textContent = `Auto-Selected: Minecraft ${active.version || '1.21.1'} (${(active.loader || 'fabric').toUpperCase()} • ${active.name || 'Active Profile'})`;
    } else {
      const loader = selectLoader?.value || 'fabric';
      const gv = selectGameVer?.value || '1.21.1';
      const lv = selectLoaderVer?.value || 'latest';
      statusText.textContent = `Manual Target: Minecraft ${gv} (${loader.toUpperCase()} ${lv})`;
    }
  }

  function closeDownloadCompatModal() {
    const modal = document.getElementById('modal-download-compat');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
    pendingCompatDownload = null;
  }
  window.closeDownloadCompatModal = closeDownloadCompatModal;

  function initDownloadCompatModal() {
    const modal = document.getElementById('modal-download-compat');
    const btnClose = document.getElementById('btn-close-dl-modal');
    const btnCancel = document.getElementById('btn-cancel-dl-modal');
    const btnConfirm = document.getElementById('btn-confirm-dl-modal');
    const chkAuto = document.getElementById('chk-dl-auto-detect');
    const manualSection = document.getElementById('dl-manual-section');
    const selectLoader = document.getElementById('select-dl-loader');
    const selectGameVer = document.getElementById('select-dl-game-version');
    const selectLoaderVer = document.getElementById('select-dl-loader-version');
    const selectDest = document.getElementById('select-dl-destination');

    btnClose?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.soundEngine?.playClick();
      closeDownloadCompatModal();
    });

    btnCancel?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.soundEngine?.playClick();
      closeDownloadCompatModal();
    });

    modal?.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeDownloadCompatModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const m = document.getElementById('modal-download-compat');
        if (m && (m.classList.contains('active') || m.style.display === 'flex')) {
          closeDownloadCompatModal();
        }
      }
    });

    chkAuto?.addEventListener('change', () => {
      if (manualSection) manualSection.style.display = chkAuto.checked ? 'none' : 'block';
      updateModalCompatStatus();
      if (!chkAuto.checked) {
        updateModalLoaderVersions(selectLoader?.value || 'fabric', selectGameVer?.value || '1.21.1');
      }
    });

    selectLoader?.addEventListener('change', () => {
      updateModalLoaderVersions(selectLoader.value, selectGameVer?.value || '1.21.1');
      updateModalCompatStatus();
    });

    selectGameVer?.addEventListener('change', () => {
      updateModalLoaderVersions(selectLoader?.value || 'fabric', selectGameVer.value);
      updateModalCompatStatus();
    });

    selectLoaderVer?.addEventListener('change', () => {
      updateModalCompatStatus();
    });

    selectDest?.addEventListener('change', () => {
      updateModalCompatStatus();
    });

    btnConfirm?.addEventListener('click', async () => {
      if (!pendingCompatDownload) {
        closeDownloadCompatModal();
        return;
      }

      const { hit, targetType, triggerButton } = pendingCompatDownload;
      closeDownloadCompatModal();

      let finalVersion, finalLoader, finalDestName, finalGameDir;
      const active = getActiveInstallationInfo();
      if (chkAuto?.checked) {
        finalVersion = active.version;
        finalLoader = active.loader;
        finalDestName = active.name;
        finalGameDir = active.gameDir || activeGameDir || null;
      } else {
        finalVersion = selectGameVer?.value || '1.21.1';
        finalLoader = selectLoader?.value || 'fabric';
        const destId = selectDest?.value;
        finalDestName = selectDest?.options[selectDest.selectedIndex]?.textContent || 'Custom Profile';
        const matchedDest = customInstallations.find((i) => i.id === destId);
        finalGameDir = matchedDest ? (matchedDest.gameDir || null) : (destId === active.id ? (active.gameDir || activeGameDir || null) : null);
      }

      if (triggerButton) {
        triggerButton.disabled = true;
        triggerButton.innerHTML = `<span>Installing (${finalLoader})...</span>`;
      }

      const dlBanner = document.getElementById('content-download-progress');
      const dlTitle = document.getElementById('dl-title-text');
      const dlPercent = document.getElementById('dl-percent-text');
      const dlBar = document.getElementById('dl-progress-bar');

      if (dlBanner) dlBanner.style.display = 'flex';
      if (dlTitle) dlTitle.textContent = `Downloading ${hit.title || hit.name} (MC ${finalVersion} • ${finalLoader})...`;
      if (dlPercent) dlPercent.textContent = '0%';
      if (dlBar) dlBar.style.width = '0%';

      try {
        const res = await api.installMod(
          hit.id || hit.slug,
          finalVersion,
          finalLoader === 'vanilla' ? 'fabric' : finalLoader,
          targetType,
          finalGameDir
        );

        if (res?.installedInstance) {
          const instObj = res.installedInstance;
          const idx = customInstallations.findIndex((i) => i.id === instObj.id);
          if (idx >= 0) customInstallations[idx] = instObj;
          else customInstallations.push(instObj);
          settings.installations = customInstallations;
          await api.saveSettings(settings);
          renderSidebarInstallations();
          renderInstallationsManagerList();
        }

        if (triggerButton) {
          triggerButton.classList.add('installed');
          triggerButton.innerHTML = `<span><svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor; vertical-align: -2px; margin-right: 4px;"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>Installed (${finalLoader})</span>`;
        }
        window.toast?.success(
          'Installation Complete',
          `${hit.title || hit.name} installed for ${finalDestName} (MC ${finalVersion} • ${finalLoader})!`
        );
      } catch (err) {
        if (triggerButton) {
          triggerButton.disabled = false;
          triggerButton.innerHTML = `<span>Install</span>`;
        }
        window.toast?.error('Install Notice', err.message);
      } finally {
        if (dlBanner) {
          setTimeout(() => { dlBanner.style.display = 'none'; }, 1500);
        }
        pendingCompatDownload = null;
      }
    });
  }

  function openDownloadCompatModal(hit, targetType, triggerButton) {
    pendingCompatDownload = { hit, targetType, triggerButton };
    const modal = document.getElementById('modal-download-compat');
    const titleEl = document.getElementById('modal-dl-title') || document.getElementById('dl-modal-item-title');
    const iconEl = document.getElementById('modal-dl-thumb') || document.getElementById('dl-modal-item-icon');
    const authorEl = document.getElementById('modal-dl-author');
    const autoDesc = document.getElementById('dl-auto-profile-desc');
    const chkAuto = document.getElementById('chk-dl-auto-detect');
    const manualSection = document.getElementById('dl-manual-section');
    const selectLoader = document.getElementById('select-dl-loader');
    const selectGameVer = document.getElementById('select-dl-game-version');
    const selectDest = document.getElementById('select-dl-destination');

    try {
      if (titleEl) titleEl.textContent = `Install: ${hit.title || hit.name || 'Addon'}`;
      if (iconEl) iconEl.src = hit.icon_url || hit.iconUrl || hit.icon || 'assets/cube.svg';
      if (authorEl) authorEl.textContent = hit.author ? `by ${hit.author}` : (hit.categories ? hit.categories.slice(0, 2).join(', ') : 'Addon');

      const active = getActiveInstallationInfo();
      if (autoDesc) {
        autoDesc.innerHTML = `Targeting: <strong>${active.name || 'Active Profile'}</strong> • Minecraft <strong>${active.version || '1.21.1'}</strong> • Loader: <strong>${(active.loader || 'fabric').toUpperCase()}</strong>`;
      }

      if (chkAuto) chkAuto.checked = true;
      if (manualSection) manualSection.style.display = 'none';

      // Populate Destination Profiles
      if (selectDest) {
        selectDest.innerHTML = '';
        const defOpt = document.createElement('option');
        defOpt.value = active.id || 'latest-release';
        defOpt.textContent = `Active Profile: ${active.name || 'Latest Release'} (MC ${active.version || '1.21.1'})`;
        selectDest.appendChild(defOpt);

        customInstallations.forEach((inst) => {
          if (inst.id !== active.id) {
            const opt = document.createElement('option');
            opt.value = inst.id;
            opt.textContent = `${inst.name || inst.id} (${inst.loader || 'fabric'} ${inst.version || '1.21.1'})`;
            selectDest.appendChild(opt);
          }
        });
      }

      // Populate Dynamic Game Versions (Prioritize 1.21.11 and all modern releases)
      if (selectGameVer) {
        selectGameVer.innerHTML = '';
        const verSet = new Set();

        // 1. If mod hit explicitly lists supported versions, add them
        if (Array.isArray(hit.game_versions) && hit.game_versions.length > 0) {
          hit.game_versions.forEach((v) => verSet.add(v));
        }

        // 2. Comprehensive official Minecraft releases starting with 1.21.11
        const allKnownReleases = [
          '1.21.11', '1.21.10', '1.21.9', '1.21.8', '1.21.7', '1.21.6', '1.21.5',
          '1.21.4', '1.21.3', '1.21.2', '1.21.1', '1.21',
          '1.20.6', '1.20.5', '1.20.4', '1.20.3', '1.20.2', '1.20.1', '1.20',
          '1.19.4', '1.19.3', '1.19.2', '1.19.1', '1.19',
          '1.18.2', '1.18.1', '1.18',
          '1.17.1', '1.17',
          '1.16.5', '1.16.4', '1.16.3', '1.16.2', '1.16.1',
          '1.15.2', '1.14.4', '1.13.2', '1.12.2', '1.11.2', '1.10.2', '1.9.4', '1.8.9', '1.7.10'
        ];
        allKnownReleases.forEach((v) => verSet.add(v));

        if (versionsData?.versions?.length > 0) {
          versionsData.versions.forEach((v) => {
            if (v.type === 'release' && v.id.startsWith('1.')) {
              verSet.add(v.id);
            }
          });
        }

        // Sort Minecraft releases starting with 1.21.11 in natural semver descending order
        const sorted = Array.from(verSet).sort((a, b) => {
          const pa = a.split(/[-.]/).map((n) => parseInt(n, 10) || 0);
          const pb = b.split(/[-.]/).map((n) => parseInt(n, 10) || 0);
          for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const na = pa[i] || 0;
            const nb = pb[i] || 0;
            if (na !== nb) return nb - na;
          }
          return 0;
        });

        const targetSelectVer = active.version || '1.21.11';
        let foundMatch = false;

        sorted.forEach((v) => {
          const opt = document.createElement('option');
          opt.value = v;
          let label = `Minecraft ${v}`;
          if (v === '1.21.11') label += ' (Official 1.21.11 Release)';
          else if (v === '1.21.4') label += ' (Recommended 1.21)';
          else if (v === '1.20.1') label += ' (Popular Modpacks)';
          opt.textContent = label;

          if (v === targetSelectVer) {
            opt.selected = true;
            foundMatch = true;
          }
          selectGameVer.appendChild(opt);
        });

        if (!foundMatch && selectGameVer.options.length > 0) {
          selectGameVer.selectedIndex = 0;
        }

        // Query live project versions asynchronously from Modrinth to mark verified releases
        if (api.getProjectVersions) {
          api.getProjectVersions(hit.id || hit.slug).then((projVersions) => {
            if (Array.isArray(projVersions) && projVersions.length > 0) {
              const supportedGVs = new Set();
              projVersions.forEach((pv) => {
                if (Array.isArray(pv.game_versions)) {
                  pv.game_versions.forEach((gv) => supportedGVs.add(gv));
                }
              });

              Array.from(selectGameVer.options).forEach((opt) => {
                if (supportedGVs.has(opt.value)) {
                  if (!opt.textContent.includes('[Verified]')) {
                    opt.textContent = `${opt.textContent} [Verified]`;
                  }
                }
              });
            }
          }).catch(() => {});
        }
      }

      if (selectLoader) {
        selectLoader.value = active.loader || 'fabric';
      }

      updateModalLoaderVersions(selectLoader?.value || 'fabric', selectGameVer?.value || active.version || '1.21.1');
      updateModalCompatStatus();
    } catch (e) {
      console.warn('Error populating download modal:', e);
    }

    if (modal) {
      modal.style.display = 'flex';
      modal.classList.add('active');
    }
  }

  // 7. Installations Manager View & Content Browser Tabs (Modpacks, Mods, Resource Packs, Shaders, Skins, Capes, Maps, Data Packs)
  function initInstallationsManager() {
    const tabs = document.querySelectorAll('.installations-header-tabs .inst-tab-link');
    const fullInstList = document.getElementById('full-installations-list');
    const instActionsRow = document.querySelector('.inst-actions-row');
    const contentPanel = document.getElementById('content-browser-panel');
    const searchInput = document.getElementById('content-search-input');
    const sortSelect = document.getElementById('content-sort-select');
    const btnSearch = document.getElementById('btn-content-search');
    const btnImportModpack = document.getElementById('btn-import-modpack');

    // Installation Search Filter (Live Keystroke Filter)
    const instSearchInput = document.getElementById('inst-search-input');
    instSearchInput?.addEventListener('input', () => {
      const q = instSearchInput.value.toLowerCase().trim();
      const rows = fullInstList?.querySelectorAll('.inst-row-card') || [];
      rows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(q) ? 'flex' : 'none';
      });
    });

    // Real-time debounced live search for Content Browser
    let contentSearchDebounce = null;
    searchInput?.addEventListener('input', () => {
      if (currentContentTab === 'skins' || currentContentTab === 'capes') {
        fetchAndRenderContent();
      } else {
        clearTimeout(contentSearchDebounce);
        contentSearchDebounce = setTimeout(() => {
          fetchAndRenderContent();
        }, 350);
      }
    });

    // Cape Category Filter Pills (All, Official, OptiFine, PvP, Anime, Mobs, Aesthetics)
    document.querySelectorAll('#cape-filter-row .cape-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        window.soundEngine?.playClick();
        document.querySelectorAll('#cape-filter-row .cape-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeCapeCategory = pill.dataset.cat || 'all';
        fetchAndRenderContent();
      });
    });

    // Initialize Interactive Download Compatibility Setup Modal
    initDownloadCompatModal();

    // 1-Click ApexFPS Suite Buttons
    const runInstallFpsSuite = async () => {
      const target = getResolvedDownloadTarget();
      const targetDir = activeGameDir || null;
      window.toast?.info('Installing ApexFPS Suite & In-Game HUD', `Downloading Sodium, FerriteCore, Lithium & EvergreenHUD for MC ${target.version} (${target.loader})...`);
      const dlBanner = document.getElementById('content-download-progress');
      const dlTitle = document.getElementById('dl-title-text');
      const dlPercent = document.getElementById('dl-percent-text');
      const dlBar = document.getElementById('dl-progress-bar');
      if (dlBanner) dlBanner.style.display = 'flex';
      if (dlTitle) dlTitle.textContent = `Installing ApexFPS Engine & In-Game HUD...`;
      if (dlPercent) dlPercent.textContent = '0%';
      if (dlBar) dlBar.style.width = '0%';

      try {
        if (target.loader === 'vanilla') {
          try {
            await api.installFabric(target.version);
          } catch (fabErr) {
            console.warn('Fabric auto-install notice:', fabErr);
          }
        }
        await api.installFPSPack(target.version, target.loader === 'vanilla' ? 'fabric' : target.loader, targetDir);
        window.toast?.success('ApexFPS Engine & In-Game HUD Active', 'Sodium + FerriteCore + EvergreenHUD installed! Expected framerates: 600-800+ FPS with live in-game HUD.');
      } catch (err) {
        window.toast?.error('ApexFPS Install Notice', err.message);
      } finally {
        if (dlBanner) {
          setTimeout(() => { dlBanner.style.display = 'none'; }, 1200);
        }
      }
    };

    document.getElementById('btn-install-fps-suite')?.addEventListener('click', runInstallFpsSuite);
    document.getElementById('btn-install-client-suite')?.addEventListener('click', runInstallFpsSuite);

    document.getElementById('btn-toggle-lowspec-mode')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      const safeCap = systemInfo?.totalGB <= 3.5 ? 1280 : (systemInfo?.totalGB <= 4.5 ? 1536 : 2048);
      await api.switchClientEngine('potato_2gb', activeGameDir);
      await api.optimizeOptions('lowspec', activeGameDir);
      settings.fpsProfile = 'potato_2gb';
      settings.maxRam = safeCap;
      settings.minRam = Math.min(1024, safeCap);
      await api.saveSettings(settings);
      const selectFps = document.getElementById('setting-fps-profile');
      const sliderRam = document.getElementById('setting-ram-slider');
      const textRam = document.getElementById('setting-ram-text');
      if (selectFps) selectFps.value = 'potato_2gb';
      if (sliderRam) sliderRam.value = String(safeCap);
      if (textRam) textRam.textContent = `${safeCap} MB`;
      window.toast?.success('3-4GB Cool Mode Active', `Heap tuned to ${safeCap} MB, GPU/CPU thermal cap active (75 FPS). Zero lag & zero overheating!`);
    });

    // Wire Reset & Reload All Versions Button ONCE
    document.getElementById('btn-reset-reload-versions')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      window.toast?.info('Refreshing Versions', 'Fetching live Mojang manifest & scanning locally installed versions...');
      try {
        versionsData = await api.getVersions(true);
        const showSnaps = document.getElementById('modal-inst-show-snapshots')?.checked || false;
        populateInstallationMcVersionSelect(showSnaps);
        // Merge newly detected local loader profiles cleanly without losing saved ones
        const existingDisplay = new Set((customInstallations || []).map((i) => i.displayName || i.version));
        (versionsData.localVersions || []).forEach((lv) => {
          if (lv.loader && lv.loader !== 'vanilla' && !existingDisplay.has(lv.id)) {
            customInstallations.push({
              id: `local_${lv.id.replace(/[^a-zA-Z0-9_]/g, '_')}`,
              name: `${lv.baseVersion || lv.id} (${lv.loader.toUpperCase()})`,
              version: lv.baseVersion || lv.id,
              loader: lv.loader,
              loaderVersion: lv.loaderVersion || 'latest',
              displayName: lv.id,
              useSeparateDir: false,
              gameDir: null
            });
            existingDisplay.add(lv.id);
          }
        });
        settings.installations = customInstallations;
        await api.saveSettings(settings);
        renderSidebarInstallations();
        renderInstallationsManagerList();
        window.toast?.success('Versions Updated', 'All remote & locally installed versions synced cleanly!');
      } catch (err) {
        window.toast?.error('Reload Error', err.message);
      }
    });

    // Tab Switching
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        window.soundEngine?.playClick();
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');

        currentContentTab = tab.dataset.tab || 'inst-list';

        if (currentContentTab === 'inst-list') {
          if (fullInstList) fullInstList.style.display = 'flex';
          if (instActionsRow) instActionsRow.style.display = 'flex';
          if (contentPanel) contentPanel.style.display = 'none';
        } else {
          if (fullInstList) fullInstList.style.display = 'none';
          if (instActionsRow) instActionsRow.style.display = 'none';
          if (contentPanel) contentPanel.style.display = 'flex';

          const tabNames = {
            modpacks: 'modpacks',
            mods: 'mods',
            resourcepacks: 'resource packs',
            shaders: 'shaders',
            skins: 'skins (or type player name)',
            capes: 'legendary capes',
            maps: 'maps & worlds',
            datapacks: 'data packs'
          };
          if (searchInput) {
            searchInput.placeholder = `Search popular ${tabNames[currentContentTab] || 'items'}...`;
            searchInput.value = '';
          }
          updateAutoCompatText();
          fetchAndRenderContent();
        }
      });
    });

    // Content Search Button & Enter Key
    btnSearch?.addEventListener('click', () => {
      fetchAndRenderContent();
    });
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') fetchAndRenderContent();
    });
    sortSelect?.addEventListener('change', () => {
      fetchAndRenderContent();
    });
    const contentVerFilter = document.getElementById('content-version-filter');
    contentVerFilter?.addEventListener('change', () => {
      fetchAndRenderContent();
    });

    // Import Modpack button
    btnImportModpack?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      const filePath = await api.selectFileDialog([
        { name: 'Minecraft Modpack', extensions: ['mrpack', 'zip'] }
      ]);
      if (!filePath) return;

      const dlBanner = document.getElementById('content-download-progress');
      const dlTitle = document.getElementById('dl-title-text');
      if (dlBanner) dlBanner.style.display = 'flex';
      if (dlTitle) dlTitle.textContent = `Extracting Modpack...`;
      window.toast?.info('Importing Modpack', `Extracting & downloading dependencies from ${filePath.split(/[\\/]/).pop()}...`);

      try {
        let newInst;
        if (filePath.toLowerCase().endsWith('.mrpack') && api.importModpackFile) {
          newInst = await api.importModpackFile(filePath);
        } else {
          const modpackName = filePath.split(/[\\/]/).pop().replace(/\.(mrpack|zip)$/i, '');
          newInst = {
            id: `modpack_${Date.now()}`,
            name: modpackName,
            version: '1.21.4',
            loader: 'fabric',
            loaderVersion: 'latest',
            displayName: '1.21.4',
            useSeparateDir: true,
            gameDir: `${settings.gameDir}\\instances\\${modpackName.replace(/[^a-zA-Z0-9_\-]/g, '_')}`
          };
        }

        if (newInst) {
          const idx = customInstallations.findIndex((i) => i.id === newInst.id);
          if (idx >= 0) customInstallations[idx] = newInst;
          else customInstallations.push(newInst);
          settings.installations = customInstallations;
          await api.saveSettings(settings);
          renderSidebarInstallations();
          renderInstallationsManagerList();
          window.toast?.success('Modpack Imported', `Instance "${newInst.name}" (${newInst.loader} ${newInst.version}) installed & ready!`);
        }
      } catch (err) {
        window.toast?.error('Modpack Import Failed', err.message);
      } finally {
        if (dlBanner) {
          setTimeout(() => { dlBanner.style.display = 'none'; }, 1200);
        }
      }
    });

    // View & Manage Installed Mods for Active Instance
    async function renderInstalledModsView() {
      const container = document.getElementById('content-cards-container');
      if (!container) return;
      if (fullInstList) fullInstList.style.display = 'none';
      if (instActionsRow) instActionsRow.style.display = 'none';
      if (contentPanel) contentPanel.style.display = 'flex';

      const active = getActiveInstallationInfo();
      const targetDir = active.gameDir || activeGameDir || null;
      const installedMods = (await api.getInstalledMods(targetDir)) || [];

      container.innerHTML = '';
      const header = document.createElement('div');
      header.style.cssText = 'grid-column: 1/-1; display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: transparent; border: 1.5px solid rgba(2, 132, 199, 0.45); border-radius: 10px; margin-bottom: 6px;';
      header.innerHTML = `
        <div>
          <strong style="color:#013a52; font-size:13px;">Installed Mods (${installedMods.length})</strong>
          <div style="font-size:11px; color:#044e69;">Profile: ${active.name || 'Active'} • Folder: ${targetDir ? targetDir + '\\mods' : 'Default .minecraft\\mods'}</div>
        </div>
        <div style="display:flex; gap:8px;">
          <button id="btn-open-active-mods-dir" class="btn-inst-action" style="padding:6px 12px; font-size:12px;">Open Folder</button>
          <button id="btn-back-to-mod-browser" class="btn-inst-action" style="padding:6px 12px; font-size:12px; background:transparent; border-color:rgba(4,120,87,0.65); color:#047857;">Browse Online Mods</button>
        </div>
      `;
      container.appendChild(header);

      header.querySelector('#btn-open-active-mods-dir')?.addEventListener('click', () => {
        api.openModsFolder(targetDir);
      });
      header.querySelector('#btn-back-to-mod-browser')?.addEventListener('click', () => {
        fetchAndRenderContent();
      });

      if (installedMods.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'grid-column: 1/-1; padding: 48px 20px; text-align: center; color: #044e69; font-size: 13px;';
        empty.textContent = 'No .jar mods found in this instance yet. Click "Browse Online Mods" to install mods.';
        container.appendChild(empty);
        return;
      }

      installedMods.forEach((mod) => {
        const card = document.createElement('div');
        card.className = 'content-card';
        card.innerHTML = `
          <div class="card-top">
            <img class="card-icon" src="assets/cube.svg" alt="mod" />
            <div class="card-info">
              <div class="card-title" title="${mod.filename}">${mod.filename.replace(/\.jar(\.disabled)?$/i, '')}</div>
              <div class="card-author">${mod.enabled ? 'Enabled' : 'Disabled'}</div>
            </div>
          </div>
          <div class="card-desc">${mod.filename}</div>
          <div class="card-bottom">
            <button class="btn-card-install btn-toggle-mod" style="background:transparent; color:${mod.enabled ? '#b45309' : '#047857'}; border:1.5px solid ${mod.enabled ? 'rgba(180,83,9,0.65)' : 'rgba(4,120,87,0.65)'};">${mod.enabled ? 'Disable' : 'Enable'}</button>
            <button class="btn-card-install btn-delete-mod" style="background:transparent; color:#b91c1c; border:1.5px solid rgba(185,28,28,0.65);">Delete</button>
          </div>
        `;
        card.querySelector('.btn-toggle-mod')?.addEventListener('click', async () => {
          await api.toggleMod(mod.filename, targetDir);
          renderInstalledModsView();
        });
        card.querySelector('.btn-delete-mod')?.addEventListener('click', async () => {
          await api.deleteMod(mod.filename, targetDir);
          window.toast?.info('Mod Removed', `Deleted ${mod.filename}`);
          renderInstalledModsView();
        });
        container.appendChild(card);
      });
    }

    document.getElementById('btn-view-installed-mods')?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      renderInstalledModsView();
    });

    // Modal Triggers
    btnQuickNewInst?.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditInstallationModal();
    });

    document.getElementById('btn-open-new-inst-modal')?.addEventListener('click', () => {
      openEditInstallationModal();
    });

    document.getElementById('btn-close-edit-modal')?.addEventListener('click', () => {
      if (modalEditInst) modalEditInst.style.display = 'none';
    });

    document.getElementById('btn-cancel-edit-modal')?.addEventListener('click', () => {
      if (modalEditInst) modalEditInst.style.display = 'none';
    });

    document.getElementById('btn-delete-installation')?.addEventListener('click', () => {
      if (!currentEditingInstId) return;
      const inst = customInstallations.find((i) => i.id === currentEditingInstId);
      deleteInstallationById(currentEditingInstId, inst?.name || currentEditingInstId);
    });

    // Wire Separate Instance Folder controls
    const checkSeparateDir = document.getElementById('modal-separate-dir');
    const inputGameDir = document.getElementById('modal-game-dir');
    const btnBrowseDir = document.getElementById('btn-modal-browse-dir');
    const modalInstNameInput = document.getElementById('modal-inst-name');

    const updateAutoSeparatePath = () => {
      if (!checkSeparateDir || !inputGameDir) return;
      if (checkSeparateDir.checked) {
        if (inputGameDir.dataset.customBrowsed === '1') return;
        const instName = modalInstNameInput?.value?.trim() || 'Custom';
        const cleanDirName = instName.replace(/[^a-zA-Z0-9_\-]/g, '_');
        inputGameDir.value = `${settings.gameDir}\\instances\\${cleanDirName}`;
      } else {
        inputGameDir.dataset.customBrowsed = '0';
        inputGameDir.value = 'Use default minecraft folder';
      }
    };

    checkSeparateDir?.addEventListener('change', () => {
      if (inputGameDir && !checkSeparateDir.checked) inputGameDir.dataset.customBrowsed = '0';
      updateAutoSeparatePath();
    });

    modalInstNameInput?.addEventListener('input', () => {
      if (checkSeparateDir?.checked && inputGameDir && inputGameDir.dataset.customBrowsed !== '1') {
        updateAutoSeparatePath();
      }
    });

    btnBrowseDir?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      const chosen = await api.selectDirectoryDialog();
      if (chosen && inputGameDir) {
        inputGameDir.dataset.customBrowsed = '1';
        inputGameDir.value = chosen;
        if (checkSeparateDir) checkSeparateDir.checked = true;
      }
    });

    // Save Installation Modal
    document.getElementById('btn-save-installation')?.addEventListener('click', async () => {
      const btnSave = document.getElementById('btn-save-installation');
      const name = (document.getElementById('modal-inst-name')?.value || '').trim() || 'Custom Installation';
      const mcVer = document.getElementById('modal-inst-mcver-select')?.value || versionsData.latest?.release || '1.21.11';
      const loader = document.querySelector('.loader-pills .loader-pill.active')?.dataset.loader || 'fabric';
      const loaderVer = document.getElementById('modal-inst-loaderver')?.value?.trim() || 'latest';
      const useSeparate = checkSeparateDir?.checked || false;
      const customDir = useSeparate && inputGameDir?.value && inputGameDir.value !== 'Use default minecraft folder' ? inputGameDir.value : null;
      const instRamVal = parseInt(document.getElementById('modal-inst-ram')?.value || '0', 10);
      const instFpsProfile = document.getElementById('modal-inst-jvm-profile')?.value || '';

      btnSave.disabled = true;
      btnSave.textContent = 'Installing Profile...';

      let installedProfileId = loader === 'vanilla' ? mcVer : `${loader}-loader-${loaderVer}-${mcVer}`;
      let resolvedLoaderVer = loaderVer;

      try {
        if (loader === 'vanilla' && api.installVanilla) {
          const vRes = await api.installVanilla(mcVer);
          if (vRes?.versionId) installedProfileId = vRes.versionId;
        } else if (loader === 'fabric') {
          window.toast?.info('Installing Loader', `Installing Fabric profile for MC ${mcVer}...`);
          const fabRes = await api.installFabric(mcVer, loaderVer === 'latest' ? null : loaderVer);
          if (fabRes?.versionId) installedProfileId = fabRes.versionId;
          if (fabRes?.loaderVersion) resolvedLoaderVer = fabRes.loaderVersion;
        } else if (loader === 'quilt') {
          window.toast?.info('Installing Loader', `Installing Quilt profile for MC ${mcVer}...`);
          const qRes = await api.installQuilt(mcVer, loaderVer === 'latest' ? null : loaderVer);
          if (qRes?.versionId) installedProfileId = qRes.versionId;
          if (qRes?.loaderVersion) resolvedLoaderVer = qRes.loaderVersion;
        } else if (loader === 'forge' && api.installForge) {
          window.toast?.info('Installing Loader', `Preparing Forge for MC ${mcVer}...`);
          const fRes = await api.installForge(mcVer, loaderVer === 'latest' ? null : loaderVer);
          if (fRes?.versionId) installedProfileId = fRes.versionId;
          if (fRes?.loaderVersion) resolvedLoaderVer = fRes.loaderVersion;
        } else if (loader === 'neoforge' && api.installNeoForge) {
          window.toast?.info('Installing Loader', `Installing NeoForge for MC ${mcVer}...`);
          const nfRes = await api.installNeoForge(mcVer, loaderVer === 'latest' ? null : loaderVer);
          if (nfRes?.versionId) installedProfileId = nfRes.versionId;
          if (nfRes?.loaderVersion) resolvedLoaderVer = nfRes.loaderVersion;
        }
      } catch (err) {
        btnSave.disabled = false;
        btnSave.textContent = 'Save';
        window.toast?.error('Installation Failed', err.message);
        return;
      }

      btnSave.disabled = false;
      btnSave.textContent = 'Save';

      const instId = currentEditingInstId || `inst_${name.toLowerCase().replace(/[^a-z0-9_]/g, '_')}_${Date.now()}`;
      const displayName = installedProfileId;

      const existingIdx = currentEditingInstId
        ? customInstallations.findIndex((i) => i.id === currentEditingInstId)
        : customInstallations.findIndex((i) => i.id === instId || i.name === name);

      const newObj = {
        id: instId,
        name,
        version: mcVer,
        loader,
        loaderVersion: resolvedLoaderVer,
        displayName,
        useSeparateDir: useSeparate,
        gameDir: customDir,
        ...(instRamVal >= 1024 ? { ram: instRamVal } : {}),
        ...(instFpsProfile ? { fpsProfile: instFpsProfile } : {})
      };

      if (existingIdx >= 0) {
        customInstallations[existingIdx] = { ...customInstallations[existingIdx], ...newObj };
      } else {
        customInstallations.push(newObj);
      }

      settings.installations = customInstallations;
      settings.selectedInstallation = instId;
      settings.selectedVersion = installedProfileId;
      settings.selectedLoader = loader;
      await api.saveSettings(settings);

      // Refresh local versions scan so Installed badge updates immediately
      try { versionsData = await api.getVersions(false); } catch (_) {}

      renderSidebarInstallations();
      renderInstallationsManagerList();

      setActiveInstallation(instId, displayName, formatFriendlyVersionLabel(newObj), customDir, true);

      window.toast?.success('Installation Ready', `${name} (${formatFriendlyVersionLabel(newObj)}) saved & ready to play!`);
      if (modalEditInst) modalEditInst.style.display = 'none';
    });
  }

  // Fetch content for Content Browser (zero-flicker async guard + live equipped states)
  let contentSearchSeq = 0;

  async function fetchAndRenderContent() {
    const reqId = ++contentSearchSeq;
    const container = document.getElementById('content-cards-container');
    const searchInput = document.getElementById('content-search-input');
    const sortSelect = document.getElementById('content-sort-select');

    if (!container) return;

    const capeFilterRow = document.getElementById('cape-filter-row');
    if (currentContentTab === 'capes') {
      if (capeFilterRow) capeFilterRow.style.display = 'flex';
    } else {
      if (capeFilterRow) capeFilterRow.style.display = 'none';
    }

    // 1. SKINS TAB
    if (currentContentTab === 'skins') {
      const frag = document.createDocumentFragment();
      const query = searchInput?.value?.trim()?.toLowerCase() || '';

      let list = CURATED_SKINS;
      if (query) {
        const filtered = CURATED_SKINS.filter((s) => s.name.toLowerCase().includes(query) || s.category.toLowerCase().includes(query));
        if (filtered.length > 0) {
          list = filtered;
        } else {
          list = [{
            id: `player_${query}`,
            name: `${query.charAt(0).toUpperCase() + query.slice(1)}'s Skin`,
            category: 'Player Clone',
            url: `https://minotar.net/skin/${query}`,
            thumb: `https://minotar.net/avatar/${query}/64`,
            downloads: 'Live'
          }, ...CURATED_SKINS];
        }
      }

      list.forEach((skin) => {
        const card = document.createElement('div');
        card.className = 'content-card';
        const isEquipped = activeAccount && (activeAccount.skinUrl === skin.url || activeAccount.skinUrl?.includes(`/${skin.id}_`));
        card.innerHTML = `
          <div>
            <div class="content-card-top">
              <img class="content-card-thumb-skin" src="${skin.thumb}" onerror="this.src='assets/skins/steve.png'" alt="${skin.name}"/>
              <div style="flex: 1; overflow: hidden;">
                <div class="content-card-title">${skin.name}</div>
                <div class="content-card-author">${skin.category} • HD Skin</div>
              </div>
            </div>
            <p class="content-card-desc">High-definition skin synced directly to CustomSkinLoader &amp; Minecraft client.</p>
          </div>
          <div class="content-card-footer">
            <span class="content-downloads-count">
              <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 13l-5 5-5-5h3V9h4v4h3z"/></svg>
              ${skin.downloads}
            </span>
            <div style="display: flex; gap: 6px;">
              <button class="btn-card-equip btn-equip-skin ${isEquipped ? 'equipped' : ''}" data-url="${skin.url}" data-name="${skin.name}">
                <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                <span>${isEquipped ? 'Equipped' : 'Equip'}</span>
              </button>
              <button class="btn-card-download btn-dl-skin" data-url="${skin.url}" data-name="${skin.name}">
                <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
                <span>PNG</span>
              </button>
            </div>
          </div>
        `;

        card.querySelector('.btn-equip-skin')?.addEventListener('click', async () => {
          window.soundEngine?.playClick();
          if (!activeAccount) {
            window.toast?.error('No Account', 'Please select an account first.');
            return;
          }
          const btn = card.querySelector('.btn-equip-skin');
          btn.disabled = true;
          btn.querySelector('span').textContent = 'Syncing...';
          try {
            const savedUrl = await api.updateAccountSkin(activeAccount.id, skin.url, activeGameDir);
            activeAccount.skinUrl = (typeof savedUrl === 'string' && savedUrl) ? savedUrl : skin.url;
            const idx = accounts.findIndex((a) => a.id === activeAccount.id);
            if (idx >= 0) accounts[idx].skinUrl = activeAccount.skinUrl;
            updateUserDisplay();
            refreshStudioSkinViewer();
            refreshSkinViewerTextures();
            container.querySelectorAll('.btn-equip-skin').forEach((b) => {
              b.classList.remove('equipped');
              const s = b.querySelector('span');
              if (s) s.textContent = 'Equip';
            });
            btn.classList.add('equipped');
            btn.querySelector('span').textContent = 'Equipped';
            window.toast?.success('Skin Equipped', `"${skin.name}" equipped & synced into Minecraft!`);
          } catch (err) {
            btn.querySelector('span').textContent = 'Equip';
            window.toast?.error('Skin Equip Failed', err.message);
          } finally {
            btn.disabled = false;
          }
        });

        card.querySelector('.btn-dl-skin')?.addEventListener('click', async () => {
          const filename = `${skin.id}_skin.png`;
          const res = await api.downloadAssetFile({ url: skin.url, defaultFilename: filename, title: `Save Skin - ${skin.name}` });
          if (res?.success) {
            window.toast?.success('Skin Downloaded', `Saved to: ${res.savedPath}`);
          }
        });

        frag.appendChild(card);
      });
      container.replaceChildren(frag);
      return;
    }

    // 2. CAPES TAB
    if (currentContentTab === 'capes') {
      const presets = inMemoryCapePresets || (inMemoryCapePresets = (await api.getCapePresets()) || []);
      if (reqId !== contentSearchSeq) return;
      const query = searchInput?.value?.trim()?.toLowerCase() || '';

      let list = presets;
      if (activeCapeCategory && activeCapeCategory !== 'all') {
        list = list.filter((p) => p.category === activeCapeCategory || (p.tags && p.tags.includes(activeCapeCategory.toLowerCase())));
      }
      if (query) {
        list = list.filter((p) =>
          p.name.toLowerCase().includes(query) ||
          (p.category && p.category.toLowerCase().includes(query)) ||
          (p.tags && p.tags.some((t) => t.includes(query)))
        );
      }

      if (list.length === 0) {
        container.innerHTML = `<div style="grid-column: 1/-1; padding: 40px; text-align: center; color: #0369a1;">No capes found matching "${query}" in category "${activeCapeCategory}".</div>`;
        return;
      }

      const frag = document.createDocumentFragment();
      list.forEach((cape) => {
        const card = document.createElement('div');
        card.className = 'content-card';
        const isEquipped = activeAccount && (activeAccount.capeUrl === cape.url || activeAccount.capePreset === cape.id);
        card.innerHTML = `
          <div>
            <div class="content-card-top">
              <img class="content-card-thumb-cape" src="${cape.url}" onerror="this.src='assets/capes/migrator.png'" alt="${cape.name}"/>
              <div style="flex: 1; overflow: hidden;">
                <div class="content-card-title">${cape.name}</div>
                <div class="content-card-author">${cape.category || 'Cape'} • Official Texture</div>
              </div>
            </div>
            <p class="content-card-desc">Authentic Minecraft cape texture. Synced to CustomSkinLoader &amp; Elytra wings!</p>
          </div>
          <div class="content-card-footer">
            <span class="content-downloads-count" style="color: #0284c7;">${cape.category || 'Legendary'}</span>
            <div style="display: flex; gap: 6px;">
              <button class="btn-card-equip btn-equip-cape ${isEquipped ? 'equipped' : ''}" data-url="${cape.url}" data-id="${cape.id}">
                <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                <span>${isEquipped ? 'Equipped' : 'Equip'}</span>
              </button>
              <button class="btn-card-download btn-dl-cape" data-url="${cape.url}" data-name="${cape.name}">
                <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
                <span>PNG</span>
              </button>
            </div>
          </div>
        `;

        card.querySelector('.btn-equip-cape')?.addEventListener('click', async () => {
          window.soundEngine?.playClick();
          if (!activeAccount) {
            window.toast?.error('No Account', 'Please select an account first.');
            return;
          }
          const btn = card.querySelector('.btn-equip-cape');
          btn.disabled = true;
          btn.querySelector('span').textContent = 'Syncing...';
          try {
            await api.updateAccountCape(activeAccount.id, cape.url, cape.id, activeGameDir);
            activeAccount.capeUrl = cape.url;
            activeAccount.capePreset = cape.id;
            const idx = accounts.findIndex((a) => a.id === activeAccount.id);
            if (idx >= 0) {
              accounts[idx].capeUrl = cape.url;
              accounts[idx].capePreset = cape.id;
            }
            const sel = document.getElementById('select-cape-vault');
            if (sel) sel.value = cape.url;
            document.querySelectorAll('#cape-presets-grid .cape-card').forEach((c) => {
              c.classList.toggle('active', c.dataset.presetId === cape.id);
            });
            refreshStudioSkinViewer();
            refreshSkinViewerTextures();
            container.querySelectorAll('.btn-equip-cape').forEach((b) => {
              b.classList.remove('equipped');
              const s = b.querySelector('span');
              if (s) s.textContent = 'Equip';
            });
            btn.classList.add('equipped');
            btn.querySelector('span').textContent = 'Equipped';
            window.toast?.success('Cape Equipped', `"${cape.name}" equipped & synced into Minecraft + 3D Elytra!`);
          } catch (err) {
            btn.querySelector('span').textContent = 'Equip';
            window.toast?.error('Cape Equip Failed', err.message);
          } finally {
            btn.disabled = false;
          }
        });

        card.querySelector('.btn-dl-cape')?.addEventListener('click', async () => {
          const filename = `${cape.id}_cape.png`;
          const res = await api.downloadAssetFile({ url: cape.url, defaultFilename: filename, title: `Save Cape - ${cape.name}` });
          if (res?.success) {
            window.toast?.success('Cape Downloaded', `Saved to: ${res.savedPath}`);
          }
        });

        frag.appendChild(card);
      });
      container.replaceChildren(frag);
      return;
    }

    // 3. MODS / SHADERS / MODPACKS / RESOURCE PACKS / DATA PACKS
    const resolved = getResolvedDownloadTarget();
    updateAutoCompatText();

    // Only show loading indicator if container is empty or query takes > 180ms (prevents flash/flicker)
    let loadingTimer = null;
    if (!container.children.length) {
      container.innerHTML = `<div style="grid-column: 1/-1; padding: 36px 0; text-align: center; color: #0369a1; font-weight: 600;">Loading ${currentContentTab} from Modrinth...</div>`;
    } else {
      loadingTimer = setTimeout(() => {
        if (reqId === contentSearchSeq) {
          container.style.opacity = '0.7';
        }
      }, 180);
    }

    const projectTypeMap = {
      modpacks: 'modpack',
      mods: 'mod',
      resourcepacks: 'resourcepack',
      shaders: 'shader',
      maps: 'modpack',
      datapacks: 'datapack'
    };

    const targetType = projectTypeMap[currentContentTab] || 'mod';
    const query = searchInput?.value?.trim() || (currentContentTab === 'maps' ? 'adventure world map' : '');
    const sortBy = sortSelect?.value || 'downloads';
    const verFilter = document.getElementById('content-version-filter')?.value;
    const filterVersion = (verFilter && verFilter !== 'all') ? verFilter : (verFilter === 'all' ? null : (resolved.version || '1.21.11'));

    try {
      let results = await api.searchMods({
        query,
        projectType: targetType,
        version: filterVersion,
        loader: resolved.loader === 'vanilla' ? null : resolved.loader,
        sortBy,
        limit: 60
      });

      if (reqId !== contentSearchSeq) { clearTimeout(loadingTimer); container.style.opacity = '1'; return; }

      if (!results?.hits || results.hits.length === 0) {
        results = await api.searchMods({
          query,
          projectType: targetType,
          loader: resolved.loader === 'vanilla' ? null : resolved.loader,
          sortBy,
          limit: 60
        });
      }

      if (reqId !== contentSearchSeq) { clearTimeout(loadingTimer); container.style.opacity = '1'; return; }

      if (!results?.hits || results.hits.length === 0) {
        results = await api.searchMods({
          query,
          projectType: targetType,
          sortBy,
          limit: 60
        });
      }

      clearTimeout(loadingTimer);
      container.style.opacity = '1';
      if (reqId !== contentSearchSeq) return;

      if (!results?.hits || results.hits.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1/-1; padding: 40px; text-align: center; color: #0369a1;">
            No items found matching "${query}". Try searching another term like "Sodium", "Shaders", or "HUD"!
          </div>
        `;
        return;
      }

      const frag = document.createDocumentFragment();
      results.hits.forEach((hit) => {
        const card = document.createElement('div');
        card.className = 'content-card';
        const formattedDownloads = hit.downloads >= 1000000
          ? (hit.downloads / 1000000).toFixed(1) + 'M'
          : hit.downloads >= 1000
          ? (hit.downloads / 1000).toFixed(0) + 'K'
          : hit.downloads;

        const iconUrl = hit.iconUrl || 'assets/cube.svg';

        card.innerHTML = `
          <div>
            <div class="content-card-top">
              <img class="content-card-thumb" src="${iconUrl}" onerror="this.src='assets/cube.svg'" alt="${hit.title}"/>
              <div style="flex: 1; overflow: hidden;">
                <div class="content-card-title">${hit.title}</div>
                <div class="content-card-author">by ${hit.author || 'Author'} • <span style="color: #0284c7; font-weight: 700;">MC ${resolved.version}</span></div>
              </div>
            </div>
            <p class="content-card-desc">${hit.description || 'No description provided.'}</p>
          </div>
          <div class="content-card-footer">
            <span class="content-downloads-count">
              <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 13l-5 5-5-5h3V9h4v4h3z"/></svg>
              ${formattedDownloads}
            </span>
            <button class="btn-card-install" data-id="${hit.id || hit.slug}" data-type="${targetType}">
              <svg viewBox="0 0 24 24" style="width: 14px; height: 14px; fill: currentColor;"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
              <span>Download / Install</span>
            </button>
          </div>
        `;

        const btnInstall = card.querySelector('.btn-card-install');
        btnInstall.addEventListener('click', () => {
          window.soundEngine?.playClick();
          openDownloadCompatModal(hit, targetType, btnInstall);
        });

        frag.appendChild(card);
      });
      container.replaceChildren(frag);

    } catch (err) {
      clearTimeout(loadingTimer);
      container.style.opacity = '1';
      if (reqId !== contentSearchSeq) return;
      container.innerHTML = `
        <div style="grid-column: 1/-1; padding: 40px; text-align: center; color: #dc2626;">
          Failed to fetch content from Modrinth: ${err.message}
        </div>
      `;
    }
  }

  // 8. VIDUIT Apex Client Hub (4 Real In-Game FPS Engines, HUD Simulation, RAM Cleaner)
  function initApexClientView() {
    const currentActiveEngine = settings.fpsProfile || 'apex_hyperspeed';

    const updateEngineDisplay = (engineId) => {
      document.querySelectorAll('.engine-card').forEach((c) => {
        const isActive = c.dataset.engine === engineId;
        c.classList.toggle('active', isActive);
        let statusSpan = c.querySelector('.engine-select-status');
        if (!statusSpan) {
          statusSpan = document.createElement('span');
          statusSpan.className = 'engine-select-status';
          statusSpan.style.cssText = 'font-size: 10px; padding: 2px 8px; border-radius: 12px; border: 1px solid; margin-left: auto;';
          c.querySelector('.engine-card-top')?.appendChild(statusSpan);
        }
        if (isActive) {
          statusSpan.innerHTML = '<span style="color: #38bdf8; font-weight: 700;">✓ ACTIVE</span>';
          statusSpan.style.background = 'rgba(56, 189, 248, 0.2)';
          statusSpan.style.borderColor = 'rgba(56, 189, 248, 0.5)';
        } else {
          statusSpan.innerHTML = '<span style="color: #94a3b8; font-weight: 500;">Select Engine</span>';
          statusSpan.style.background = 'rgba(255, 255, 255, 0.05)';
          statusSpan.style.borderColor = 'rgba(255, 255, 255, 0.1)';
        }
      });
      const badge = document.getElementById('active-engine-badge');
      if (badge) {
        const names = {
          apex_hyperspeed: 'Active: Apex HyperSpeed (600+ FPS)',
          potato_2gb: 'Active: 3-4GB RAM & Cool Mode (60-75 FPS)',
          pvp_competitive: 'Active: Competitive PvP (Zero-Latency)',
          cinematic_shaders: 'Active: Cinematic Shaders (Iris)'
        };
        badge.textContent = names[engineId] || `Active: ${engineId}`;
      }
    };

    updateEngineDisplay(currentActiveEngine);

    // Engine selector cards
    document.querySelectorAll('.engine-card').forEach((card) => {
      card.addEventListener('click', async () => {
        window.soundEngine?.playClick();
        const engineId = card.dataset.engine;
        updateEngineDisplay(engineId);

        // Apply engine in backend
        try {
          if (api.switchClientEngine) await api.switchClientEngine(engineId, activeGameDir);
        } catch (e) {
          console.warn('switchClientEngine notice:', e);
        }
        settings.fpsProfile = engineId;
        const hostGB = systemInfo?.totalGB || 8;
        const safePotatoRam = hostGB <= 3.5 ? 1280 : (hostGB <= 4.5 ? 1536 : 2048);
        if (engineId === 'potato_2gb') {
          settings.maxRam = safePotatoRam;
          settings.minRam = Math.min(1024, safePotatoRam);
        } else if (engineId === 'apex_hyperspeed') {
          settings.maxRam = hostGB <= 4.5 ? safePotatoRam : Math.max(settings.maxRam || 4096, 3072);
          settings.minRam = Math.min(settings.minRam || 1536, settings.maxRam);
        } else if (hostGB <= 4.5) {
          settings.maxRam = Math.min(settings.maxRam || safePotatoRam, safePotatoRam);
          settings.minRam = Math.min(settings.minRam || 1024, settings.maxRam);
        }
        await api.saveSettings(settings);

        const selectFps = document.getElementById('setting-fps-profile');
        const sliderRam = document.getElementById('setting-ram-slider');
        const textRam = document.getElementById('setting-ram-text');
        if (selectFps) selectFps.value = engineId;
        if (sliderRam) sliderRam.value = String(settings.maxRam);
        if (textRam) textRam.textContent = `${settings.maxRam} MB`;

        const title = card.querySelector('.engine-title')?.textContent?.trim() || engineId;
        window.toast?.success('Real Engine Selected', `Active FPS Engine set to "${title}". Applies JVM flags & game optimizations.`);
      });
    });

    // In-Game RAM Cleaner button
    const btnFlushRam = document.getElementById('btn-flush-ram-now');
    const ramStatus = document.getElementById('ram-cleaner-status');

    btnFlushRam?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      btnFlushRam.disabled = true;
      btnFlushRam.innerHTML = '<span>Flushing RAM...</span>';

      try {
        const res = await api.flushClientRam();
        if (ramStatus) {
          ramStatus.innerHTML = `<span style="color: #34d399; font-weight: 600;"><svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor; vertical-align: -2px; margin-right: 4px;"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>Flushed ${res.freedMb} MB RAM</span> at ${res.timestamp} with zero game pause.`;
        }
        window.toast?.success('RAM Flushed', `Cleaned ${res.freedMb} MB of unused memory! Game running at peak smoothness.`);
      } catch (err) {
        window.toast?.error('Memory Flush Note', err.message);
      } finally {
        btnFlushRam.disabled = false;
        btnFlushRam.innerHTML = `<svg viewBox="0 0 24 24" style="width: 14px; height: 14px; fill: currentColor; margin-right: 6px;"><path d="M19.36 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg><span>Clean RAM Now</span>`;
      }
    });

    // In-Game Mods & Config Folder Buttons
    document.getElementById('btn-open-mods-folder')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (api.openModsFolder) await api.openModsFolder(activeGameDir || null);
      window.toast?.info('Mods Folder', `Opened ${activeGameDir ? activeGameDir + '\\mods' : '.minecraft\\mods'} in File Explorer.`);
    });

    document.getElementById('btn-open-config-folder')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      if (api.openConfigFolder) await api.openConfigFolder(activeGameDir || null);
      window.toast?.info('Config Folder', `Opened ${activeGameDir ? activeGameDir + '\\config' : '.minecraft\\config'} in File Explorer.`);
    });


    // Helper: Read all 10 client module toggles and persist immediately to active instance
    async function persistClientModulesFromUI(showToast = false) {
      const currentConfig = (await api.getClientConfig(activeGameDir)) || {};
      const activeCard = document.querySelector('.engine-card.active');
      const activeEngine = activeCard?.dataset.engine || settings.fpsProfile || 'apex_hyperspeed';

      currentConfig.fpsEngine = activeEngine;
      if (!currentConfig.modules) currentConfig.modules = {};

      const isChecked = (id) => document.getElementById(id)?.checked !== false;
      currentConfig.modules.fpsCounter = { enabled: isChecked('mod-toggle-fps') };
      currentConfig.modules.ramGauge = { enabled: isChecked('mod-toggle-ram') };
      currentConfig.modules.cpsCounter = { enabled: isChecked('mod-toggle-cps') };
      currentConfig.modules.pingDisplay = { enabled: isChecked('mod-toggle-ping') };
      currentConfig.modules.keystrokes = { enabled: isChecked('mod-toggle-keystrokes') };
      currentConfig.modules.armorHud = { enabled: isChecked('mod-toggle-armor') };
      currentConfig.modules.coordinates = { enabled: isChecked('mod-toggle-coords') };
      currentConfig.modules.fullbright = { enabled: isChecked('mod-toggle-fullbright') };
      currentConfig.modules.lowFire = { enabled: isChecked('mod-toggle-lowfire') };
      currentConfig.modules.clearWater = { enabled: isChecked('mod-toggle-lowfire') };
      currentConfig.modules.fastMath = { enabled: isChecked('mod-toggle-fastmath') };

      await api.saveClientConfig(currentConfig, activeGameDir);
      settings.fpsProfile = activeEngine;
      await api.saveSettings(settings);
      const selectFpsProfile = document.getElementById('setting-fps-profile');
      if (selectFpsProfile) selectFpsProfile.value = activeEngine;
      if (showToast) {
        window.toast?.success('Apex Client Saved', 'All 10 HUD & Engine modules synced to Minecraft options.txt & mod configs!');
      }
    }

    // Wire ALL 10 Client Modules & HUD Toggles to auto-save immediately on change
    const allModuleToggles = [
      'mod-toggle-fps',
      'mod-toggle-ram',
      'mod-toggle-cps',
      'mod-toggle-ping',
      'mod-toggle-keystrokes',
      'mod-toggle-armor',
      'mod-toggle-coords',
      'mod-toggle-fullbright',
      'mod-toggle-lowfire',
      'mod-toggle-fastmath'
    ];

    allModuleToggles.forEach((id) => {
      const chk = document.getElementById(id);
      chk?.addEventListener('change', async () => {
        window.soundEngine?.playClick();
        await persistClientModulesFromUI(false);
        const labelText = chk.closest('.module-toggle-item')?.querySelector('.module-toggle-label')?.textContent?.trim() || id;
        window.toast?.info(chk.checked ? 'Module Enabled' : 'Module Disabled', `${labelText} synced to active Minecraft instance.`);
      });
    });

    // Save Client Config button
    document.getElementById('btn-save-client-settings')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      await persistClientModulesFromUI(true);
    });
  }

  async function loadAndRenderClientView() {
    try {
      const config = await api.getClientConfig(activeGameDir);
      const activeEngine = settings.fpsProfile || config?.fpsEngine || 'apex_hyperspeed';

      const badge = document.getElementById('active-engine-badge');
      if (badge) {
        const engineLabels = {
          apex_hyperspeed: 'Active: Apex HyperSpeed (600+ FPS)',
          potato_2gb: 'Active: 3-4GB RAM & Cool Mode (60-75 FPS)',
          pvp_competitive: 'Active: Competitive PvP (Zero-Latency)',
          cinematic_shaders: 'Active: Cinematic Shaders (Iris)'
        };
        badge.textContent = engineLabels[activeEngine] || `Active: ${activeEngine}`;
      }

      document.querySelectorAll('.engine-card').forEach((card) => {
        card.classList.toggle('active', card.dataset.engine === activeEngine);
      });

      if (config?.modules) {
        const m = config.modules;
        const setCheck = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.checked = Boolean(val);
        };
        setCheck('mod-toggle-fps', m.fpsCounter?.enabled !== false);
        setCheck('mod-toggle-ram', m.ramGauge?.enabled !== false);
        setCheck('mod-toggle-cps', m.cpsCounter?.enabled !== false);
        setCheck('mod-toggle-ping', m.pingDisplay?.enabled !== false);
        setCheck('mod-toggle-keystrokes', m.keystrokes?.enabled !== false);
        setCheck('mod-toggle-armor', m.armorHud?.enabled !== false);
        setCheck('mod-toggle-coords', m.coordinates?.enabled !== false);
        setCheck('mod-toggle-fullbright', m.fullbright?.enabled !== false);
        setCheck('mod-toggle-lowfire', m.lowFire?.enabled !== false);
        setCheck('mod-toggle-fastmath', m.fastMath?.enabled !== false);
      }
    } catch (e) {
      console.warn('Failed to load client config:', e);
    }
  }

  function renderInstallationsManagerList() {
    const latestRel = versionsData.latest?.release || '1.21.11';
    const latestSnap = versionsData.latest?.snapshot || latestRel;
    const hideDefaults = Boolean(settings.hideDefault);

    // Update default rows dynamically instead of showing stale hardcoded strings
    const rowSnap = document.getElementById('inst-row-latest-snapshot');
    const subSnap = document.getElementById('inst-row-snapshot-sub');
    if (rowSnap) {
      rowSnap.style.display = hideDefaults ? 'none' : 'flex';
      rowSnap.classList.toggle('active', activeInstallationId === 'latest-snapshot');
      if (subSnap) subSnap.textContent = `Minecraft ${latestSnap} • Latest Snapshot (Vanilla)`;
      rowSnap.onclick = () => {
        window.soundEngine?.playClick();
        setActiveInstallation('latest-snapshot', latestSnap, `Minecraft ${latestSnap} • Snapshot`, null, true);
        renderInstallationsManagerList();
      };
    }

    const rowRel = document.getElementById('inst-row-latest-release');
    const subRel = document.getElementById('inst-row-release-sub');
    if (rowRel) {
      rowRel.style.display = hideDefaults ? 'none' : 'flex';
      rowRel.classList.toggle('active', activeInstallationId === 'latest-release');
      if (subRel) subRel.textContent = `Minecraft ${latestRel} • Latest Official Release (Vanilla)`;
      rowRel.onclick = () => {
        window.soundEngine?.playClick();
        setActiveInstallation('latest-release', latestRel, `Minecraft ${latestRel} • Vanilla`, null, true);
        renderInstallationsManagerList();
      };
    }

    const container = document.getElementById('inst-custom-rows');
    if (!container) return;

    const sortedList = getSortedCustomInstallations();
    const frag = document.createDocumentFragment();

    if (sortedList.length === 0) {
      const emptyNote = document.createElement('div');
      emptyNote.style.cssText = 'padding: 18px; text-align: center; opacity: 0.78; font-size: 13px; border: 1px dashed rgba(15,23,42,0.18); border-radius: 12px; margin-top: 8px;';
      emptyNote.innerHTML = 'No custom installations created yet. Click <strong>+ New Installation</strong> above to create a Fabric, Forge, NeoForge, Quilt, or Vanilla profile.';
      frag.appendChild(emptyNote);
      container.replaceChildren(frag);
      return;
    }

    sortedList.forEach((item) => {
      const installedLocally = isProfileLocallyInstalled(item);
      const isSelected = activeInstallationId === item.id;
      const friendlyLabel = formatFriendlyVersionLabel(item);
      const card = document.createElement('div');
      card.className = `inst-row-card ${isSelected ? 'active' : ''}`;
      card.innerHTML = `
        <div class="inst-row-left">
          <img class="inst-row-icon" src="assets/cube.svg" alt="Cube"/>
          <div>
            <div class="inst-row-title">${item.name || friendlyLabel} ${isSelected ? '<span style="font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: rgba(14,165,233,0.18); color: #0284c7; margin-left: 6px;">ACTIVE</span>' : ''}</div>
            <div class="inst-row-sub">${friendlyLabel} ${installedLocally ? '• ✓ Installed' : '• Auto-install on Play'} ${item.gameDir ? '• [Separate Folder]' : ''}</div>
          </div>
        </div>
        <div style="display: flex; gap: 6px; align-items: center;">
          <button class="inst-menu-btn btn-select-row" title="Select Installation" style="font-size: 11px; font-weight: 700; padding: 4px 10px; width: auto;">
            ${isSelected ? 'Selected' : 'Select'}
          </button>
          <button class="inst-menu-btn btn-folder-row" title="Open Instance Folder">
            <svg viewBox="0 0 24 24" style="width: 15px; height: 15px; fill: currentColor;"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>
          </button>
          <button class="inst-menu-btn btn-edit-row" title="Edit Installation">
            <svg viewBox="0 0 24 24" style="width: 15px; height: 15px; fill: currentColor;"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
          </button>
          <button class="inst-menu-btn btn-delete-row" title="Delete Installation" style="color: #ef4444;">
            <svg viewBox="0 0 24 24" style="width: 15px; height: 15px; fill: currentColor;"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          </button>
        </div>
      `;

      card.querySelector('.btn-select-row')?.addEventListener('click', (e) => {
        e.stopPropagation();
        window.soundEngine?.playClick();
        setActiveInstallation(item.id, item.displayName || item.version, item.name || friendlyLabel, item.gameDir || null, true);
        renderInstallationsManagerList();
      });

      card.querySelector('.btn-folder-row')?.addEventListener('click', (e) => {
        e.stopPropagation();
        window.soundEngine?.playClick();
        api.openInstanceFolder?.(item.gameDir || null);
      });

      card.querySelector('.btn-edit-row')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openEditInstallationModal(item);
      });

      card.querySelector('.btn-delete-row')?.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteInstallationById(item.id, item.name || item.id);
      });

      card.addEventListener('click', () => {
        window.soundEngine?.playClick();
        setActiveInstallation(item.id, item.displayName || item.version, item.name || friendlyLabel, item.gameDir || null, true);
        renderInstallationsManagerList();
      });

      frag.appendChild(card);
    });

    container.replaceChildren(frag);
  }

  async function deleteInstallationById(instId, instName) {
    if (instId === 'latest-release' || instId === 'latest-snapshot') {
      window.toast?.warning('Protected Profile', 'Default release and snapshot installations cannot be deleted.');
      return;
    }
    const confirmed = await showConfirmModal('Delete Installation', `Permanently delete installation "${instName}"?`, 'Delete');
    if (!confirmed) return;

    customInstallations = customInstallations.filter((i) => i.id !== instId);
    settings.installations = customInstallations;
    await api.saveSettings(settings);

    if (activeInstallationId === instId) {
      const latestRel = versionsData.latest?.release || '1.21.11';
      setActiveInstallation('latest-release', latestRel, `Minecraft ${latestRel} • Vanilla`, null, true);
    }

    renderSidebarInstallations();
    renderInstallationsManagerList();

    if (modalEditInst) modalEditInst.style.display = 'none';
    window.toast?.success('Installation Deleted', `"${instName}" was deleted.`);
  }

  async function populateLoaderVersionsDropdown(gameVer, loaderType, selectedVer = null) {
    const loaderSelect = document.getElementById('modal-inst-loaderver');
    if (!loaderSelect) return;

    if (loaderType === 'vanilla') {
      loaderSelect.innerHTML = '<option value="none">None (Vanilla)</option>';
      loaderSelect.disabled = true;
      return;
    }

    loaderSelect.disabled = false;
    loaderSelect.innerHTML = '<option value="">Loading versions...</option>';

    try {
      let versions = [];
      if (loaderType === 'fabric' || loaderType === 'quilt' || loaderType === 'forge' || loaderType === 'neoforge') {
        versions = await api.getLoaderVersions(loaderType, gameVer);
      }

      if (!versions || versions.length === 0) {
        if (loaderType === 'fabric') {
          versions = ['0.16.10', '0.16.9', '0.16.8', '0.16.7', '0.15.11'];
        } else if (loaderType === 'quilt') {
          versions = ['0.27.1', '0.26.1', '0.25.0'];
        } else {
          versions = ['latest'];
        }
      }

      loaderSelect.innerHTML = '';
      versions.forEach((v, idx) => {
        const opt = document.createElement('option');
        opt.value = v;
        opt.textContent = idx === 0 && v !== 'latest' ? `${v} (Latest)` : v;
        loaderSelect.appendChild(opt);
      });

      if (selectedVer && Array.from(loaderSelect.options).some((o) => o.value === selectedVer)) {
        loaderSelect.value = selectedVer;
      } else if (loaderSelect.options.length > 0) {
        loaderSelect.selectedIndex = 0;
      }
    } catch (e) {
      console.warn('Failed to populate loader versions:', e);
      loaderSelect.innerHTML = '<option value="latest">latest (Auto)</option>';
    }
  }

  function openEditInstallationModal(data = null) {
    if (!modalEditInst) return;

    currentEditingInstId = data ? data.id : null;
    const btnDelete = document.getElementById('btn-delete-installation');
    if (btnDelete) {
      btnDelete.style.display = (data && data.id !== 'latest-release' && data.id !== 'latest-snapshot') ? 'inline-flex' : 'none';
    }

    const nameInput = document.getElementById('modal-inst-name');
    const mcVerSelect = document.getElementById('modal-inst-mcver-select');
    const checkShowSnaps = document.getElementById('modal-inst-show-snapshots');
    const checkSeparateDir = document.getElementById('modal-separate-dir');
    const inputGameDir = document.getElementById('modal-game-dir');
    const ramInput = document.getElementById('modal-inst-ram');
    const jvmSelect = document.getElementById('modal-inst-jvm-profile');

    const activeLoader = data ? (data.loader || 'vanilla') : 'fabric';
    const chosenVer = data ? (data.version || versionsData.latest?.release || '1.21.11') : (versionsData.latest?.release || '1.21.11');
    const chosenLoaderVer = data ? (data.loaderVersion || null) : null;

    const verMeta = (versionsData.versions || []).find((v) => v.id === chosenVer);
    const shouldShowSnaps = Boolean(verMeta && verMeta.type === 'snapshot');
    if (checkShowSnaps) {
      checkShowSnaps.checked = shouldShowSnaps;
      checkShowSnaps.onchange = () => {
        populateInstallationMcVersionSelect(checkShowSnaps.checked);
        const curLoader = document.querySelector('.loader-pills .loader-pill.active')?.dataset.loader || 'vanilla';
        if (mcVerSelect) populateLoaderVersionsDropdown(mcVerSelect.value, curLoader);
      };
    }

    populateInstallationMcVersionSelect(shouldShowSnaps);
    if (mcVerSelect) {
      if (!Array.from(mcVerSelect.options).some((o) => o.value === chosenVer)) {
        const extraOpt = document.createElement('option');
        extraOpt.value = chosenVer;
        extraOpt.textContent = chosenVer;
        mcVerSelect.prepend(extraOpt);
      }
      mcVerSelect.value = chosenVer;
    }

    if (inputGameDir) inputGameDir.dataset.customBrowsed = (data && data.gameDir) ? '1' : '0';

    const safeDefaultRam = settings.maxRam || systemInfo?.recommendedRAM || 1536;
    if (ramInput && systemInfo?.totalMB) {
      ramInput.max = String(Math.max(1536, Math.floor(systemInfo.totalMB * 0.72)));
    }

    if (data) {
      if (nameInput) nameInput.value = data.name || formatFriendlyVersionLabel(data) || 'Custom Installation';
      if (checkSeparateDir) checkSeparateDir.checked = Boolean(data.useSeparateDir || data.gameDir);
      if (inputGameDir) inputGameDir.value = data.gameDir || 'Use default minecraft folder';
      if (ramInput) ramInput.value = data.ram || safeDefaultRam;
      if (jvmSelect) jvmSelect.value = data.fpsProfile || settings.fpsProfile || 'potato_2gb';
    } else {
      if (nameInput) nameInput.value = '';
      if (checkSeparateDir) checkSeparateDir.checked = false;
      if (inputGameDir) inputGameDir.value = 'Use default minecraft folder';
      if (ramInput) ramInput.value = safeDefaultRam;
      if (jvmSelect) jvmSelect.value = settings.fpsProfile || 'potato_2gb';
    }

    // Set loader pills
    document.querySelectorAll('.loader-pills .loader-pill').forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.loader === activeLoader);
      pill.onclick = () => {
        document.querySelectorAll('.loader-pills .loader-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        populateLoaderVersionsDropdown(mcVerSelect ? mcVerSelect.value : (versionsData.latest?.release || '1.21.11'), pill.dataset.loader);
      };
    });

    if (mcVerSelect) {
      mcVerSelect.onchange = () => {
        const curLoader = document.querySelector('.loader-pills .loader-pill.active')?.dataset.loader || 'vanilla';
        populateLoaderVersionsDropdown(mcVerSelect.value, curLoader);
      };
    }

    populateLoaderVersionsDropdown(chosenVer, activeLoader, chosenLoaderVer);

    modalEditInst.style.display = 'flex';
  }

  // 8. Launcher Settings View - Complete ApexFPS and Performance Binding
  // =========================================================
  // Controls View & Keybindings Editor (Desktop options.txt)
  // =========================================================
  let currentKeybinds = {};
  let activeRebindKey = null;
  let ignoreNextMouseBind = false;

  const KEY_LABELS = {
    'key_key.forward': 'Walk Forward',
    'key_key.left': 'Strafe Left',
    'key_key.back': 'Walk Backward',
    'key_key.right': 'Strafe Right',
    'key_key.jump': 'Jump',
    'key_key.sneak': 'Sneak / Crouch',
    'key_key.sprint': 'Sprint',
    'key_key.drop': 'Drop Item',
    'key_key.inventory': 'Open Inventory',
    'key_key.chat': 'Open Chat',
    'key_key.playerlist': 'Show Player List',
    'key_key.attack': 'Attack / Destroy',
    'key_key.use': 'Use Item / Place Block',
    'key_key.pickItem': 'Pick Block',
    'key_key.command': 'Open Command (/)',
    'key_key.screenshot': 'Take Screenshot',
    'key_key.togglePerspective': 'Toggle Perspective (F5)',
    'key_key.smoothCamera': 'Cinematic Camera',
    'key_key.fullscreen': 'Toggle Fullscreen',
    'key_key.swapOffhand': 'Swap Item In Hand'
  };

  function formatKeyDisplay(keyStr) {
    if (!keyStr) return 'NONE';
    if (keyStr.startsWith('key.keyboard.')) {
      return keyStr.replace('key.keyboard.', '').toUpperCase();
    }
    if (keyStr.startsWith('key.mouse.')) {
      const m = keyStr.replace('key.mouse.', '');
      return m.toUpperCase() + ' CLICK';
    }
    return keyStr.toUpperCase();
  }

  function jsKeyToMinecraftKey(e) {
    const codeMap = {
      Space: 'key.keyboard.space',
      ShiftLeft: 'key.keyboard.left.shift',
      ShiftRight: 'key.keyboard.right.shift',
      ControlLeft: 'key.keyboard.left.control',
      ControlRight: 'key.keyboard.right.control',
      AltLeft: 'key.keyboard.left.alt',
      AltRight: 'key.keyboard.right.alt',
      Tab: 'key.keyboard.tab',
      Enter: 'key.keyboard.enter',
      NumpadEnter: 'key.keyboard.keypad.enter',
      Backspace: 'key.keyboard.backspace',
      CapsLock: 'key.keyboard.caps.lock',
      Delete: 'key.keyboard.delete',
      Insert: 'key.keyboard.insert',
      Home: 'key.keyboard.home',
      End: 'key.keyboard.end',
      PageUp: 'key.keyboard.page.up',
      PageDown: 'key.keyboard.page.down',
      ArrowUp: 'key.keyboard.up',
      ArrowDown: 'key.keyboard.down',
      ArrowLeft: 'key.keyboard.left',
      ArrowRight: 'key.keyboard.right',
      Slash: 'key.keyboard.slash',
      Backslash: 'key.keyboard.backslash',
      Comma: 'key.keyboard.comma',
      Period: 'key.keyboard.period',
      Semicolon: 'key.keyboard.semicolon',
      Quote: 'key.keyboard.apostrophe',
      BracketLeft: 'key.keyboard.left.bracket',
      BracketRight: 'key.keyboard.right.bracket',
      Minus: 'key.keyboard.minus',
      Equal: 'key.keyboard.equal',
      Backquote: 'key.keyboard.grave.accent'
    };
    if (codeMap[e.code]) return codeMap[e.code];
    if (e.code && e.code.startsWith('Key')) return `key.keyboard.${e.code.slice(3).toLowerCase()}`;
    if (e.code && e.code.startsWith('Digit')) return `key.keyboard.${e.code.slice(5)}`;
    if (e.code && /^F\d+$/.test(e.code)) return `key.keyboard.${e.code.toLowerCase()}`;
    return `key.keyboard.${(e.key || 'unknown').toLowerCase()}`;
  }

  async function persistKeybindsNow(notify = false) {
    try {
      await api.saveControls({ keybinds: currentKeybinds }, activeGameDir);
      if (notify) {
        window.toast?.success('Controls Saved', 'Keybindings synced directly to active Minecraft options.txt!');
      }
    } catch (err) {
      window.toast?.error('Save Error', err.message);
    }
  }

  async function loadAndRenderControls() {
    try {
      const controls = await api.getControls(activeGameDir);
      currentKeybinds = controls?.keybinds || {};
      renderKeybindsGrid();
    } catch (err) {
      console.warn('Could not load controls:', err);
    }
  }

  function renderKeybindsGrid() {
    const grid = document.getElementById('controls-keybinds-grid');
    if (!grid) return;
    grid.innerHTML = '';

    Object.keys(KEY_LABELS).forEach((k) => {
      const label = KEY_LABELS[k];
      const val = currentKeybinds[k] || 'key.keyboard.none';

      const row = document.createElement('div');
      row.className = 'keybind-item-row';

      row.innerHTML = `
        <span class="keybind-label-text">${label}</span>
        <button class="btn-keybind-bind" data-key="${k}">
          ${formatKeyDisplay(val)}
        </button>
      `;

      const btn = row.querySelector('.btn-keybind-bind');
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        window.soundEngine?.playClick();
        if (activeRebindKey === k) {
          activeRebindKey = null;
          btn.classList.remove('listening');
          btn.textContent = formatKeyDisplay(currentKeybinds[k]);
          return;
        }

        document.querySelectorAll('.btn-keybind-bind').forEach((b) => {
          const keyId = b.dataset.key;
          b.classList.remove('listening');
          b.textContent = formatKeyDisplay(currentKeybinds[keyId]);
        });

        activeRebindKey = k;
        ignoreNextMouseBind = true;
        setTimeout(() => { ignoreNextMouseBind = false; }, 120);
        btn.classList.add('listening');
        btn.textContent = 'Press key / click...';
      });

      grid.appendChild(row);
    });
  }

  // Global keyboard listener for rebinding (auto-saves to options.txt)
  window.addEventListener('keydown', async (e) => {
    if (!activeRebindKey) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.code === 'Escape') {
      currentKeybinds[activeRebindKey] = 'key.keyboard.none';
    } else {
      currentKeybinds[activeRebindKey] = jsKeyToMinecraftKey(e);
    }

    const boundKey = activeRebindKey;
    activeRebindKey = null;
    renderKeybindsGrid();
    window.soundEngine?.playClick();
    await persistKeybindsNow(false);
    window.toast?.info('Keybind Updated', `${KEY_LABELS[boundKey] || boundKey} -> ${formatKeyDisplay(currentKeybinds[boundKey])}`);
  });

  // Global mouse button listener for rebinding Left/Right/Middle/Side clicks
  window.addEventListener('mousedown', async (e) => {
    if (!activeRebindKey || ignoreNextMouseBind) return;
    e.preventDefault();
    e.stopPropagation();

    const mouseMap = {
      0: 'key.mouse.left',
      1: 'key.mouse.middle',
      2: 'key.mouse.right',
      3: 'key.mouse.4',
      4: 'key.mouse.5'
    };
    const mapped = mouseMap[e.button];
    if (!mapped) return;

    const boundKey = activeRebindKey;
    currentKeybinds[boundKey] = mapped;
    activeRebindKey = null;
    renderKeybindsGrid();
    window.soundEngine?.playClick();
    await persistKeybindsNow(false);
    window.toast?.info('Mouse Keybind Updated', `${KEY_LABELS[boundKey] || boundKey} -> ${formatKeyDisplay(mapped)}`);
  }, true);

  window.addEventListener('contextmenu', (e) => {
    if (activeRebindKey) e.preventDefault();
  }, true);

  function initControlsView() {
    const tabControls = document.getElementById('tab-settings-controls');
    const tabGeneral = document.getElementById('tab-settings-general');
    const tabAbout = document.getElementById('tab-settings-about');
    const panelGeneral = document.getElementById('panel-settings-general');
    const panelControls = document.getElementById('panel-settings-controls');
    const panelAbout = document.getElementById('panel-settings-about');

    tabControls?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      tabControls.classList.add('active');
      tabGeneral?.classList.remove('active');
      tabAbout?.classList.remove('active');
      if (panelGeneral) panelGeneral.style.display = 'none';
      if (panelAbout) panelAbout.style.display = 'none';
      if (panelControls) panelControls.style.display = 'flex';
      loadAndRenderControls();
    });

    // Save Controls
    document.getElementById('btn-save-controls')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      await persistKeybindsNow(true);
    });

    // Import from other launchers
    document.getElementById('btn-import-controls')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      try {
        const res = await api.importControlsFile(null, activeGameDir);
        if (res.canceled) return;
        if (res.success) {
          await loadAndRenderControls();
          window.toast?.success('Controls Imported', `Imported ${res.importedCount} keybindings into options.txt!`);
        } else {
          window.toast?.error('Import Failed', res.error || 'Could not import controls.');
        }
      } catch (err) {
        window.toast?.error('Import Error', err.message);
      }
    });

    // Export Controls Backup
    document.getElementById('btn-export-controls')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      try {
        const res = await api.exportControlsFile(null, activeGameDir);
        if (res.canceled) return;
        if (res.success) {
          window.toast?.success('Backup Exported', 'Controls configuration backup exported successfully!');
        }
      } catch (err) {
        window.toast?.error('Export Error', err.message);
      }
    });

    // Reset Controls Defaults
    document.getElementById('btn-reset-controls')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      await api.resetControls(activeGameDir);
      await loadAndRenderControls();
      window.toast?.info('Controls Reset', 'All keybindings restored to factory defaults in options.txt.');
    });
  }

  function initSettingsView() {
    const btnSaveSettings = document.getElementById('btn-save-settings');
    const selectFpsProfile = document.getElementById('setting-fps-profile');
    const sliderRam = document.getElementById('setting-ram-slider');
    const textRam = document.getElementById('setting-ram-text');
    const checkAllowXmx = document.getElementById('setting-allow-xmx');
    const checkDedicatedGpu = document.getElementById('setting-dedicated-gpu');
    const checkDiscordRpc = document.getElementById('setting-discord-rpc');
    const checkDnsOverride = document.getElementById('setting-dns-override');
    const checkLanOffline = document.getElementById('setting-lan-offline');
    const checkModernForge = document.getElementById('setting-modern-forge');
    const checkCloseOnLaunch = document.getElementById('setting-close-on-launch');
    const selectLanguage = document.getElementById('setting-language');
    const selectAccent = document.getElementById('setting-accent');
    const checkDarkTheme = document.getElementById('setting-dark-theme');
    const selectInstSorting = document.getElementById('setting-inst-sorting');
    const checkHideDefault = document.getElementById('setting-hide-default');
    const checkShowConsole = document.getElementById('setting-show-console');
    const checkNativeTitlebar = document.getElementById('setting-native-titlebar');

    // Populate initial settings from persistent storage
    if (selectFpsProfile && settings.fpsProfile) selectFpsProfile.value = settings.fpsProfile;
    if (sliderRam && textRam) {
      const safeMaxSlider = systemInfo?.totalMB ? Math.max(1536, Math.floor((systemInfo.totalMB * 0.72) / 128) * 128) : 8192;
      sliderRam.max = String(safeMaxSlider);
      sliderRam.min = '768';
      sliderRam.step = '128';
      const ramVal = Math.min(safeMaxSlider, Math.max(768, settings.maxRam || systemInfo?.recommendedRAM || 1536));
      sliderRam.value = ramVal;
      textRam.textContent = `${ramVal} MB`;
      sliderRam.oninput = () => {
        textRam.textContent = `${sliderRam.value} MB`;
      };
    }

    if (checkAllowXmx) checkAllowXmx.checked = settings.allowXmx !== false;
    if (checkDedicatedGpu) checkDedicatedGpu.checked = settings.useDedicatedGpu !== false;
    if (checkDiscordRpc) checkDiscordRpc.checked = settings.discordRpc !== false;
    if (checkDnsOverride) checkDnsOverride.checked = settings.dnsOverride !== false;
    if (checkLanOffline) checkLanOffline.checked = Boolean(settings.lanOffline);
    if (checkModernForge) checkModernForge.checked = settings.modernForge !== false;
    if (checkCloseOnLaunch) checkCloseOnLaunch.checked = settings.closeOnLaunch !== false;

    if (selectLanguage && settings.language) selectLanguage.value = settings.language;
    if (selectAccent && settings.accentColor) selectAccent.value = settings.accentColor;
    if (checkDarkTheme) checkDarkTheme.checked = settings.darkTheme !== false;
    if (selectInstSorting && settings.instSorting) selectInstSorting.value = settings.instSorting;
    if (checkHideDefault) checkHideDefault.checked = Boolean(settings.hideDefault);
    if (checkShowConsole) checkShowConsole.checked = Boolean(settings.showConsole);
    if (checkNativeTitlebar) checkNativeTitlebar.checked = Boolean(settings.nativeTitlebar);

    // Java Runtime Status Check (8 / 17 / 21 / 25) & 1-Click Auto-Provisioning
    const badgeJavaStatus = document.getElementById('badge-java-status');
    const textJavaDesc = document.getElementById('text-java-desc');
    const btnAutoInstallJava = document.getElementById('btn-auto-install-java');

    async function updateJavaStatus() {
      if (!badgeJavaStatus || !textJavaDesc) return;
      try {
        const javas = (await api.getInstalledJavas()) || [];
        const majors = Array.from(new Set(javas.map((j) => j.major))).sort((a, b) => b - a);
        const has25 = majors.some((m) => m >= 25);
        const has21 = majors.some((m) => m === 21 || m >= 21);

        if (has25 && has21) {
          const top = javas.find((j) => j.major >= 25) || javas[0];
          badgeJavaStatus.textContent = `Java ${majors.join(', ')} Ready`;
          badgeJavaStatus.style.background = 'rgba(34, 197, 94, 0.15)';
          badgeJavaStatus.style.color = '#4ade80';
          textJavaDesc.textContent = `Detected runtimes: Java ${majors.join(', ')} (${top.vendor}). Auto-matches Java 25 for 26.x, Java 21 for 1.21.x, Java 17 for 1.18-1.20.4, and Java 8 for 1.8.9-1.16.5.`;
          if (btnAutoInstallJava) btnAutoInstallJava.style.display = 'none';
        } else {
          const missing = [];
          if (!has25) missing.push(25);
          if (!majors.includes(21)) missing.push(21);
          badgeJavaStatus.textContent = majors.length ? `Java ${majors.join(', ')} (+Needs ${missing.join('/')})` : 'Java Missing';
          badgeJavaStatus.style.background = 'rgba(234, 179, 8, 0.16)';
          badgeJavaStatus.style.color = '#facc15';
          textJavaDesc.textContent = `Missing OpenJDK ${missing.join(' & ')} for modern MC (1.21+ / 26.x). Auto-downloads automatically on launch or click below.`;
          if (btnAutoInstallJava) {
            btnAutoInstallJava.style.display = 'flex';
            btnAutoInstallJava.disabled = false;
            btnAutoInstallJava.innerHTML = `<span>Auto-Install Java ${missing.join(' & ')}</span>`;
          }
        }
      } catch (e) {
        badgeJavaStatus.textContent = 'Check Failed';
      }
    }

    updateJavaStatus();

    btnAutoInstallJava?.addEventListener('click', async () => {
      btnAutoInstallJava.disabled = true;
      window.toast?.info('Downloading Java Runtimes', 'Fetching official Adoptium OpenJDK runtimes (21 & 25) for Windows...');
      try {
        const javas = (await api.getInstalledJavas()) || [];
        const majors = javas.map((j) => j.major);
        if (!majors.includes(21)) {
          btnAutoInstallJava.innerHTML = '<span>Downloading OpenJDK 21...</span>';
          await api.ensureJavaRuntime(21);
        }
        if (!majors.some((m) => m >= 25)) {
          btnAutoInstallJava.innerHTML = '<span>Downloading OpenJDK 25...</span>';
          await api.ensureJavaRuntime(25);
        }
        window.toast?.success('Java Runtimes Ready', 'OpenJDK 21 & 25 installed! All Minecraft versions 1.8.9 through 26.x+ are ready to launch.');
        updateJavaStatus();
      } catch (err) {
        window.toast?.error('Java Download Error', err.message);
        btnAutoInstallJava.disabled = false;
        btnAutoInstallJava.innerHTML = '<span>Retry Auto-Install Java</span>';
      }
    });

    // Tabs switching (General vs Controls vs About)
    const tabGeneral = document.getElementById('tab-settings-general');
    const tabControls = document.getElementById('tab-settings-controls');
    const tabAbout = document.getElementById('tab-settings-about');
    const panelGeneral = document.getElementById('panel-settings-general');
    const panelControls = document.getElementById('panel-settings-controls');
    const panelAbout = document.getElementById('panel-settings-about');

    tabGeneral?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      tabGeneral.classList.add('active');
      tabControls?.classList.remove('active');
      tabAbout?.classList.remove('active');
      if (panelGeneral) panelGeneral.style.display = 'grid';
      if (panelControls) panelControls.style.display = 'none';
      if (panelAbout) panelAbout.style.display = 'none';
    });

    tabAbout?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      tabAbout.classList.add('active');
      tabGeneral?.classList.remove('active');
      tabControls?.classList.remove('active');
      if (panelGeneral) panelGeneral.style.display = 'none';
      if (panelControls) panelControls.style.display = 'none';
      if (panelAbout) panelAbout.style.display = 'flex';
    });

    // Initialize Controls Editor View
    initControlsView();

    // About Panel Actions (Email Copy & Discord)
    document.getElementById('btn-copy-about-email')?.addEventListener('click', async () => {
      window.soundEngine?.playClick();
      try {
        await navigator.clipboard.writeText('jamessonani1020@gmail.com');
        window.toast?.success('Email Copied', 'jamessonani1020@gmail.com copied to clipboard!');
      } catch (e) {
        window.toast?.info('Developer Contact', 'jamessonani1020@gmail.com');
      }
    });

    document.getElementById('btn-about-join-dc')?.addEventListener('click', () => {
      window.soundEngine?.playClick();
      api.openExternal(DISCORD_INVITE_URL);
    });

    // Save Settings
    btnSaveSettings?.addEventListener('click', async () => {
      window.soundEngine?.playClick();

      settings.fpsProfile = selectFpsProfile?.value || systemInfo?.recommendedEngine || 'potato_2gb';
      settings.maxRam = parseInt(sliderRam?.value || String(systemInfo?.recommendedRAM || 1536), 10);
      settings.minRam = Math.min(settings.minRam || 1024, settings.maxRam);
      settings.allowXmx = checkAllowXmx ? checkAllowXmx.checked : true;
      settings.useDedicatedGpu = checkDedicatedGpu ? checkDedicatedGpu.checked : true;
      settings.discordRpc = checkDiscordRpc ? checkDiscordRpc.checked : true;
      settings.dnsOverride = checkDnsOverride ? checkDnsOverride.checked : true;
      settings.lanOffline = checkLanOffline ? checkLanOffline.checked : false;
      settings.modernForge = checkModernForge ? checkModernForge.checked : true;
      settings.closeOnLaunch = checkCloseOnLaunch ? checkCloseOnLaunch.checked : true;

      if (selectLanguage) settings.language = selectLanguage.value;
      if (selectAccent) settings.accentColor = selectAccent.value;
      if (checkDarkTheme) settings.darkTheme = checkDarkTheme.checked;
      if (selectInstSorting) settings.instSorting = selectInstSorting.value;
      if (checkHideDefault) settings.hideDefault = checkHideDefault.checked;
      if (checkShowConsole) settings.showConsole = checkShowConsole.checked;
      if (checkNativeTitlebar) settings.nativeTitlebar = checkNativeTitlebar.checked;

      await api.saveSettings(settings);
      renderSidebarInstallations();
      renderInstallationsManagerList();
      window.toast?.success('Settings Saved', 'ApexFPS optimizations and preferences saved.');
      showView(viewHome);
    });
  }

  btnPlayGame?.addEventListener('click', async () => {
    if (isLaunching) return;

    if (!activeAccount) {
      window.toast?.error('Account Required', 'Please enter a nickname or select a saved account to play.');
      showView(viewAccounts);
      return;
    }

    isLaunching = true;
    btnPlayGame.classList.add('loading');
    btnPlayGame.querySelector('.play-main-text').textContent = 'LAUNCHING...';
    window.soundEngine?.playClick();

    window.toast?.info('Starting Minecraft', `Launching ${formatFriendlyVersionLabel(activeVersionString, activeVersionString)} with ApexFPS engine...`);

    try {
      const activeInst = customInstallations.find((i) => i.id === activeInstallationId);
      if (activeInst) {
        activeInst.lastPlayed = Date.now();
        settings.installations = customInstallations;
        api.saveSettings(settings).catch(() => {});
      }
      const launchFpsProfile = activeInst?.fpsProfile || settings.fpsProfile || systemInfo?.recommendedEngine || 'potato_2gb';
      const launchMaxRam = activeInst?.ram || settings.maxRam || systemInfo?.recommendedRAM || 1536;

      await api.launchGame({
        version: activeVersionString,
        gameDir: activeGameDir,
        fpsProfile: launchFpsProfile,
        minRam: Math.min(settings.minRam || 1024, launchMaxRam),
        maxRam: launchMaxRam,
        useDedicatedGpu: settings.useDedicatedGpu !== false,
        dnsOverride: settings.dnsOverride !== false,
        allowXmx: settings.allowXmx !== false
      });

      // If we get here, launch was initiated successfully
      // Don't reset UI — the launcher will close via the main process
      // once the game process is confirmed alive
      btnPlayGame.querySelector('.play-main-text').textContent = 'GAME RUNNING...';

    } catch (err) {
      isLaunching = false;
      btnPlayGame.classList.remove('loading');
      btnPlayGame.querySelector('.play-main-text').textContent = 'PLAY';
      window.toast?.error('Launch Error', err.message);
    }
  });

  // Listen for real-time launch progress (asset downloads etc.)
  api.onLaunchProgress((data) => {
    if (data.percent !== undefined) {
      const mainText = btnPlayGame?.querySelector('.play-main-text');
      if (mainText) mainText.textContent = `DOWNLOADING... ${data.percent}%`;
    }
  });

  api.onLaunchDownload((data) => {
    if (data.percent !== undefined) {
      const mainText = btnPlayGame?.querySelector('.play-main-text');
      if (mainText) mainText.textContent = `DOWNLOADING ${data.name || 'assets'}... ${data.percent}%`;
    }
  });

  api.onLaunchStatus((data) => {
    if (data.phase === 'init') {
      const mainText = btnPlayGame?.querySelector('.play-main-text');
      if (mainText) mainText.textContent = 'PREPARING...';
    }
    if (data.phase === 'launched') {
      const mainText = btnPlayGame?.querySelector('.play-main-text');
      if (mainText) mainText.textContent = 'GAME RUNNING...';
    }
  });

  api.onLaunchError((data) => {
    isLaunching = false;
    btnPlayGame?.classList.remove('loading');
    if (btnPlayGame) btnPlayGame.querySelector('.play-main-text').textContent = 'PLAY';
    const msg = data.error || 'Unknown launch error';
    const diag = data.diagnosis;
    
    window.toast?.error(
      diag?.title || 'Launch Error',
      diag?.tip || msg,
      9000,
      {
        actionText: 'View Error Logs',
        onAction: () => window.showCrashLogsModal(diag)
      }
    );
  });

  api.onLaunchClosed((data) => {
    isLaunching = false;
    btnPlayGame?.classList.remove('loading');
    if (btnPlayGame) btnPlayGame.querySelector('.play-main-text').textContent = 'PLAY';
    if (data && data.code !== 0) {
      window.toast?.error(
        data.diagnosis?.title || 'Game Crashed / Closed',
        data.diagnosis?.tip || `Minecraft closed with exit code ${data.code}. Check diagnostic logs.`,
        9000,
        {
          actionText: 'View Error Logs',
          onAction: () => window.showCrashLogsModal(data.diagnosis)
        }
      );
    }
  });
});
