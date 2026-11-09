/**
 * VIDUIT Launcher - Official Web Showcase Controller
 * Handles:
 *  - Immediate Clean URL enforcement in address bar (zero .html display)
 *  - Sliding navbar capsule indicator with smooth physics
 *  - Fast SPA-like smooth page transitions (zero flash, sliding content)
 *  - 3D WebGL skinview3d character rendering & animation
 *  - Interactive metric pills and mobile menu
 */

// Immediate Clean URL Address Bar Normalization
(function enforceCleanAddressBar() {
  if (typeof window !== 'undefined' && window.location) {
    const p = window.location.pathname;
    if (p.endsWith('.html') || p.endsWith('.htm')) {
      let clean = p.replace(/\/index\.html?$/i, '/').replace(/\.html?$/i, '');
      if (clean === '') clean = '/';
      window.history.replaceState(null, '', clean + window.location.search + window.location.hash);
    }
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  initNetworkMonitor();
  initSlidingNavbar();
  initPageTransitions();
  initScrollAnimations();
  initNavbarScrollState();
  init3DViewer();
  initMetricAnimations();
  initMobileMenu();
});

/* ==========================================================================
   1. Sliding Navbar Capsule Engine
   ========================================================================== */
let activeNavIndicator = null;

function normalizePath(pathStr) {
  if (!pathStr) return '/';
  let clean = pathStr.split('?')[0].split('#')[0].trim();
  clean = clean.replace(/\/index\.html$/i, '/').replace(/\.html$/i, '');
  if (!clean.startsWith('/')) clean = '/' + clean;
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean === '' ? '/' : clean;
}

function initSlidingNavbar() {
  const menu = document.querySelector('.nav-menu');
  if (!menu) return;

  // Ensure indicator element exists
  let indicator = menu.querySelector('.nav-indicator');
  if (!indicator) {
    indicator = document.createElement('div');
    indicator.className = 'nav-indicator';
    menu.prepend(indicator);
  }
  activeNavIndicator = indicator;

  const links = Array.from(menu.querySelectorAll('.nav-link'));
  const currentPath = normalizePath(window.location.pathname);

  let activeLink = links.find(l => normalizePath(l.getAttribute('href')) === currentPath) || menu.querySelector('.nav-link.active') || links[0];

  links.forEach(l => l.classList.remove('active'));
  if (activeLink) activeLink.classList.add('active');

  function moveIndicatorTo(targetEl) {
    if (!targetEl || !indicator) return;
    const menuRect = menu.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();

    const left = targetRect.left - menuRect.left;
    const width = targetRect.width;

    indicator.style.transform = `translateX(${left}px)`;
    indicator.style.width = `${width}px`;
    indicator.style.opacity = '1';
  }

  // Initial positioning after DOM layout settles
  requestAnimationFrame(() => {
    moveIndicatorTo(activeLink);
  });

  // Window resize observer (keeps active indicator perfectly aligned)
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => {
      const currentActive = menu.querySelector('.nav-link.active') || activeLink;
      moveIndicatorTo(currentActive);
    });
    ro.observe(menu);
  }
}

/* ==========================================================================
   2. Clean URL & Multi-Page Transition Engine (Silky SPA transitions)
   ========================================================================== */
function resolveRoute(urlStr) {
  const norm = normalizePath(urlStr);
  const map = {
    '/': { fetchUrl: '/index.html', pushUrl: '/', filename: 'index.html' },
    '/download': { fetchUrl: '/download.html', pushUrl: '/download', filename: 'download.html' },
    '/features': { fetchUrl: '/features.html', pushUrl: '/features', filename: 'features.html' },
    '/guide': { fetchUrl: '/guide.html', pushUrl: '/guide', filename: 'guide.html' },
    '/about': { fetchUrl: '/about.html', pushUrl: '/about', filename: 'about.html' }
  };
  return map[norm] || null;
}

function initPageTransitions() {
  document.addEventListener('click', async (e) => {
    const anchor = e.target.closest('a');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('//') || href.startsWith('#') || href.startsWith('mailto:') || anchor.hasAttribute('download') || anchor.target === '_blank') {
      return; // External or download link
    }

    const route = resolveRoute(href);
    if (!route) return; // Not an internal route

    e.preventDefault();

    const currentNorm = normalizePath(window.location.pathname);
    if (currentNorm === route.pushUrl) return; // Already on this page

    navigateToRoute(route, true);
  });

  window.addEventListener('popstate', () => {
    const route = resolveRoute(window.location.pathname) || { fetchUrl: '/index.html', pushUrl: '/', filename: 'index.html' };
    navigateToRoute(route, false);
  });
}

function getSkeletonHTML(routeUrl) {
  if (routeUrl === '/download') {
    return `
      <div class="skeleton-container container">
        <div class="skeleton-head">
          <div class="skeleton-bone skeleton-pill" style="width: 140px; height: 26px; margin: 0 auto 14px;"></div>
          <div class="skeleton-bone skeleton-title" style="width: 60%; height: 38px; margin: 0 auto 14px;"></div>
          <div class="skeleton-bone skeleton-text" style="width: 45%; height: 16px; margin: 0 auto;"></div>
        </div>
        <div class="skeleton-grid-2">
          <div class="skeleton-card" style="min-height: 380px;">
            <div class="skeleton-bone" style="width: 110px; height: 18px; margin-bottom: 12px;"></div>
            <div class="skeleton-bone" style="width: 75%; height: 32px; margin-bottom: 14px;"></div>
            <div class="skeleton-bone" style="width: 90%; height: 16px; margin-bottom: 8px;"></div>
            <div class="skeleton-bone" style="width: 80%; height: 16px; margin-bottom: 24px;"></div>
            <div class="skeleton-bone" style="width: 100%; height: 46px; border-radius: 9999px; margin-top: auto;"></div>
          </div>
          <div class="skeleton-card" style="min-height: 380px;">
            <div class="skeleton-bone" style="width: 110px; height: 18px; margin-bottom: 12px;"></div>
            <div class="skeleton-bone" style="width: 75%; height: 32px; margin-bottom: 14px;"></div>
            <div class="skeleton-bone" style="width: 90%; height: 16px; margin-bottom: 8px;"></div>
            <div class="skeleton-bone" style="width: 80%; height: 16px; margin-bottom: 24px;"></div>
            <div class="skeleton-bone" style="width: 100%; height: 46px; border-radius: 9999px; margin-top: auto;"></div>
          </div>
        </div>
      </div>
    `;
  }
  // Default / Home skeleton
  return `
    <div class="skeleton-container container">
      <div class="skeleton-hero-grid">
        <div class="skeleton-card">
          <div class="skeleton-badge-row" style="display: flex; gap: 10px; margin-bottom: 18px; flex-wrap: wrap;">
            <div class="skeleton-bone skeleton-pill" style="width: 180px; height: 28px;"></div>
            <div class="skeleton-bone skeleton-pill" style="width: 210px; height: 28px;"></div>
          </div>
          <div class="skeleton-bone" style="width: 85%; height: 40px; margin-bottom: 12px;"></div>
          <div class="skeleton-bone" style="width: 65%; height: 40px; margin-bottom: 18px;"></div>
          <div class="skeleton-bone" style="width: 95%; height: 16px; margin-bottom: 8px;"></div>
          <div class="skeleton-bone" style="width: 90%; height: 16px; margin-bottom: 8px;"></div>
          <div class="skeleton-bone" style="width: 75%; height: 16px; margin-bottom: 24px;"></div>
          <div class="skeleton-cta-row" style="display: flex; gap: 12px; margin-bottom: 24px; flex-wrap: wrap;">
            <div class="skeleton-bone" style="width: 190px; height: 44px; border-radius: 9999px;"></div>
            <div class="skeleton-bone" style="width: 190px; height: 44px; border-radius: 9999px;"></div>
          </div>
          <div class="skeleton-bone" style="width: 70%; height: 14px; margin-top: auto;"></div>
        </div>
        <div class="skeleton-card">
          <div class="skeleton-bone" style="width: 100%; height: 34px; border-radius: 9999px; margin-bottom: 16px;"></div>
          <div class="skeleton-bone" style="width: 100%; height: 260px; border-radius: 14px; margin-bottom: 16px;"></div>
          <div class="skeleton-bone" style="width: 100%; height: 40px; border-radius: 9999px; margin-bottom: 16px;"></div>
          <div class="skeleton-bone" style="width: 100%; height: 56px; border-radius: 14px;"></div>
        </div>
      </div>
    </div>
  `;
}

async function navigateToRoute(route, pushState = true) {
  const main = document.querySelector('main');
  const navMenu = document.querySelector('.nav-menu');

  try {
    // 1. Immediately slide nav indicator to clicked link
    if (navMenu) {
      const navLinks = navMenu.querySelectorAll('.nav-link');
      navLinks.forEach(link => {
        if (normalizePath(link.getAttribute('href')) === route.pushUrl) {
          navLinks.forEach(l => l.classList.remove('active'));
          link.classList.add('active');
          if (activeNavIndicator) {
            const menuRect = navMenu.getBoundingClientRect();
            const targetRect = link.getBoundingClientRect();
            activeNavIndicator.style.transform = `translateX(${targetRect.left - menuRect.left}px)`;
            activeNavIndicator.style.width = `${targetRect.width}px`;
          }
        }
      });
    }

    // 2. Play page-leaving animation
    if (main) {
      main.classList.remove('page-entering');
      main.classList.add('page-leaving');
    }

    // 3. Low network / slow connection detection: if fetch takes >70ms, show skeleton screen
    let skeletonTimer = setTimeout(() => {
      if (main && main.classList.contains('page-leaving')) {
        main.innerHTML = getSkeletonHTML(route.pushUrl);
        main.classList.remove('page-leaving');
        main.classList.add('page-entering');
      }
    }, 70);

    // 4. Fetch the target document
    const response = await fetch(route.fetchUrl);
    clearTimeout(skeletonTimer);

    if (!response.ok) throw new Error(`HTTP error ${response.status}`);
    const htmlText = await response.text();

    const parser = new DOMParser();
    const newDoc = parser.parseFromString(htmlText, 'text/html');
    const newMain = newDoc.querySelector('main');
    const newTitle = newDoc.querySelector('title');

    if (!newMain) {
      window.location.href = route.pushUrl;
      return;
    }

    // Smooth transition buffer
    await new Promise(r => setTimeout(r, 120));

    // 5. Swap Content & update title
    if (main) {
      main.innerHTML = newMain.innerHTML;
      main.className = newMain.className;
      main.classList.remove('page-leaving');
      main.classList.add('page-entering');
    }

    if (newTitle) {
      document.title = newTitle.textContent;
    }

    // 6. Update browser history with CLEAN URL (no .html)
    if (pushState) {
      window.history.pushState(null, '', route.pushUrl);
    }

    // Scroll to top smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 7. Re-initialize page dynamic features
    init3DViewer();
    initMetricAnimations();
    initScrollAnimations();

  } catch (err) {
    console.warn('Network issue or offline navigation error:', err);
    // If offline, render offline state into main instead of crashing
    if (!navigator.onLine && main) {
      main.innerHTML = `
        <div class="container" style="padding: 60px 20px; text-align: center;">
          <div class="glass-card" style="max-width: 520px; margin: 0 auto; padding: 40px;">
            <div style="font-size: 2.4rem; margin-bottom: 14px;">📡</div>
            <h2 style="font-size: 1.5rem; font-weight: 800; color: #041729; margin-bottom: 10px;">Offline Mode Active</h2>
            <p style="font-size: 0.95rem; color: #334155; line-height: 1.6; margin-bottom: 24px;">
              You are currently browsing without internet. Check your connection or click retry to reload cached assets.
            </p>
            <button class="btn btn-primary btn-lg" onclick="location.reload()" style="cursor: pointer;">
              <span>Retry Connection</span>
            </button>
          </div>
        </div>
      `;
      main.classList.remove('page-leaving');
      main.classList.add('page-entering');
    } else {
      window.location.href = route.pushUrl;
    }
  }
}

/* ==========================================================================
   2. Network Monitor & Low-Network / Offline Banner System
   ========================================================================== */
function initNetworkMonitor() {
  let banner = document.querySelector('.network-status-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'network-status-banner';
    banner.innerHTML = `
      <span class="network-status-icon">●</span>
      <span class="network-status-text">Network Notice</span>
      <button class="network-retry-btn" onclick="location.reload()">Retry</button>
    `;
    document.body.appendChild(banner);
  }

  const iconEl = banner.querySelector('.network-status-icon');
  const textEl = banner.querySelector('.network-status-text');

  function showStatus(type, msg, autoDismiss = 0) {
    banner.className = `network-status-banner visible ${type}`;
    if (type === 'offline') {
      iconEl.textContent = '⚡';
    } else if (type === 'slow') {
      iconEl.textContent = '🐢';
    } else {
      iconEl.textContent = '✓';
    }
    textEl.textContent = msg;

    if (autoDismiss > 0) {
      setTimeout(() => {
        banner.classList.remove('visible');
      }, autoDismiss);
    }
  }

  // Check initial state
  if (!navigator.onLine) {
    showStatus('offline', 'Offline Mode • No Internet Connection');
  }

  // Detect low network connection (2G / slow-2G)
  if (navigator.connection) {
    const conn = navigator.connection;
    const checkSpeed = () => {
      if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') {
        showStatus('slow', 'Low Network Detected • Skeleton Screens Enabled', 5000);
      }
    };
    conn.addEventListener('change', checkSpeed);
    checkSpeed();
  }

  window.addEventListener('offline', () => {
    showStatus('offline', 'Offline Mode • Connection Lost');
  });

  window.addEventListener('online', () => {
    showStatus('online', 'Connection Restored • Live Synchronized', 3000);
  });
}

/* ==========================================================================
   2b. Scroll Reveal & Navbar State Engine
   ========================================================================== */
function initScrollAnimations() {
  const elements = document.querySelectorAll('.feature-card, .spec-card, .guide-step-card, .faq-item, .hero-content, .download-card, .metric-box, .stat-item, .reveal-on-scroll, .upcoming-card, .upcoming-section');
  
  if (!('IntersectionObserver' in window)) {
    elements.forEach(el => el.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -40px 0px'
  });

  elements.forEach((el, index) => {
    el.classList.add('reveal-on-scroll');
    el.style.setProperty('--stagger-delay', `${(index % 4) * 0.08}s`);
    observer.observe(el);
  });
}

function initNavbarScrollState() {
  const navWrapper = document.querySelector('.nav-wrapper');
  if (!navWrapper) return;

  const onScroll = () => {
    if (window.scrollY > 30) {
      navWrapper.classList.add('nav-scrolled');
    } else {
      navWrapper.classList.remove('nav-scrolled');
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ==========================================================================
   3. 3D Skinview3d Character Canvas Controller (High-Performance Lazy Loading)
   ========================================================================== */
let viewer = null;
let currentCape = 'assets/capes/migrator.png';
let currentEquipment = 'cape';
let isSkinviewScriptLoaded = false;
let isSkinviewScriptLoading = false;

function loadSkinview3dScript(onLoaded) {
  if (typeof skinview3d !== 'undefined') {
    isSkinviewScriptLoaded = true;
    if (onLoaded) onLoaded();
    return;
  }

  if (isSkinviewScriptLoading) {
    window.addEventListener('skinview3d:ready', onLoaded, { once: true });
    return;
  }

  isSkinviewScriptLoading = true;
  const script = document.createElement('script');
  script.src = 'js/skinview3d.bundle.js';
  script.async = true;
  script.onload = () => {
    isSkinviewScriptLoaded = true;
    isSkinviewScriptLoading = false;
    window.dispatchEvent(new CustomEvent('skinview3d:ready'));
    if (onLoaded) onLoaded();
  };
  script.onerror = (e) => {
    isSkinviewScriptLoading = false;
    console.warn('Could not load 3D engine:', e);
  };
  document.body.appendChild(script);
}

function init3DViewer() {
  const canvas = document.getElementById('skin-canvas');
  if (!canvas) return; // Not on home page

  // 1. Immediately bind UI buttons so they respond instantly to user clicks
  setupStageTabs();
  setupCapePills();

  // 2. Defer heavy WebGL / Three.js 478KB engine loading until main thread is idle or canvas is visible
  const startViewer = () => {
    loadSkinview3dScript(() => {
      createSkinViewer(canvas);
    });
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0] && entries[0].isIntersecting) {
        observer.disconnect();
        startViewer();
      }
    }, { rootMargin: '150px' });
    observer.observe(canvas);
  } else if ('requestIdleCallback' in window) {
    requestIdleCallback(startViewer, { timeout: 1500 });
  } else {
    setTimeout(startViewer, 250);
  }
}

function createSkinViewer(canvas) {
  if (!canvas || typeof skinview3d === 'undefined') return;

  try {
    const container = canvas.parentElement;
    const width = container.clientWidth || 300;
    const height = container.clientHeight || 320;

    // Destroy existing viewer instance if navigating back
    if (viewer && typeof viewer.dispose === 'function') {
      try { viewer.dispose(); } catch (e) {}
    }

    viewer = new skinview3d.SkinViewer({
      canvas: canvas,
      width: width,
      height: height,
      skin: 'assets/skins/steve.png',
      cape: currentEquipment === 'none' ? null : currentCape,
      backEquipment: currentEquipment === 'elytra' ? 'elytra' : 'cape'
    });

    viewer.camera.position.set(0, 5, 55);
    if (viewer.controls) {
      viewer.controls.enableRotate = true;
      viewer.controls.enableZoom = false;
      viewer.controls.enablePan = false;
    }

    viewer.animation = new skinview3d.IdleAnimation();
    viewer.animation.speed = 0.85;

    viewer.autoRotate = true;
    viewer.autoRotateSpeed = 0.6;

    canvas.addEventListener('pointerdown', () => {
      viewer.autoRotate = false;
    });

    let rotateTimeout;
    canvas.addEventListener('pointerup', () => {
      clearTimeout(rotateTimeout);
      rotateTimeout = setTimeout(() => {
        if (viewer) viewer.autoRotate = true;
      }, 4000);
    });

  } catch (err) {
    console.error('Failed to initialize 3D skin viewer:', err);
  }
}

function setupStageTabs() {
  const tabs = document.querySelectorAll('.stage-tab-btn');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const mode = tab.getAttribute('data-mode');

      if (mode === 'skin') {
        currentEquipment = 'none';
        if (viewer) {
          viewer.loadCape(null);
          if (viewer.animation) viewer.animation = new skinview3d.WalkingAnimation();
        }
      } else if (mode === 'cape') {
        currentEquipment = 'cape';
        if (viewer) {
          viewer.loadCape(currentCape, { backEquipment: 'cape' });
          if (viewer.animation) viewer.animation = new skinview3d.IdleAnimation();
        }
      } else if (mode === 'elytra') {
        currentEquipment = 'elytra';
        if (viewer) {
          viewer.loadCape(currentCape, { backEquipment: 'elytra' });
          if (viewer.animation) viewer.animation = new skinview3d.FlyingAnimation();
        }
      }
    });
  });
}

function setupCapePills() {
  const pills = document.querySelectorAll('.cape-pill-thumb');
  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');

      const capePath = pill.getAttribute('data-cape');
      if (capePath) {
        currentCape = capePath;
        if (viewer) {
          viewer.loadCape(currentCape, {
            backEquipment: currentEquipment === 'elytra' ? 'elytra' : 'cape'
          });
        }
      }
    });
  });
}

function initMetricAnimations() {
  const counters = document.querySelectorAll('[data-target]');
  counters.forEach(counter => {
    const target = +counter.getAttribute('data-target');
    let current = 0;
    const increment = Math.ceil(target / 40);
    const update = () => {
      current += increment;
      if (current >= target) {
        counter.textContent = target;
      } else {
        counter.textContent = current;
        requestAnimationFrame(update);
      }
    };
    update();
  });
}

function initMobileMenu() {
  const toggle = document.querySelector('.mobile-toggle');
  const navMenu = document.querySelector('.nav-menu');
  if (toggle && navMenu) {
    toggle.addEventListener('click', () => {
      const isVisible = navMenu.style.display === 'flex';
      navMenu.style.display = isVisible ? 'none' : 'flex';
      navMenu.style.flexDirection = 'column';
      navMenu.style.position = 'absolute';
      navMenu.style.top = '100%';
      navMenu.style.left = '20px';
      navMenu.style.right = '20px';
      navMenu.style.marginTop = '10px';
      navMenu.style.background = '#ffffff';
      navMenu.style.boxShadow = '0 10px 30px rgba(0,0,0,0.15)';
      navMenu.style.borderRadius = '16px';
      navMenu.style.padding = '12px';
      navMenu.style.zIndex = '999';
    });
  }
}
