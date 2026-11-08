/**
 * VIDUIT Launcher - Official Web Showcase Controller
 * Handles 3D WebGL skinview3d character rendering, animations, cape switching,
 * interactive metric pills, and navigation.
 */

document.addEventListener('DOMContentLoaded', () => {
  init3DViewer();
  initMetricAnimations();
  initMobileMenu();
});

let viewer = null;
let currentCape = 'assets/capes/migrator.png';
let currentEquipment = 'cape';

function init3DViewer() {
  const canvas = document.getElementById('skin-canvas');
  if (!canvas || typeof skinview3d === 'undefined') {
    console.warn('Skin canvas or skinview3d bundle not found.');
    return;
  }

  try {
    const container = canvas.parentElement;
    const width = container.clientWidth || 300;
    const height = container.clientHeight || 320;

    // Initialize high-performance 3D Skin Viewer
    viewer = new skinview3d.SkinViewer({
      canvas: canvas,
      width: width,
      height: height,
      skin: 'assets/skins/steve.png',
      cape: currentCape
    });

    // Camera setup
    viewer.camera.position.set(0, 5, 55);
    if (viewer.controls) {
      viewer.controls.enableRotate = true;
      viewer.controls.enableZoom = false;
      viewer.controls.enablePan = false;
    }

    // Set gentle idle breathing animation
    viewer.animation = new skinview3d.IdleAnimation();
    viewer.animation.speed = 0.85;

    // Adjust canvas on resize
    window.addEventListener('resize', () => {
      if (viewer && container) {
        viewer.setSize(container.clientWidth, container.clientHeight);
      }
    });

    // Auto slow rotate
    viewer.autoRotate = true;
    viewer.autoRotateSpeed = 0.6;

    // Pause auto rotate on user drag
    canvas.addEventListener('pointerdown', () => {
      viewer.autoRotate = false;
    });

    // Re-enable auto rotate after 4s idle
    let rotateTimeout;
    canvas.addEventListener('pointerup', () => {
      clearTimeout(rotateTimeout);
      rotateTimeout = setTimeout(() => {
        viewer.autoRotate = true;
      }, 4000);
    });

    // Setup interactive mode tabs (Skin / Cape / Elytra)
    setupStageTabs();
    setupCapePills();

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
      if (!viewer) return;

      if (mode === 'skin') {
        currentEquipment = 'none';
        viewer.loadCape(null);
        if (viewer.animation) viewer.animation = new skinview3d.WalkingAnimation();
      } else if (mode === 'cape') {
        currentEquipment = 'cape';
        viewer.loadCape(currentCape, { backEquipment: 'cape' });
        if (viewer.animation) viewer.animation = new skinview3d.IdleAnimation();
      } else if (mode === 'elytra') {
        currentEquipment = 'elytra';
        viewer.loadCape(currentCape, { backEquipment: 'elytra' });
        if (viewer.animation) viewer.animation = new skinview3d.FlyingAnimation();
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
      if (!capePath || !viewer) return;

      currentCape = capePath;
      viewer.loadCape(currentCape, {
        backEquipment: currentEquipment === 'elytra' ? 'elytra' : 'cape'
      });
    });
  });
}

function initMetricAnimations() {
  // Animated counters and dynamic progress pill capsules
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
    });
  }
}
