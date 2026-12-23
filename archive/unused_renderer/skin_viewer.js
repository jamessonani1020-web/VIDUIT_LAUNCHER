// 3D Minecraft Skin, Cape & Elytra Avatar Viewer using Three.js
// Renders authentic Steve/Alex 3D player models with skin texturing, 3D animated waving capes, full 3D Elytra wings & camera controls

class SkinViewer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.playerGroup = null;
    this.parts = {};
    this.skinTexture = null;
    this.capeTexture = null;
    this.defaultElytraTexture = null;
    this.currentEquipment = 'cape'; // 'cape' | 'elytra' | 'none'
    this.hasCape = false;
    this.isDragging = false;
    this.prevMouseX = 0;
    this.rotY = 0.4;
    this.rotX = 0.1;
    this.animTime = 0;
    this.viewMode = 'front'; // 'front' | 'back'

    this.init();
  }

  init() {
    const width = this.canvas.clientWidth || 240;
    const height = this.canvas.clientHeight || 300;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(0, 1.2, 5.2);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
    dirLight.position.set(3, 5, 4);
    this.scene.add(dirLight);

    const backLight = new THREE.DirectionalLight(0x7799dd, 0.5);
    backLight.position.set(-3, 2, -3);
    this.scene.add(backLight);

    this.buildPlayer();
    this.loadDefaultSkin();

    // Mouse drag rotation
    this.canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.prevMouseX = e.clientX;
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDragging) {
        const delta = e.clientX - this.prevMouseX;
        this.rotY += delta * 0.015;
        this.prevMouseX = e.clientX;
      }
    });

    this.animate();
  }

  createDefaultElytraTexture() {
    if (this.defaultElytraTexture) return this.defaultElytraTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');

    // Classic Minecraft Elytra gradient & bone texture
    ctx.fillStyle = '#423c4a'; // Main wing body
    ctx.fillRect(0, 0, 64, 32);

    // Spine & ribs
    ctx.fillStyle = '#2d2734';
    ctx.fillRect(0, 0, 8, 32);
    ctx.fillRect(32, 0, 8, 32);

    ctx.fillStyle = '#554d5f';
    ctx.fillRect(8, 4, 20, 2);
    ctx.fillRect(8, 12, 18, 2);
    ctx.fillRect(8, 20, 16, 2);
    ctx.fillRect(40, 4, 20, 2);
    ctx.fillRect(40, 12, 18, 2);
    ctx.fillRect(40, 20, 16, 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    this.defaultElytraTexture = tex;
    return tex;
  }

  buildPlayer() {
    this.playerGroup = new THREE.Group();

    // Scale units
    const scale = 0.08;

    // Head: 8x8x8
    const headGeo = new THREE.BoxGeometry(8 * scale, 8 * scale, 8 * scale);
    const headMat = this.createDefaultMaterial();
    this.parts.head = new THREE.Mesh(headGeo, headMat);
    this.parts.head.position.set(0, 1.2, 0);

    // Torso: 8x12x4
    const torsoGeo = new THREE.BoxGeometry(8 * scale, 12 * scale, 4 * scale);
    const torsoMat = this.createDefaultMaterial();
    this.parts.torso = new THREE.Mesh(torsoGeo, torsoMat);
    this.parts.torso.position.set(0, 0.4, 0);

    // Right Arm: 4x12x4
    const armGeo = new THREE.BoxGeometry(4 * scale, 12 * scale, 4 * scale);
    const armMat = this.createDefaultMaterial();
    this.parts.rightArm = new THREE.Mesh(armGeo, armMat);
    this.parts.rightArm.position.set(-6 * scale, 0.4, 0);

    // Left Arm: 4x12x4
    const armMatLeft = this.createDefaultMaterial();
    this.parts.leftArm = new THREE.Mesh(armGeo, armMatLeft);
    this.parts.leftArm.position.set(6 * scale, 0.4, 0);

    // Right Leg: 4x12x4
    const legGeo = new THREE.BoxGeometry(4 * scale, 12 * scale, 4 * scale);
    const legMat = this.createDefaultMaterial();
    this.parts.rightLeg = new THREE.Mesh(legGeo, legMat);
    this.parts.rightLeg.position.set(-2 * scale, -0.8, 0);

    // Left Leg: 4x12x4
    const legMatLeft = this.createDefaultMaterial();
    this.parts.leftLeg = new THREE.Mesh(legGeo, legMatLeft);
    this.parts.leftLeg.position.set(2 * scale, -0.8, 0);

    // ==========================================
    // 3D CAPE SYSTEM (Attached to Back of Torso)
    // ==========================================
    this.capePivot = new THREE.Group();
    this.capePivot.position.set(0, 0.82, -2.1 * scale); // Top shoulder anchor point

    // Cape mesh: 10 pixels wide x 16 pixels high x 1.0 pixels authentic Minecraft 1-voxel thickness
    const capeGeo = new THREE.BoxGeometry(10 * scale, 16 * scale, 1.0 * scale);
    capeGeo.translate(0, -8 * scale, 0);

    this.capeMat = new THREE.MeshLambertMaterial({
      color: 0x991b1b,
      roughness: 0.75
    });

    this.parts.cape = new THREE.Mesh(capeGeo, this.capeMat);
    this.capePivot.add(this.parts.cape);
    this.parts.cape.visible = false; // Hidden until cape applied

    // ==========================================
    // 3D ELYTRA WINGS SYSTEM
    // ==========================================
    this.elytraGroup = new THREE.Group();
    this.elytraGroup.position.set(0, 0.82, -2.1 * scale);

    this.elytraMat = new THREE.MeshLambertMaterial({
      map: this.createDefaultElytraTexture(),
      roughness: 0.8
    });

    // Left Wing (9px wide x 18px high x 0.005px authentic slim paper-thin Minecraft wing thickness)
    const leftWingGeo = new THREE.BoxGeometry(9 * scale, 18 * scale, 0.005 * scale);
    leftWingGeo.translate(-4.5 * scale, -9 * scale, 0);
    this.leftWing = new THREE.Mesh(leftWingGeo, this.elytraMat);
    this.leftWing.position.set(-0.5 * scale, 0, 0);
    this.leftWing.rotation.set(0.28, 0.32, -0.18);

    // Right Wing (9px wide x 18px high x 0.005px authentic slim paper-thin Minecraft wing thickness)
    const rightWingGeo = new THREE.BoxGeometry(9 * scale, 18 * scale, 0.005 * scale);
    rightWingGeo.translate(4.5 * scale, -9 * scale, 0);
    this.rightWing = new THREE.Mesh(rightWingGeo, this.elytraMat);
    this.rightWing.position.set(0.5 * scale, 0, 0);
    this.rightWing.rotation.set(0.28, -0.32, 0.18);

    this.elytraGroup.add(this.leftWing);
    this.elytraGroup.add(this.rightWing);
    this.elytraGroup.visible = false;

    // Assemble parts into player group
    this.playerGroup.add(this.parts.head);
    this.playerGroup.add(this.parts.torso);
    this.playerGroup.add(this.parts.rightArm);
    this.playerGroup.add(this.parts.leftArm);
    this.playerGroup.add(this.parts.rightLeg);
    this.playerGroup.add(this.parts.leftLeg);
    this.playerGroup.add(this.capePivot);
    this.playerGroup.add(this.elytraGroup);

    this.scene.add(this.playerGroup);
  }

  createDefaultMaterial() {
    return new THREE.MeshLambertMaterial({
      color: 0x3d7068,
      roughness: 0.85
    });
  }

  loadDefaultSkin() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    // Steve classic palette
    ctx.fillStyle = '#b78257';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#00a399';
    ctx.fillRect(16, 16, 24, 20);
    ctx.fillStyle = '#2b3982';
    ctx.fillRect(0, 20, 16, 16);
    ctx.fillStyle = '#452b1b';
    ctx.fillRect(0, 0, 32, 8);

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    this.applySkinTexture(texture);
  }

  loadSkinFromUrl(skinUrl) {
    if (!skinUrl) {
      this.loadDefaultSkin();
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      skinUrl,
      (texture) => {
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        this.applySkinTexture(texture);
      },
      undefined,
      (err) => {
        console.warn('Could not load custom skin:', err);
      }
    );
  }

  loadCapeFromUrl(capeUrl) {
    if (!capeUrl) {
      this.removeCape();
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      capeUrl,
      (texture) => {
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        this.capeTexture = texture;
        this.hasCape = true;

        this.capeMat.map = texture;
        this.capeMat.color.setHex(0xffffff);
        this.capeMat.needsUpdate = true;

        // Apply cape texture to Elytra wings as well (Minecraft standard)
        this.updateElytraTexture();

        if (this.currentEquipment === 'cape') {
          this.parts.cape.visible = true;
          this.elytraGroup.visible = false;
        } else if (this.currentEquipment === 'elytra') {
          this.parts.cape.visible = false;
          this.elytraGroup.visible = true;
        }
      },
      undefined,
      () => {
        this.capeTexture = null;
        this.hasCape = true;
        this.capeMat.map = null;
        this.capeMat.color.setHex(0x991b1b);
        this.updateElytraTexture();

        if (this.currentEquipment === 'cape') {
          this.parts.cape.visible = true;
        }
      }
    );
  }

  updateElytraTexture() {
    if (!this.elytraMat) return;
    if (this.capeTexture) {
      this.elytraMat.map = this.capeTexture;
      this.elytraMat.color.setHex(0xffffff);
    } else {
      this.elytraMat.map = this.createDefaultElytraTexture();
      this.elytraMat.color.setHex(0xffffff);
    }
    this.elytraMat.needsUpdate = true;
  }

  removeCape() {
    this.hasCape = false;
    this.capeTexture = null;
    if (this.parts.cape) {
      this.parts.cape.visible = false;
    }
    this.updateElytraTexture();
  }

  setEquipment(type) {
    this.currentEquipment = type; // 'cape' | 'elytra' | 'none'
    if (type === 'cape') {
      if (this.parts.cape) this.parts.cape.visible = Boolean(this.hasCape);
      if (this.elytraGroup) this.elytraGroup.visible = false;
    } else if (type === 'elytra') {
      if (this.parts.cape) this.parts.cape.visible = false;
      if (this.elytraGroup) {
        this.elytraGroup.visible = true;
        this.updateElytraTexture();
      }
    } else {
      if (this.parts.cape) this.parts.cape.visible = false;
      if (this.elytraGroup) this.elytraGroup.visible = false;
    }
  }

  flipView() {
    if (this.viewMode === 'front') {
      this.rotY = Math.PI; // Face backwards to inspect cape or elytra wings
      this.viewMode = 'back';
    } else {
      this.rotY = 0.4;
      this.viewMode = 'front';
    }
  }

  applySkinTexture(texture) {
    this.skinTexture = texture;
    const mat = new THREE.MeshLambertMaterial({
      map: texture,
      roughness: 0.8
    });

    ['head', 'torso', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg'].forEach((partKey) => {
      if (this.parts[partKey]) {
        this.parts[partKey].material = mat;
      }
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    this.animTime += 0.035;

    // Slow idle rotation when not dragging
    if (!this.isDragging) {
      this.rotY += 0.005;
    }

    this.playerGroup.rotation.y = this.rotY;

    // Arm and head breathing sway
    if (this.parts.rightArm && this.parts.leftArm) {
      this.parts.rightArm.rotation.x = Math.sin(this.animTime) * 0.05;
      this.parts.leftArm.rotation.x = -Math.sin(this.animTime) * 0.05;
      this.parts.head.position.y = 1.2 + Math.sin(this.animTime) * 0.015;
    }

    // Dynamic 3D Cape wave animation
    if (this.capePivot && this.parts.cape && this.parts.cape.visible) {
      this.capePivot.rotation.x = 0.16 + Math.sin(this.animTime * 1.6) * 0.08;
    }

    // Dynamic 3D Elytra wings flutter / breathing animation
    if (this.elytraGroup && this.elytraGroup.visible && this.leftWing && this.rightWing) {
      const flutter = Math.sin(this.animTime * 2.0) * 0.04;
      this.leftWing.rotation.z = -0.18 + flutter;
      this.rightWing.rotation.z = 0.18 - flutter;
      this.leftWing.rotation.x = 0.28 + Math.cos(this.animTime * 1.8) * 0.03;
      this.rightWing.rotation.x = 0.28 + Math.cos(this.animTime * 1.8) * 0.03;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.SkinViewer = SkinViewer;
