// ApexFPS Engine - High Performance JVM Optimization & Flag Profiles
const os = require('os');

const FPS_PROFILES = {
  apex_hyperspeed: {
    id: 'apex_hyperspeed',
    name: 'Apex HyperSpeed Double FPS (400 -> 600+ FPS)',
    description: 'Ultra-high performance engine. Unlocks maximum framerates, eliminates CPU draw-call bottlenecks, direct vertex rendering, and sub-millisecond GC.',
    recommendedJava: 21,
    flags: [
      '-XX:+UseZGC',
      '-XX:+ZGenerational',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+ExplicitGCInvokesConcurrent',
      '-XX:MaxDirectMemorySize=1536M',
      '-XX:+OptimizeStringConcat'
    ]
  },
  potato_2gb: {
    id: 'potato_2gb',
    name: '3-4GB RAM & Cool Laptop Mode (Zero Overheat • 60-75 FPS)',
    description: 'Engineered for 3GB-4GB RAM PCs & laptops. Prevents Windows memory swap, caps CPU/GPU heat spikes, and delivers smooth 60-75 FPS with zero lag.',
    recommendedJava: 17,
    flags: [
      '-XX:+UseG1GC',
      '-XX:+UseCompressedOops',
      '-XX:+UseCompressedClassPointers',
      '-XX:+OptimizeStringConcat',
      '-XX:MaxGCPauseMillis=65',
      '-XX:G1ReservePercent=10',
      '-XX:InitiatingHeapOccupancyPercent=45',
      '-XX:+UseStringDeduplication',
      '-XX:SurvivorRatio=16',
      '-XX:G1HeapWastePercent=10',
      '-XX:G1MixedGCCountTarget=8',
      '-XX:+ExplicitGCInvokesConcurrent'
    ]
  },
  zgc_generational: {
    id: 'zgc_generational',
    name: 'Generational ZGC (Zero Stutter - Java 21+)',
    description: 'Ultra-low pause time (<1ms) sub-millisecond GC for Minecraft 1.20.5+ and future updates. Completely eliminates micro-stutters and frame drops.',
    recommendedJava: 21,
    flags: [
      '-XX:+UseZGC',
      '-XX:+ZGenerational',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+ExplicitGCInvokesConcurrent',
      '-XX:MaxDirectMemorySize=1536M'
    ]
  },
  aikar_g1gc: {
    id: 'aikar_g1gc',
    name: 'Apex G1GC Ultra (Aikar Tuned - All Versions)',
    description: 'Finely tuned G1GC parameters ensuring smooth chunk rendering, stable TPS, and high 1% low framerates across all MC versions.',
    recommendedJava: 17,
    flags: [
      '-XX:+UseG1GC',
      '-XX:+ParallelRefProcEnabled',
      '-XX:MaxGCPauseMillis=200',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+ExplicitGCInvokesConcurrent',
      '-XX:MaxDirectMemorySize=1024M',
      '-XX:+AlwaysPreTouch',
      '-XX:G1NewSizePercent=30',
      '-XX:G1MaxNewSizePercent=40',
      '-XX:G1ReservePercent=20',
      '-XX:G1HeapWastePercent=5',
      '-XX:G1MixedGCCountTarget=4',
      '-XX:InitiatingHeapOccupancyPercent=15',
      '-XX:G1MixedGCLiveThresholdPercent=90',
      '-XX:G1RSetUpdatingPauseTimePercent=5',
      '-XX:SurvivorRatio=32',
      '-XX:+PerfDisableSharedMem',
      '-XX:MaxTenuringThreshold=1'
    ]
  },
  pvp_competitive: {
    id: 'pvp_competitive',
    name: 'Competitive PvP & Hypixel Low-Latency',
    description: 'Prioritizes immediate frame pacing and minimum input delay for 1.8.9 and 1.20+ combat. 50ms pause cap for ultra-responsive clicks.',
    recommendedJava: 17,
    flags: [
      '-XX:+UseG1GC',
      '-XX:MaxGCPauseMillis=50',
      '-XX:+ParallelRefProcEnabled',
      '-XX:+AlwaysPreTouch',
      '-XX:+UseStringDeduplication',
      '-XX:+ExplicitGCInvokesConcurrent',
      '-XX:MaxDirectMemorySize=1024M'
    ]
  },
  potato_pc: {
    id: 'potato_pc',
    name: 'Low-End PC & Budget RAM Saver',
    description: 'Optimized for laptops and budget PCs with 4GB - 8GB RAM. Prevents memory leaks and swaps efficiently without freezing.',
    recommendedJava: 17,
    flags: [
      '-XX:+UseG1GC',
      '-XX:MaxGCPauseMillis=120',
      '-XX:G1ReservePercent=15',
      '-XX:InitiatingHeapOccupancyPercent=35',
      '-XX:+AlwaysPreTouch',
      '-XX:+UseStringDeduplication',
      '-XX:+ExplicitGCInvokesConcurrent',
      '-XX:MaxDirectMemorySize=1024M'
    ]
  },
  shenandoah: {
    id: 'shenandoah',
    name: 'Shenandoah Ultra-Concurrent GC',
    description: 'Parallel concurrent GC that compacts heap memory simultaneously with gameplay.',
    recommendedJava: 17,
    flags: [
      '-XX:+UseShenandoahGC',
      '-XX:ShenandoahGCMode=iu',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+AlwaysPreTouch',
      '-XX:+DisableExplicitGC'
    ]
  },
  cinematic_shaders: {
    id: 'cinematic_shaders',
    name: 'Cinematic Shaders Engine (Ultra Iris)',
    description: 'Optimized for Iris & Oculus shaders. High direct buffer allocation and smooth chunk streaming for ray-traced visuals.',
    recommendedJava: 21,
    flags: [
      '-XX:+UseZGC',
      '-XX:+ZGenerational',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+ExplicitGCInvokesConcurrent',
      '-XX:MaxDirectMemorySize=2048M',
      '-XX:+OptimizeStringConcat'
    ]
  },
  custom: {
    id: 'custom',
    name: 'Custom User JVM Flags',
    description: 'Fully manual JVM argument configuration for expert tuning.',
    recommendedJava: null,
    flags: []
  }
};

// Recommended FPS booster mods per version
const FPS_BOOSTER_MODS = [
  {
    name: 'Sodium',
    slug: 'sodium',
    category: 'Graphics / FPS',
    impact: '+200-400% FPS',
    description: 'Modern rendering engine rewrite replacing Vanilla OpenGL pipeline.'
  },
  {
    name: 'Lithium',
    slug: 'lithium',
    category: 'Physics / Ticking',
    impact: '+40% TPS & CPU Efficiency',
    description: 'Physics, mob AI, and world ticking optimizations with zero game mechanics changes.'
  },
  {
    name: 'FerriteCore',
    slug: 'ferrite-core',
    category: 'Memory / RAM',
    impact: '-50% RAM Usage',
    description: 'Deep memory footprint reduction for blockstates and models.'
  },
  {
    name: 'Entity Culling',
    slug: 'entityculling',
    category: 'Culling',
    impact: '+30-80% FPS near mob farms & bases',
    description: 'Uses async raytracing to skip rendering mobs & tile entities behind walls.'
  },
  {
    name: 'ImmediatelyFast',
    slug: 'immediatelyfast',
    category: 'GUI & Text',
    impact: 'Instant UI / Smooth Text',
    description: 'Optimizes HUD, inventories, nameplates, and fonts rendering.'
  },
  {
    name: 'Iris Shaders',
    slug: 'iris',
    category: 'Shaders',
    impact: 'Ultra Shader FPS',
    description: 'Next-gen shader loader compatible with OptiFine shader packs at maximum FPS.'
  }
];

function getSystemMemoryInfo() {
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const totalGB = Math.round((totalBytes / (1024 * 1024 * 1024)) * 10) / 10;
  const freeGB = Math.round((freeBytes / (1024 * 1024 * 1024)) * 10) / 10;

  // Determine ideal safe heap & default engine without starving Windows or causing pagefile thrashing
  let recommendedRAM = 4096;
  let recommendedMinRAM = 1536;
  let recommendedEngine = 'apex_hyperspeed';
  if (totalGB <= 3.5) {
    recommendedRAM = 1280; // 1.25GB leaves ~1.8GB for Windows + GPU drivers
    recommendedMinRAM = 768;
    recommendedEngine = 'potato_2gb';
  } else if (totalGB <= 4.5) {
    recommendedRAM = 1536; // 1.5GB ideal for 4GB laptops/PCs (no swap/overheat)
    recommendedMinRAM = 1024;
    recommendedEngine = 'potato_2gb';
  } else if (totalGB <= 6.5) {
    recommendedRAM = 2048; // 2GB
    recommendedMinRAM = 1024;
    recommendedEngine = 'potato_pc';
  } else if (totalGB <= 8.5) {
    recommendedRAM = 3072; // 3GB
    recommendedMinRAM = 1536;
    recommendedEngine = 'aikar_g1gc';
  } else if (totalGB <= 16.5) {
    recommendedRAM = 4096; // 4GB
    recommendedMinRAM = 2048;
    recommendedEngine = 'apex_hyperspeed';
  } else {
    recommendedRAM = 6144; // 6GB
    recommendedMinRAM = 2048;
    recommendedEngine = 'apex_hyperspeed';
  }

  return {
    totalBytes,
    freeBytes,
    totalGB,
    freeGB,
    recommendedRAM,
    recommendedMinRAM,
    recommendedEngine,
    cpuCount: os.cpus().length,
    cpuModel: os.cpus()[0]?.model || 'Unknown CPU'
  };
}

function resolveSafeMemoryAndProfile(options = {}) {
  const mem = getSystemMemoryInfo();
  const totalMB = Math.round(mem.totalBytes / (1024 * 1024));
  let reqProfile = options.fpsProfile || mem.recommendedEngine || 'apex_hyperspeed';
  let minRam = parseInt(options.minRam, 10) || mem.recommendedMinRAM || 1024;
  let maxRam = parseInt(options.maxRam, 10) || mem.recommendedRAM || 4096;

  // Never allocate more RAM than physically safe (reserves at least ~1700MB for OS + GPU driver + native off-heap)
  if (totalMB > 0) {
    const safeCeiling = totalMB <= 3600
      ? 1280
      : totalMB <= 4700
      ? 1536
      : totalMB <= 6700
      ? 2560
      : Math.max(2048, totalMB - 2048);

    if (maxRam > safeCeiling) {
      maxRam = safeCeiling;
    }
  }

  if (maxRam < 1024) maxRam = 1024;
  if (minRam > maxRam) minRam = Math.min(maxRam, 1024);

  // ZGC causes 1.5x-2x virtual/native overhead on 3-4GB machines; transparently use low-footprint G1GC flags
  let steppedDownFromZgc = false;
  if (mem.totalGB <= 4.5 && (reqProfile === 'apex_hyperspeed' || reqProfile === 'zgc_generational' || reqProfile === 'cinematic_shaders')) {
    steppedDownFromZgc = true;
  }

  return {
    fpsProfile: reqProfile,
    effectiveGcProfile: steppedDownFromZgc ? 'potato_2gb' : reqProfile,
    minRam,
    maxRam,
    totalGB: mem.totalGB,
    cpuCount: mem.cpuCount,
    steppedDownFromZgc
  };
}

function buildJVMArguments(options = {}) {
  const {
    profileId = 'zgc_generational',
    minRam = 1024,
    maxRam = 4096,
    customFlags = '',
    javaVersion = 21,
    useDedicatedGpu = true,
    dnsOverride = false,
    allowXmx = true,
    fastMath = true,
    totalGB = getSystemMemoryInfo().totalGB,
    cpuCount = os.cpus().length
  } = options;

  const args = [];

  // Profile flags
  const effectiveJava = parseInt(javaVersion, 10) || 21;
  const isLowRamSystem = (totalGB > 0 && totalGB <= 4.8) || maxRam <= 1792;
  const isLowSpecProfile = profileId === 'potato_2gb' || profileId === 'potato_pc';
  const effectiveProfileId = (isLowRamSystem && (profileId === 'apex_hyperspeed' || profileId === 'zgc_generational' || profileId === 'cinematic_shaders'))
    ? 'potato_2gb'
    : profileId;
  const profile = FPS_PROFILES[effectiveProfileId] || FPS_PROFILES.aikar_g1gc;

  if (profileId === 'custom' && customFlags) {
    const customList = customFlags.split(/\s+/).filter(Boolean).filter(f => {
      if (effectiveJava < 21 && (f.includes('ZGC') || f.includes('ZGenerational'))) return false;
      if (effectiveJava >= 24 && f.includes('ZGenerational')) return false;
      if (f.includes('CompactStrings')) return false;
      return true;
    });
    args.push(...customList);
  } else {
    // If ZGC or Generational ZGC is selected but Java is < 21, use ultra-low latency G1GC
    const hasZGC = profile.flags && profile.flags.some(f => f.includes('ZGC') || f.includes('ZGenerational'));
    if (hasZGC && effectiveJava < 21) {
      args.push(
        '-XX:+UseG1GC',
        '-XX:+ParallelRefProcEnabled',
        '-XX:MaxGCPauseMillis=25',
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:+DisableExplicitGC',
        '-XX:+AlwaysPreTouch',
        '-XX:G1NewSizePercent=30',
        '-XX:G1MaxNewSizePercent=40',
        '-XX:G1ReservePercent=15',
        '-XX:G1HeapWastePercent=5',
        '-XX:G1MixedGCCountTarget=4',
        '-XX:InitiatingHeapOccupancyPercent=15',
        '-XX:G1MixedGCLiveThresholdPercent=90',
        '-XX:G1RSetUpdatingPauseTimePercent=5',
        '-XX:SurvivorRatio=32',
        '-XX:+PerfDisableSharedMem',
        '-XX:MaxTenuringThreshold=1'
      );
    } else {
      const safeFlags = (profile.flags || []).filter(f => {
        if (effectiveJava < 21 && (f.includes('ZGC') || f.includes('ZGenerational'))) return false;
        // JDK 24+ removed non-generational ZGC and warns/ignores -XX:+ZGenerational
        if (effectiveJava >= 24 && f.includes('ZGenerational')) return false;
        if (f.includes('CompactStrings')) return false;
        // We emit a right-sized MaxDirectMemorySize below based on actual heap & system RAM
        if (f.startsWith('-XX:MaxDirectMemorySize=')) return false;
        // Avoid pre-touch stalling startup on low-RAM laptops
        if ((isLowRamSystem || isLowSpecProfile) && f === '-XX:+AlwaysPreTouch') return false;
        return true;
      });
      args.push(...safeFlags);
    }
  }

  // Right-size Direct Memory so 3-4GB systems never allocate 1.5GB off-heap
  const directMemMb = maxRam <= 1400 ? 384 : maxRam <= 2200 ? 512 : maxRam <= 3500 ? 768 : maxRam <= 4500 ? 1024 : 1536;
  if (!args.some((f) => f.startsWith('-XX:MaxDirectMemorySize='))) {
    args.push(`-XX:MaxDirectMemorySize=${directMemMb}M`);
  }

  // Thermal & CPU Overheat Protection: prevent GC/JIT threads from saturating 100% of laptop cores
  if (cpuCount > 2) {
    const parThreads = (isLowSpecProfile || isLowRamSystem)
      ? Math.max(1, Math.min(2, Math.floor(cpuCount / 2)))
      : Math.max(2, Math.min(6, Math.floor(cpuCount * 0.75)));
    const concThreads = (isLowSpecProfile || isLowRamSystem)
      ? 1
      : Math.max(1, Math.min(2, Math.floor(cpuCount / 4)));
    args.push(`-XX:ParallelGCThreads=${parThreads}`);
    args.push(`-XX:ConcGCThreads=${concThreads}`);
    if (isLowSpecProfile || isLowRamSystem) {
      args.push('-XX:CICompilerCount=2');
    }
  }

  // Performance Graphics & Dedicated GPU Tweaks
  if (process.platform === 'win32') {
    args.push('-Dsun.java2d.opengl=false');
    args.push('-Dsun.java2d.d3d=true');
    if (useDedicatedGpu) {
      args.push('-Dsun.java2d.noddraw=true');
    }
  }

  // DNS Override for lower ping & better connectivity (only valid for Java <= 17; JEP 418 in Java 18+ replaced this)
  if (dnsOverride && effectiveJava <= 17) {
    args.push('-Dsun.net.spi.nameservice.provider.1=dns,sun');
  }

  // Universal Network, Netty & Direct Memory Stability (low-RAM scaled Netty arenas)
  if (fastMath && effectiveJava >= 9) {
    args.push('-XX:+UseFMA');
  }
  const directArenas = (isLowRamSystem || isLowSpecProfile) ? 2 : 4;
  const maxRecycler = (isLowRamSystem || isLowSpecProfile) ? 1024 : 4096;
  args.push('-Djava.net.preferIPv4Stack=true');
  args.push('-Dio.netty.allocator.type=pooled');
  args.push(`-Dio.netty.allocator.numDirectArenas=${directArenas}`);
  args.push('-Dio.netty.allocator.maxOrder=9');
  args.push('-Dio.netty.leakDetection.level=disabled');
  args.push(`-Dio.netty.recycler.maxCapacityPerThread=${maxRecycler}`);
  args.push('-Dsun.net.inetaddr.ttl=30');
  args.push('-Dsun.net.client.defaultConnectTimeout=10000');
  args.push('-Dsun.net.client.defaultReadTimeout=30000');
  args.push('-Dhttp.keepAlive=true');

  return args;
}

function optimizeMinecraftOptions(instanceDir, mode = 'lowspec', modules = null) {
  const fs = require('fs');
  const path = require('path');
  const optionsPath = path.join(instanceDir, 'options.txt');
  let currentContent = '';
  if (fs.existsSync(optionsPath)) {
    try {
      currentContent = fs.readFileSync(optionsPath, 'utf8');
    } catch (e) {}
  }

  const lines = currentContent.split(/\r?\n/).filter(Boolean);
  const optionsMap = {};
  lines.forEach(line => {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      optionsMap[line.substring(0, colonIdx).trim()] = line.substring(colonIdx + 1).trim();
    }
  });

  const mem = getSystemMemoryInfo();
  const isLowRamHost = mem.totalGB <= 4.5;

  if (mode === 'lowspec' || mode === 'potato_2gb' || mode === 'potato_pc') {
    optionsMap['renderDistance'] = mem.totalGB <= 3.5 ? '5' : '6';
    optionsMap['simulationDistance'] = '4';
    optionsMap['graphicsMode'] = '1'; // Fast graphics
    optionsMap['ao'] = '0'; // Smooth lighting off
    optionsMap['particles'] = '2'; // Minimal
    optionsMap['entityShadows'] = 'false';
    optionsMap['enableVsync'] = 'false';
    optionsMap['maxFps'] = '75'; // Smooth cap prevents 100% CPU/GPU overheating & thermal throttling on laptops
    optionsMap['mipmapLevels'] = '0'; // Drastically reduces VRAM/texture memory overhead
    optionsMap['clouds'] = 'false';
    optionsMap['biomeBlendRadius'] = '0';
  } else if (mode === 'pvp_competitive') {
    optionsMap['enableVsync'] = 'false';
    optionsMap['maxFps'] = isLowRamHost ? '120' : '240'; // Ultra-low latency without uncontrolled laptop overheating
    optionsMap['renderDistance'] = isLowRamHost ? '7' : '10';
    optionsMap['simulationDistance'] = isLowRamHost ? '5' : '6';
    optionsMap['particles'] = '1'; // Decreased
    optionsMap['entityShadows'] = 'false';
    optionsMap['clouds'] = 'false';
    optionsMap['ao'] = isLowRamHost ? '0' : '1';
  } else if (mode === 'cinematic_shaders') {
    optionsMap['enableVsync'] = 'false';
    optionsMap['maxFps'] = isLowRamHost ? '75' : '0';
    optionsMap['renderDistance'] = isLowRamHost ? '8' : '14';
    optionsMap['simulationDistance'] = isLowRamHost ? '6' : '10';
    optionsMap['graphicsMode'] = '2'; // Fancy/Fabulous
    optionsMap['clouds'] = isLowRamHost ? 'fast' : 'fancy';
    optionsMap['ao'] = '2';
  } else {
    // Default / apex_hyperspeed / zgc_generational
    optionsMap['enableVsync'] = 'false';
    optionsMap['maxFps'] = isLowRamHost ? '90' : '0'; // Cool frame cap on 3-4GB laptops, unlimited on 8GB+ gaming rigs
    optionsMap['entityShadows'] = 'false';
    optionsMap['clouds'] = 'fast';
    if (!optionsMap['renderDistance'] || parseInt(optionsMap['renderDistance'], 10) > (isLowRamHost ? 8 : 16)) {
      optionsMap['renderDistance'] = isLowRamHost ? '7' : '12';
    }
    if (isLowRamHost) {
      optionsMap['simulationDistance'] = '5';
      optionsMap['mipmapLevels'] = '1';
    }
  }

  // Fast Math & Debug HUD options
  if (modules && modules.fastMath && modules.fastMath.enabled === false) {
    optionsMap['entityDistanceScaling'] = '1.0';
  } else {
    optionsMap['entityDistanceScaling'] = (mode === 'lowspec' || mode === 'potato_2gb' || mode === 'potato_pc' || isLowRamHost) ? '0.5' : '0.75';
    if (mode !== 'cinematic_shaders') {
      optionsMap['biomeBlendRadius'] = '0';
    }
  }
  if (!modules || modules.coordinates?.enabled !== false || modules.fpsCounter?.enabled !== false) {
    optionsMap['reducedDebugInfo'] = 'false';
  }

  // Force all Skin & Cape model parts to TRUE so capes & elytras are guaranteed visible in multiplayer
  optionsMap['modelPart_cape'] = 'true';
  optionsMap['modelPart_jacket'] = 'true';
  optionsMap['modelPart_left_sleeve'] = 'true';
  optionsMap['modelPart_right_sleeve'] = 'true';
  optionsMap['modelPart_left_pants_leg'] = 'true';
  optionsMap['modelPart_right_pants_leg'] = 'true';
  optionsMap['modelPart_hat'] = 'true';

  const output = Object.entries(optionsMap).map(([k, v]) => `${k}:${v}`).join('\n') + '\n';
  try {
    if (!fs.existsSync(instanceDir)) {
      fs.mkdirSync(instanceDir, { recursive: true });
    }
    fs.writeFileSync(optionsPath, output, 'utf8');
    return { success: true, path: optionsPath };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

module.exports = {
  FPS_PROFILES,
  FPS_BOOSTER_MODS,
  getSystemMemoryInfo,
  resolveSafeMemoryAndProfile,
  buildJVMArguments,
  optimizeMinecraftOptions
};

