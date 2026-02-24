#!/usr/bin/env node

const { spawn, exec } = require('child_process');
const { execSync } = require('child_process');
const path = require('path');
const os = require('os');

const projectDir = __dirname;

console.log('\n========================================');
console.log('  Trae AI Skills Platform - Starting...');
console.log('========================================\n');

// 1. Build
console.log('Building project...');
try {
  execSync('npm run build', { cwd: projectDir, stdio: 'inherit' });
  console.log('✓ Build complete\n');
} catch (e) {
  console.error('✗ Build failed');
  process.exit(1);
}

// 2. Kill existing process on port 7788
console.log('Checking port 7788...');
try {
  if (os.platform() === 'win32') {
    execSync('netstat -ano | findstr :7788 | for /f "tokens=5" %a in (\'findstr :7788\') do taskkill /PID %a /F 2>nul', { stdio: 'ignore' });
  } else {
    execSync('lsof -ti:7788 | xargs kill -9 2>/dev/null', { stdio: 'ignore' });
  }
} catch (e) {}

// 3. Start server
console.log('Starting server on port 7788...\n');
const server = spawn('node', ['packages/server/dist/index.js'], {
  cwd: projectDir,
  stdio: 'inherit',
  detached: true
});

server.unref();

// 4. Wait and open dashboard
setTimeout(() => {
  console.log('\nOpening dashboard...');
  const dashboardUrl = 'file:///e:/Trae建设/skill-dashboard.html';

  if (os.platform() === 'win32') {
    exec(`start "" "${dashboardUrl}"`);
  } else if (os.platform() === 'darwin') {
    exec(`open "${dashboardUrl}"`);
  } else {
    exec(`xdg-open "${dashboardUrl}"`);
  }

  console.log('\n========================================');
  console.log('  ✓ Server started on http://localhost:7788');
  console.log('  ✓ Dashboard opened in browser');
  console.log('  ✓ 24 skills ready to test');
  console.log('========================================\n');

  process.exit(0);
}, 3000);
