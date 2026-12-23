// Dynamic 3D Minecraft Voxel World Renderer using Three.js
// Provides an authentic Minecraft landscape background with day/night and dimensional themes

class VoxelWorld {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.cloudGroup = null;
    this.particles = null;
    this.currentTheme = 'voxel_lush';
    this.mouseX = 0;
    this.mouseY = 0;
    this.targetRotY = 0;
    this.targetRotX = 0;

    this.init();
  }

  init() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Three.js Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x78a7ff, 0.015);

    // Camera
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    this.camera.position.set(0, 5, 14);
    this.camera.lookAt(0, 2, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = false; // lightweight performance

    // Lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff5d6, 1.2);
    this.dirLight.position.set(20, 40, 20);
    this.scene.add(this.dirLight);

    // Build Voxel Terrain & Environment
    this.buildTerrain();
    this.buildClouds();
    this.buildParticles();

    // Resize listener
    window.addEventListener('resize', () => this.onResize());

    // Mouse parallax
    window.addEventListener('mousemove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    // Start render loop
    this.animate();
  }

  onResize() {
    if (!this.renderer || !this.camera) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  buildTerrain() {
    this.terrainGroup = new THREE.Group();

    // Palette textures using canvas procedural textures for zero external asset dependencies
    const grassTopTexture = this.createNoiseTexture('#5b8c32', '#4c7827');
    const dirtSideTexture = this.createNoiseTexture('#866043', '#573d26');
    const stoneTexture = this.createNoiseTexture('#7d7d7d', '#575757');

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    // Materials
    this.grassMat = new THREE.MeshLambertMaterial({
      map: dirtSideTexture,
      roughness: 0.9
    });
    this.stoneMat = new THREE.MeshLambertMaterial({
      map: stoneTexture,
      roughness: 0.95
    });

    // Voxel heightmap generation
    const gridSize = 24;
    const halfGrid = gridSize / 2;

    const instancedGrass = new THREE.InstancedMesh(boxGeo, this.grassMat, gridSize * gridSize);
    const matrix = new THREE.Matrix4();
    let index = 0;

    for (let x = -halfGrid; x < halfGrid; x++) {
      for (let z = -halfGrid; z < halfGrid; z++) {
        // Natural rolling hills using sine waves
        const heightVal = Math.round(Math.sin(x * 0.25) * Math.cos(z * 0.25) * 1.8 + Math.sin((x + z) * 0.15) * 1.2);
        
        matrix.setPosition(x, heightVal, z - 8);
        instancedGrass.setMatrixAt(index++, matrix);
      }
    }

    instancedGrass.instanceMatrix.needsUpdate = true;
    this.terrainGroup.add(instancedGrass);

    // Add iconic Minecraft voxel tree on the hill
    this.buildVoxelTree(this.terrainGroup, 4, 3, -8);
    this.buildVoxelTree(this.terrainGroup, -6, 2, -12);

    this.scene.add(this.terrainGroup);
  }

  buildVoxelTree(group, posX, posY, posZ) {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x664a2c });
    const leavesMat = new THREE.MeshLambertMaterial({ color: 0x367a21, transparent: true, opacity: 0.92 });

    // Trunk
    for (let y = 0; y < 4; y++) {
      const wood = new THREE.Mesh(boxGeo, woodMat);
      wood.position.set(posX, posY + y, posZ);
      group.add(wood);
    }

    // Leaves crown
    for (let lx = -2; lx <= 2; lx++) {
      for (let lz = -2; lz <= 2; lz++) {
        for (let ly = 3; ly <= 5; ly++) {
          if (Math.abs(lx) === 2 && Math.abs(lz) === 2 && ly === 5) continue;
          if (lx === 0 && lz === 0 && ly < 5) continue; // Trunk space

          const leaf = new THREE.Mesh(boxGeo, leavesMat);
          leaf.position.set(posX + lx, posY + ly, posZ + lz);
          group.add(leaf);
        }
      }
    }
  }

  buildClouds() {
    this.cloudGroup = new THREE.Group();
    const cloudGeo = new THREE.BoxGeometry(6, 1.2, 4);
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75
    });

    for (let i = 0; i < 18; i++) {
      const cloud = new THREE.Mesh(cloudGeo, this.cloudMat);
      cloud.position.set((Math.random() - 0.5) * 60, 12 + Math.random() * 4, -30 + Math.random() * 35);
      cloud.scale.set(1 + Math.random() * 1.5, 1, 1 + Math.random() * 1.2);
      this.cloudGroup.add(cloud);
    }

    this.scene.add(this.cloudGroup);
  }

  buildParticles() {
    const particleCount = 75;
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 24;
      positions[i + 1] = Math.random() * 10;
      positions[i + 2] = (Math.random() - 0.5) * 20;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.particleMat = new THREE.PointsMaterial({
      color: 0xa8ff54,
      size: 0.18,
      transparent: true,
      opacity: 0.7
    });

    this.particles = new THREE.Points(geom, this.particleMat);
    this.scene.add(this.particles);
  }

  createNoiseTexture(color1, color2) {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = color1;
    ctx.fillRect(0, 0, 16, 16);

    ctx.fillStyle = color2;
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 16; y++) {
        if (Math.random() > 0.6) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    return texture;
  }

  setTheme(themeName) {
    this.currentTheme = themeName;

    if (themeName === 'voxel_lush') {
      this.scene.fog.color.setHex(0x78a7ff);
      this.renderer.setClearColor(0x78a7ff, 1);
      this.dirLight.color.setHex(0xfff5d6);
      this.dirLight.intensity = 1.2;
      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 0.85;
      if (this.particleMat) this.particleMat.color.setHex(0xa8ff54);
    } else if (themeName === 'voxel_night') {
      this.scene.fog.color.setHex(0x060d1a);
      this.renderer.setClearColor(0x060d1a, 1);
      this.dirLight.color.setHex(0x4272c7);
      this.dirLight.intensity = 0.6;
      this.ambientLight.color.setHex(0x192b4d);
      this.ambientLight.intensity = 0.5;
      if (this.particleMat) this.particleMat.color.setHex(0x52c9ff);
    } else if (themeName === 'voxel_nether') {
      this.scene.fog.color.setHex(0x2d0707);
      this.renderer.setClearColor(0x2d0707, 1);
      this.dirLight.color.setHex(0xff4514);
      this.dirLight.intensity = 1.0;
      this.ambientLight.color.setHex(0x571408);
      this.ambientLight.intensity = 0.7;
      if (this.particleMat) this.particleMat.color.setHex(0xff7733);
    } else if (themeName === 'voxel_end') {
      this.scene.fog.color.setHex(0x0b0714);
      this.renderer.setClearColor(0x0b0714, 1);
      this.dirLight.color.setHex(0xb268ff);
      this.dirLight.intensity = 0.8;
      this.ambientLight.color.setHex(0x25143d);
      this.ambientLight.intensity = 0.6;
      if (this.particleMat) this.particleMat.color.setHex(0xd084ff);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    // Slow drifting clouds
    if (this.cloudGroup) {
      this.cloudGroup.children.forEach((c) => {
        c.position.x += 0.008;
        if (c.position.x > 35) {
          c.position.x = -35;
        }
      });
    }

    // Floating particles
    if (this.particles) {
      const pos = this.particles.geometry.attributes.position.array;
      for (let i = 1; i < pos.length; i += 3) {
        pos[i] += 0.015;
        if (pos[i] > 12) pos[i] = 0;
      }
      this.particles.geometry.attributes.position.needsUpdate = true;
    }

    // Smooth subtle camera sway with mouse
    this.targetRotY = this.mouseX * 0.12;
    this.targetRotX = this.mouseY * 0.06;

    this.camera.position.x += (Math.sin(this.targetRotY) * 3 - this.camera.position.x) * 0.03;
    this.camera.position.y += (5 + this.targetRotX * 2 - this.camera.position.y) * 0.03;
    this.camera.lookAt(0, 2, 0);

    this.renderer.render(this.scene, this.camera);
  }
}

window.VoxelWorld = VoxelWorld;
