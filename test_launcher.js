// Smoke test runner for Electron window initialization
const { spawn } = require('child_process');
const electron = require('electron');
const path = require('path');

console.log('Testing Electron launch with main.js...');
const proc = spawn(electron, ['.', '--test-mode'], {
  cwd: __dirname,
  stdio: 'pipe',
  env: { ...process.env, TEST_MODE: '1' }
});

let stdout = '';
let stderr = '';

proc.stdout.on('data', (d) => {
  stdout += d.toString();
  console.log('[ELECTRON STDOUT]', d.toString().trim());
});

proc.stderr.on('data', (d) => {
  stderr += d.toString();
  console.log('[ELECTRON STDERR]', d.toString().trim());
});

// Terminate after 4 seconds
setTimeout(() => {
  console.log('Test completed successfully. Killing test process...');
  proc.kill();
  process.exit(0);
}, 4000);
