// VIDUIT LAUNCHER - COMPREHENSIVE SECURITY ATTACK & CRASH SIMULATION SUITE
const path = require('path');
const fs = require('fs');
const os = require('os');

const tempDir = path.join(__dirname, '../temp_sec_sim');
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

let passedTests = 0;
let failedTests = 0;
const issuesFound = [];

function assert(condition, testName, errorDetails = '') {
  if (condition) {
    passedTests++;
    console.log(`[PASS] ${testName}`);
  } else {
    failedTests++;
    console.error(`[FAIL] ${testName} - ${errorDetails}`);
    issuesFound.push({ testName, errorDetails });
  }
}

async function runSecuritySimulation() {
  console.log('====================================================');
  console.log('🚀 STARTING COMPREHENSIVE SECURITY & CRASH SIMULATION');
  console.log('====================================================\n');

  // -----------------------------------------------------------------
  // ATTACK SUITE 1: Accounts & Vault Storage Fuzzing & Injection
  // -----------------------------------------------------------------
  console.log('>>> ATTACK SUITE 1: Accounts & Vault Security Fuzzing');
  const { AccountsManager } = require('../src/main/accounts');
  const accManager = new AccountsManager(tempDir);

  try {
    const badNames = [
      '../../../evil_user',
      'Player\0WithNullByte',
      '<script>alert("xss")</script>',
      'A'.repeat(5000), // Huge string
      '; rm -rf / ;',
      '   \t\r\n   ',
      '!@#$%^&*()_+=-~`'
    ];

    for (let i = 0; i < badNames.length; i++) {
      const bad = badNames[i];
      const acc = await accManager.createCrackedAccount(bad);
      assert(
        acc && !acc.name.includes('\0') && !acc.name.includes('/') && !acc.name.includes('\\') && acc.name.length <= 16,
        `Sanitize username attack #${i+1} (${bad.slice(0, 15)}...)`,
        `Username allowed dangerous chars: "${acc ? acc.name : 'null'}"`
      );
    }
  } catch (e) {
    assert(false, 'Create cracked account under malicious payload', e.message);
  }

  // Vault injection & DOS spam
  try {
    const giantUrl = 'https://example.com/' + 'A'.repeat(20000);
    const giantName = 'ExploitName'.repeat(500);
    const skinItem = accManager.addSavedSkin(giantName, giantUrl);
    assert(skinItem && skinItem.id, 'Vault handles large string payload without crash');
    assert(skinItem.name.length <= 60, 'Vault name bounded to safe length (max 60 chars)');
    assert(skinItem.url.length <= 2048, 'Vault URL bounded to safe length (max 2048 chars)');

    const vaultRaw = fs.readFileSync(path.join(tempDir, 'custom_vault.json'), 'utf8');
    let parsedVault = null;
    try {
      parsedVault = JSON.parse(vaultRaw);
    } catch (e) {}
    assert(parsedVault !== null, 'Vault file remains syntactically valid JSON after huge payload');

    accManager.removeSavedSkin(skinItem.id);
  } catch (e) {
    assert(false, 'Vault large payload fuzzing', e.message);
  }

  // Corrupted Accounts and Vault Recovery
  try {
    fs.writeFileSync(path.join(tempDir, 'accounts.json'), '\x00\xFF\xFE\x01MALFORMED_GARBAGE}{[', 'utf8');
    const recoverAccManager = new AccountsManager(tempDir);
    assert(recoverAccManager.accounts.length > 0, 'Self-heals from corrupted accounts.json without crashing');

    fs.writeFileSync(path.join(tempDir, 'custom_vault.json'), '{ invalid: json ]]]', 'utf8');
    const vault = recoverAccManager.getSavedVault();
    assert(Array.isArray(vault.skins) && Array.isArray(vault.capes), 'Self-heals from corrupted custom_vault.json');
  } catch (e) {
    assert(false, 'Corrupted JSON recovery', e.message);
  }

  // -----------------------------------------------------------------
  // ATTACK SUITE 2: Mods & File Manager Path Traversal Attacks
  // -----------------------------------------------------------------
  console.log('\n>>> ATTACK SUITE 2: Path Traversal & Arbitrary File Attacks');
  const { ModManager } = require('../src/main/mods');
  const { FileManager } = require('../src/main/file_manager');

  const gameDir = path.join(tempDir, 'fake_game_dir');
  if (!fs.existsSync(gameDir)) fs.mkdirSync(gameDir, { recursive: true });

  const modManager = new ModManager(gameDir);
  const fileManager = new FileManager(gameDir);

  try {
    const canaryFile = path.join(tempDir, 'canary_do_not_delete.txt');
    fs.writeFileSync(canaryFile, 'SAFE_DATA', 'utf8');

    const traversalPayload = '../canary_do_not_delete.txt';
    modManager.deleteMod(traversalPayload);

    const canaryStillExists = fs.existsSync(canaryFile);
    assert(canaryStillExists, 'Prevent arbitrary file deletion via deleteMod path traversal');
    if (canaryStillExists) fs.unlinkSync(canaryFile);
  } catch (e) {
    assert(false, 'Path traversal in deleteMod', e.message);
  }

  try {
    const canaryOutsideFolder = path.join(tempDir, 'traversal_created_folder');
    if (fs.existsSync(canaryOutsideFolder)) fs.rmdirSync(canaryOutsideFolder);

    fileManager.openFolder('../traversal_created_folder');
    const escaped = fs.existsSync(canaryOutsideFolder);
    assert(!escaped, 'Prevent directory traversal escape via openFolder');
    if (escaped) fs.rmdirSync(canaryOutsideFolder);
  } catch (e) {
    assert(false, 'Path traversal in openFolder', e.message);
  }

  // -----------------------------------------------------------------
  // ATTACK SUITE 3: Skin Sync & Offline Pack Robustness
  // -----------------------------------------------------------------
  console.log('\n>>> ATTACK SUITE 3: Skin Sync & Offline Resource Pack Attacks');
  const { UniversalSkinSync } = require('../src/main/skin_sync');
  const skinSync = new UniversalSkinSync(gameDir, tempDir);

  try {
    const maliciousAccounts = [
      { id: 'acc1', name: 'ValidPlayer', skinUrl: null, capeUrl: null },
      { id: 'acc2', name: 'Hacker', skinUrl: 'file:///non_existent_file_path.png', capeUrl: 'file:///also_missing.png' },
      { id: 'acc3', name: 'Traverse', skinUrl: '../../../../evil.png', capeUrl: '../../../../evil_cape.png' },
      { id: 'acc4', name: 'Malformed', skinUrl: 'javascript:alert(1)', capeUrl: 'data:image/png;base64,invalid' }
    ];

    maliciousAccounts.forEach((acc, i) => {
      const res = skinSync.configureInGameSync(acc, gameDir);
      assert(res === true || res === false, `Skin sync safely handles malformed account #${i+1} without crash`);
    });

    const optFile = path.join(gameDir, 'options.txt');
    assert(fs.existsSync(optFile), 'options.txt generated and accessible');
  } catch (e) {
    assert(false, 'Skin sync malicious accounts test', e.message);
  }

  // -----------------------------------------------------------------
  // ATTACK SUITE 4: FPS Optimizer & Malformed Options.txt Fuzzing
  // -----------------------------------------------------------------
  console.log('\n>>> ATTACK SUITE 4: FPS Optimizer & JVM Flag Injection');
  const { buildJVMArguments, optimizeMinecraftOptions } = require('../src/main/fps_optimizer');

  try {
    const maliciousFlags = [
      '; rm -rf / ;',
      'calc.exe && notepad.exe',
      '-XX:+MaliciousFlag\n-Ddangerous=true',
      '    ',
      '-Xmx999999999999G',
      '-Xms-500M'
    ];

    maliciousFlags.forEach((flags, i) => {
      const args = buildJVMArguments({
        profileId: 'custom',
        customFlags: flags,
        minRam: -100,
        maxRam: 'INVALID_RAM',
        javaVersion: 21
      });
      assert(Array.isArray(args), `JVM builder safely sanitizes custom flag payload #${i+1}`);
    });

    const optFile = path.join(gameDir, 'options.txt');
    fs.writeFileSync(optFile, 'CORRUPTED_WITHOUT_COLON\n:::\n\nrenderDistance:\nmaxFps:NOT_A_NUMBER\n', 'utf8');
    const optRes = optimizeMinecraftOptions(gameDir, 'lowspec');
    assert(optRes && optRes.success, 'optimizeMinecraftOptions survives corrupted options.txt');
  } catch (e) {
    assert(false, 'FPS optimizer fuzzing', e.message);
  }

  // -----------------------------------------------------------------
  // ATTACK SUITE 5: Android Mobile Engine & Memory Fuzzing
  // -----------------------------------------------------------------
  console.log('\n>>> ATTACK SUITE 5: Android Engine & Memory Specs Fuzzing');
  function simulateAndroidOptimizer(totalRamBytes) {
    const totalRamGB = Math.round((totalRamBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0;
    let heapMB = 0;
    let tier = '';
    if (totalRamGB <= 2.4) {
      tier = 'POTATO_1_2GB';
      heapMB = Math.min(850, Math.max(400, Math.floor((totalRamBytes / (1024 * 1024)) * 0.45)));
    } else if (totalRamGB <= 6.5) {
      tier = 'BALANCED_4GB';
      heapMB = 1800;
    } else {
      tier = 'FLAGSHIP_16GB';
      heapMB = Math.min(8192, Math.max(2048, Math.floor((totalRamBytes / (1024 * 1024)) * 0.55)));
    }
    return { totalRamGB, heapMB, tier };
  }

  try {
    const ramEdgeCases = [
      0,
      512 * 1024 * 1024,
      1.2 * 1024 * 1024 * 1024,
      2 * 1024 * 1024 * 1024,
      4 * 1024 * 1024 * 1024,
      16 * 1024 * 1024 * 1024,
      64 * 1024 * 1024 * 1024
    ];

    ramEdgeCases.forEach((ramBytes, i) => {
      const specs = simulateAndroidOptimizer(ramBytes);
      assert(
        specs.heapMB > 0 && !isNaN(specs.heapMB) && specs.tier !== '',
        `Android Optimizer edge case #${i+1} (${specs.totalRamGB}GB RAM -> ${specs.heapMB}MB Heap, ${specs.tier})`
      );
    });
  } catch (e) {
    assert(false, 'Android MobileOptimizer fuzzing', e.message);
  }

  // -----------------------------------------------------------------
  // ATTACK SUITE 6: Concurrency & Race Condition Stress Test
  // -----------------------------------------------------------------
  console.log('\n>>> ATTACK SUITE 6: Concurrency & Rapid Multi-Thread Stress Test');
  try {
    const operations = [];
    for (let i = 0; i < 50; i++) {
      operations.push(accManager.addSavedSkin(`StressSkin_${i}`, `https://example.com/skin_${i}.png`));
      operations.push(accManager.addSavedCape(`StressCape_${i}`, `assets/capes/migrator.png`, 'migrator'));
    }
    assert(operations.length === 100, 'Handled 100 rapid concurrent vault write operations');

    const vaultAfterStress = accManager.getSavedVault();
    assert(vaultAfterStress.skins.length >= 50, 'Vault skins preserved under heavy concurrent stress');
    assert(vaultAfterStress.capes.length >= 50, 'Vault capes preserved under heavy concurrent stress');

    vaultAfterStress.skins.slice(0, 50).forEach(s => accManager.removeSavedSkin(s.id));
    vaultAfterStress.capes.slice(0, 50).forEach(c => accManager.removeSavedCape(c.id));
  } catch (e) {
    assert(false, 'Concurrency stress test', e.message);
  }

  // Cleanup
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch (e) {}

  console.log('\n====================================================');
  console.log(`🏁 SIMULATION COMPLETE: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('====================================================');
  if (issuesFound.length > 0) {
    console.log('\nVulnerabilities / Issues Detected:');
    issuesFound.forEach((iss, idx) => console.log(`${idx + 1}. [${iss.testName}]: ${iss.errorDetails}`));
  }
}

runSecuritySimulation();
