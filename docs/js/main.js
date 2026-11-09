/**
 * VIDUIT Launcher - Official Web Showcase Controller
 * Handles:
 *  - Sliding navbar capsule indicator with smooth physics
 *  - Fast SPA-like smooth page transitions (zero flash, sliding content)
 *  - 3D WebGL skinview3d character rendering & animation
 *  - Interactive metric pills and mobile menu
 */

document.addEventListener('DOMContentLoaded', () => {
  initSlidingNavbar();
  initPageTransitions();
  init3DViewer();
  initMetricAnimations();
  initMobileMenu();
});

/* ==========================================================================
   1. Sliding Navbar Capsule Engine
   ========================================================================== */
let activeNavIndicator = null;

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
  let activeLink = menu.querySelector('.nav-link.active') || links[0];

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
   2. Page Transition Engine (Smooth Transitions, No Harsh Reloads)
   ========================================================================== */
function initPageTransitions() {
  document.addEventListener('click', async (e) => {
    const anchor = e.target.closest('a');
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('//') || href.startsWith('#') || anchor.hasAttribute('download') || anchor.target === '_blank') {
      return; // External or download link, let browser handle natively
    }

    // Only handle internal HTML pages
    const isHtmlPage = href.endsWith('.html') || href === 'index.html' || href === 'download.html' || href === 'features.html' || href === 'guide.html' || href === 'about.html';
    if (!isHtmlPage) return;

    e.preventDefault();

    // Prevent re-navigating to the current page
    const currentPath = window.location.pathname.split('/').pop() || 'index.html';
    const targetPath = href.split('/').pop() || 'index.html';
    if (currentPath === targetPath) return;

    navigateToPage(href);
  });

  window.addEventListener('popstate', () => {
    const targetHref = window.location.pathname.split('/').pop() || 'index.html';
    navigateToPage(targetHref, false);
  });
}

async function navigateToPage(url, pushState = true) {
  const main = document.querySelector('main');
  const navMenu = document.querySelector('.nav-menu');

  try {
    // 1. Immediately slide nav indicator to clicked link
    const targetFilename = url.split('/').pop() || 'index.html';
    if (navMenu) {
      const navLinks = navMenu.querySelectorAll('.nav-link');
      navLinks.forEach(link => {
        const linkHref = link.getAttribute('href').split('/').pop() || 'index.html';
        if (linkHref === targetFilename) {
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

    // 3. Fetch the target document
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP error ${response.status}`);
    const htmlText = await response.text();

    const parser = new DOMParser();
    const newDoc = parser.parseFromString(htmlText, 'text/html');
    const newMain = newDoc.querySelector('main');
    const newTitle = newDoc.querySelector('title');

    if (!newMain) {
      window.location.href = url;
      return;
    }

    // Wait for leaving animation to finish smoothly (140ms)
    await new Promise(r => setTimeout(r, 140));

    // 4. Swap Content & update title
    if (main) {
      main.innerHTML = newMain.innerHTML;
      main.className = newMain.className;
      main.classList.remove('page-leaving');
      main.classList.add('page-entering');
    }

    if (newTitle) {
      document.title = newTitle.textContent;
    }

    // 5. Update browser history
    if (pushState) {
      window.history.pushState(null, '', url);
    }

    // Scroll to top smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 6. Re-initialize 3D viewer & animations for new page content
    init3DViewer();
    initMetricAnimations();

  } catch (err) {
    console.warn('Page transition fallback to native navigation:', err);
    window.location.href = url;
  }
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
