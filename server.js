const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = Number(process.env.DASHBOARD_PORT || 8888);
const API_URL = String(process.env.API_URL || 'http://localhost:7788');
const API_AUTH_TOKEN = String(process.env.API_AUTH_TOKEN || process.env.SERVER_AUTH_TOKEN || '');

// Path definitions
const dashboardPath = path.join(__dirname, 'dashboard.html');
const dataDir = path.join(__dirname, 'data');
const presetsDir = path.join(dataDir, 'presets');
const projectsDir = path.join(dataDir, 'projects');
const knowledgePath = path.join(dataDir, 'knowledge-base.json');
const learningDir = path.join(dataDir, 'learning-materials');

// Helper: read JSON file
function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (e) {
    return null;
  }
}

// Helper: write JSON file
function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

// Helper: read request body
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch (e) { resolve({}); }
    });
    req.on('error', reject);
  });
}

// Helper: send JSON response
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// Helper: serve HTML page
function servePage(res, filePath) {
  try {
    const html = fs.readFileSync(filePath, 'utf-8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Page not found' }));
  }
}

// ── Data API handlers ──────────────────────────────────────────────

// GET /data/presets?type=styles|lighting|shots
async function handlePresets(req, res, url) {
  const type = url.searchParams.get('type');
  const allowed = ['styles', 'lighting', 'shots'];
  if (!type || !allowed.includes(type)) {
    return sendJson(res, 400, { error: 'type must be styles, lighting, or shots' });
  }
  const data = readJson(path.join(presetsDir, `${type}.json`));
  if (data === null) return sendJson(res, 500, { error: 'Failed to read presets' });
  sendJson(res, 200, data);
}

// GET /data/projects — list all projects
async function handleProjectsList(req, res) {
  try {
    const entries = fs.readdirSync(projectsDir, { withFileTypes: true });
    const projects = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const projFile = path.join(projectsDir, entry.name, 'project.json');
        const proj = readJson(projFile);
        if (proj) projects.push(proj);
      }
    }
    sendJson(res, 200, projects);
  } catch (e) {
    sendJson(res, 500, { error: e.message });
  }
}

// POST /data/projects — create project
async function handleProjectCreate(req, res) {
  const body = await readBody(req);
  if (!body.id || !body.name) return sendJson(res, 400, { error: 'id and name required' });
  const projDir = path.join(projectsDir, body.id);
  if (fs.existsSync(projDir)) return sendJson(res, 409, { error: 'Project already exists' });
  fs.mkdirSync(projDir, { recursive: true });
  const project = { ...body, createdAt: new Date().toISOString() };
  writeJson(path.join(projDir, 'project.json'), project);
  writeJson(path.join(projDir, 'characters.json'), []);
  sendJson(res, 201, project);
}

// GET /data/projects/:id — get project
async function handleProjectGet(req, res, projectId) {
  const proj = readJson(path.join(projectsDir, projectId, 'project.json'));
  if (!proj) return sendJson(res, 404, { error: 'Project not found' });
  sendJson(res, 200, proj);
}

// PUT /data/projects/:id — update project
async function handleProjectUpdate(req, res, projectId) {
  const projFile = path.join(projectsDir, projectId, 'project.json');
  const existing = readJson(projFile);
  if (!existing) return sendJson(res, 404, { error: 'Project not found' });
  const body = await readBody(req);
  const updated = { ...existing, ...body, id: projectId, updatedAt: new Date().toISOString() };
  writeJson(projFile, updated);
  sendJson(res, 200, updated);
}

// DELETE /data/projects/:id — delete project
async function handleProjectDelete(req, res, projectId) {
  const projDir = path.join(projectsDir, projectId);
  if (!fs.existsSync(projDir)) return sendJson(res, 404, { error: 'Project not found' });
  fs.rmSync(projDir, { recursive: true });
  sendJson(res, 200, { ok: true });
}

// GET /data/projects/:id/characters
async function handleCharactersList(req, res, projectId) {
  const chars = readJson(path.join(projectsDir, projectId, 'characters.json'));
  if (chars === null) return sendJson(res, 404, { error: 'Project not found' });
  sendJson(res, 200, chars);
}

// POST /data/projects/:id/characters — add character
async function handleCharacterCreate(req, res, projectId) {
  const charsFile = path.join(projectsDir, projectId, 'characters.json');
  const chars = readJson(charsFile);
  if (chars === null) return sendJson(res, 404, { error: 'Project not found' });
  const body = await readBody(req);
  if (!body.id || !body.name) return sendJson(res, 400, { error: 'id and name required' });
  if (chars.find(c => c.id === body.id)) return sendJson(res, 409, { error: 'Character already exists' });
  chars.push(body);
  writeJson(charsFile, chars);
  sendJson(res, 201, body);
}

// PUT /data/projects/:id/characters/:charId — update character
async function handleCharacterUpdate(req, res, projectId, charId) {
  const charsFile = path.join(projectsDir, projectId, 'characters.json');
  const chars = readJson(charsFile);
  if (chars === null) return sendJson(res, 404, { error: 'Project not found' });
  const idx = chars.findIndex(c => c.id === charId);
  if (idx === -1) return sendJson(res, 404, { error: 'Character not found' });
  const body = await readBody(req);
  chars[idx] = { ...chars[idx], ...body, id: charId };
  writeJson(charsFile, chars);
  sendJson(res, 200, chars[idx]);
}

// DELETE /data/projects/:id/characters/:charId
async function handleCharacterDelete(req, res, projectId, charId) {
  const charsFile = path.join(projectsDir, projectId, 'characters.json');
  const chars = readJson(charsFile);
  if (chars === null) return sendJson(res, 404, { error: 'Project not found' });
  const filtered = chars.filter(c => c.id !== charId);
  if (filtered.length === chars.length) return sendJson(res, 404, { error: 'Character not found' });
  writeJson(charsFile, filtered);
  sendJson(res, 200, { ok: true });
}

// GET /data/knowledge — list
async function handleKnowledgeList(req, res, url) {
  const items = readJson(knowledgePath) || [];
  const tag = url.searchParams.get('tag');
  const type = url.searchParams.get('type');
  let result = items;
  if (tag) result = result.filter(i => i.tags && i.tags.includes(tag));
  if (type) result = result.filter(i => i.type === type);
  sendJson(res, 200, result);
}

// POST /data/knowledge — add item
async function handleKnowledgeCreate(req, res) {
  const items = readJson(knowledgePath) || [];
  const body = await readBody(req);
  if (!body.prompt) return sendJson(res, 400, { error: 'prompt required' });
  const item = {
    id: `kb-${Date.now()}`,
    prompt: body.prompt,
    type: body.type || 'image',
    tags: body.tags || [],
    rating: body.rating || 0,
    projectId: body.projectId || null,
    createdAt: new Date().toISOString()
  };
  items.push(item);
  writeJson(knowledgePath, items);
  sendJson(res, 201, item);
}

// DELETE /data/knowledge/:id
async function handleKnowledgeDelete(req, res, itemId) {
  const items = readJson(knowledgePath) || [];
  const filtered = items.filter(i => i.id !== itemId);
  if (filtered.length === items.length) return sendJson(res, 404, { error: 'Item not found' });
  writeJson(knowledgePath, filtered);
  sendJson(res, 200, { ok: true });
}

// POST /data/learning/upload — save learning material text
async function handleLearningUpload(req, res) {
  const body = await readBody(req);
  if (!body.content) return sendJson(res, 400, { error: 'content required' });
  const id = `mat-${Date.now()}`;
  const meta = {
    id,
    title: body.title || 'Untitled',
    content: body.content,
    uploadedAt: new Date().toISOString(),
    status: 'pending'
  };
  const metaPath = path.join(learningDir, `${id}.json`);
  writeJson(metaPath, meta);
  sendJson(res, 201, { id, title: meta.title, status: 'pending' });
}

// GET /data/learning — list materials
async function handleLearningList(req, res) {
  try {
    const files = fs.readdirSync(learningDir).filter(f => f.endsWith('.json'));
    const materials = files.map(f => {
      const m = readJson(path.join(learningDir, f));
      if (!m) return null;
      return { id: m.id, title: m.title, uploadedAt: m.uploadedAt, status: m.status };
    }).filter(Boolean);
    sendJson(res, 200, materials);
  } catch (e) {
    sendJson(res, 500, { error: e.message });
  }
}

// ── Main router ────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;
  const method = req.method;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // ── HTML Pages ──
  if (method === 'GET') {
    if (pathname === '/' || pathname === '/dashboard') {
      return servePage(res, dashboardPath);
    }
    if (pathname === '/projects') {
      return servePage(res, path.join(__dirname, 'projects.html'));
    }
    if (pathname === '/learning') {
      return servePage(res, path.join(__dirname, 'learning.html'));
    }
    if (pathname === '/prompt-studio') {
      return servePage(res, path.join(__dirname, 'prompt-studio.html'));
    }
    if (pathname === '/knowledge') {
      return servePage(res, path.join(__dirname, 'knowledge.html'));
    }
  }

  // ── Data API routes ──
  if (pathname.startsWith('/data/')) {
    try {
      // Presets
      if (pathname === '/data/presets' && method === 'GET') {
        return await handlePresets(req, res, url);
      }

      // Projects list / create
      if (pathname === '/data/projects' && method === 'GET') {
        return await handleProjectsList(req, res);
      }
      if (pathname === '/data/projects' && method === 'POST') {
        return await handleProjectCreate(req, res);
      }

      // Project by ID
      const projMatch = pathname.match(/^\/data\/projects\/([^/]+)$/);
      if (projMatch) {
        const projectId = projMatch[1];
        if (method === 'GET') return await handleProjectGet(req, res, projectId);
        if (method === 'PUT') return await handleProjectUpdate(req, res, projectId);
        if (method === 'DELETE') return await handleProjectDelete(req, res, projectId);
      }

      // Characters
      const charsMatch = pathname.match(/^\/data\/projects\/([^/]+)\/characters$/);
      if (charsMatch) {
        const projectId = charsMatch[1];
        if (method === 'GET') return await handleCharactersList(req, res, projectId);
        if (method === 'POST') return await handleCharacterCreate(req, res, projectId);
      }

      const charMatch = pathname.match(/^\/data\/projects\/([^/]+)\/characters\/([^/]+)$/);
      if (charMatch) {
        const [, projectId, charId] = charMatch;
        if (method === 'PUT') return await handleCharacterUpdate(req, res, projectId, charId);
        if (method === 'DELETE') return await handleCharacterDelete(req, res, projectId, charId);
      }

      // Knowledge base
      if (pathname === '/data/knowledge' && method === 'GET') {
        return await handleKnowledgeList(req, res, url);
      }
      if (pathname === '/data/knowledge' && method === 'POST') {
        return await handleKnowledgeCreate(req, res);
      }
      const kbMatch = pathname.match(/^\/data\/knowledge\/([^/]+)$/);
      if (kbMatch && method === 'DELETE') {
        return await handleKnowledgeDelete(req, res, kbMatch[1]);
      }

      // Learning materials
      if (pathname === '/data/learning' && method === 'GET') {
        return await handleLearningList(req, res);
      }
      if (pathname === '/data/learning/upload' && method === 'POST') {
        return await handleLearningUpload(req, res);
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (e) {
      console.error('Data API error:', e);
      return sendJson(res, 500, { error: e.message });
    }
  }

  // ── Proxy to skill API server ──
  if (pathname.startsWith('/api/')) {
    const apiPath = pathname.replace('/api/', '/');
    const apiUrl = `${API_URL}${apiPath}${url.search}`;

    try {
      const target = new URL(apiUrl);
      const transport = target.protocol === 'https:' ? https : http;
      const headers = { ...req.headers, 'content-type': 'application/json' };
      delete headers.host;
      if (API_AUTH_TOKEN && !headers.authorization) headers.authorization = `Bearer ${API_AUTH_TOKEN}`;
      const apiReq = transport.request({
        hostname: target.hostname,
        port: target.port ? Number(target.port) : (target.protocol === 'https:' ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method,
        headers
      }, (apiRes) => {
        res.writeHead(apiRes.statusCode, apiRes.headers);
        apiRes.pipe(res);
      });

      apiReq.on('error', (e) => {
        console.error('API Error:', e.message);
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'API server not available', details: e.message }));
      });

      if (method === 'POST' || method === 'PUT') {
        req.pipe(apiReq);
      } else {
        apiReq.end();
      }
    } catch (e) {
      sendJson(res, 500, { error: e.message });
    }
    return;
  }

  // 404
  sendJson(res, 404, { error: 'not_found' });
});

server.listen(PORT, () => {
  console.log('\n========================================');
  console.log('  致盛出海 AI 平台 Server Started!');
  console.log('  Dashboard:     http://localhost:' + PORT);
  console.log('  Projects:      http://localhost:' + PORT + '/projects');
  console.log('  Prompt Studio: http://localhost:' + PORT + '/prompt-studio');
  console.log('  Knowledge:     http://localhost:' + PORT + '/knowledge');
  console.log('  Learning:      http://localhost:' + PORT + '/learning');
  console.log('========================================\n');
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use!`);
    server.listen(PORT + 1);
  }
});
