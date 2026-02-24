const http = require('http');
const fs = require('fs');
const path = require('path');

const port = 8080;
const dashboardPath = path.join(__dirname, 'dashboard.html');
const dashboardContent = fs.readFileSync(dashboardPath, 'utf-8');

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/' || req.url === '/dashboard.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(dashboardContent);
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  }
});

server.listen(port, () => {
  console.log('\n========================================');
  console.log('  Dashboard Server Started!');
  console.log('  http://localhost:' + port);
  console.log('========================================\n');

  // Auto-open in browser
  const open = require('child_process').exec;
  if (process.platform === 'win32') {
    open('start http://localhost:' + port);
  } else if (process.platform === 'darwin') {
    open('open http://localhost:' + port);
  } else {
    open('xdg-open http://localhost:' + port);
  }
});
