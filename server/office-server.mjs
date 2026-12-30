#!/usr/bin/env node
// Per-Project Single-Office HTTP + WebSocket + Streamable HTTP/SSE MCP Server (v3.0.0)
// Serves the featherlight 3D First-Person Minecraft-style Voxel Single Office from public/.

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTradeOffOptions, recommendBlueprint } from '../public/js/staffing-advisor.js';
import { handleAgentChat, handleDepartmentChat } from './chat-responder.mjs';
import { DemoChoreographer } from './demo-choreographer.mjs';
import { MCP_TOOLS, handleMcpJsonRpc } from './mcp-tools.mjs';
import { scoutProject } from './project-scout.mjs';
import { CompanyStateStore } from './state-store.mjs';
import { TranscriptWatcher, inferAgentFromFile } from './transcript-watcher.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const ASSETS_LOGO = path.resolve(__dirname, '..', 'assets', 'logo.png');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip',
};

function encodeWsText(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodeWsPong(data = Buffer.alloc(0)) {
  return Buffer.concat([Buffer.from([0x8a, data.length & 0x7f]), data.subarray(0, 125)]);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function isMcpAuthorized(req, reqUrl, mcpToken) {
  if (!mcpToken) return true;
  const auth = String(req.headers.authorization || '');
  if (auth.startsWith('Bearer ') && auth.slice(7).trim() === mcpToken) return true;
  if (reqUrl.searchParams.get('token') === mcpToken) return true;
  return false;
}

export async function startOfficeServer({
  port = Number(process.env.PORT || process.env.COMPANY_OFFICE_PORT) || 4747,
  host = process.env.PORT ? '0.0.0.0' : (process.env.COMPANY_OFFICE_HOST || '127.0.0.1'),
  projectRoot = process.env.COMPANY_PROJECT_ROOT || process.cwd(),
  dataDir,
  mcpToken = process.env.COMPANY_MCP_TOKEN || '',
} = {}) {
  const store = new CompanyStateStore({ projectRoot, dataDir });
  const watcher = new TranscriptWatcher(store, 1200);
  const demo = new DemoChoreographer(store);
  const wsClients = new Set();
  const sseSessions = new Map();
  const serverMetaFile = path.join(store.dataDir, 'server.json');

  function broadcast(obj) {
    if (!wsClients.size) return;
    const frame = encodeWsText(JSON.stringify(obj));
    for (const sock of wsClients) {
      if (sock.destroyed || !sock.writable) {
        wsClients.delete(sock);
        continue;
      }
      try {
        sock.write(frame);
      } catch {
        wsClients.delete(sock);
      }
    }
  }

  store.on('event', (ev) => {
    broadcast({ type: 'event', event: ev, stats: store.getStats() });
  });

  watcher.start();

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id',
        'Access-Control-Expose-Headers': 'Mcp-Session-Id',
      });
      res.end();
      return;
    }

    try {
      // Health & metadata
      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          version: '3.0.0',
          singleOffice: true,
          projectRoot: store.projectRoot,
          projectName: store.state.projectBrief.projectName,
          mode: store.state.mode,
          clients: wsClients.size,
          mcpEndpoint: '/mcp',
          sseEndpoint: '/sse',
          mcpTools: MCP_TOOLS.length,
          authRequired: Boolean(mcpToken),
        });
      }

      // Remote Streamable HTTP MCP (/mcp)
      if (pathname === '/mcp') {
        if (!isMcpAuthorized(req, reqUrl, mcpToken)) {
          return sendJson(res, 401, { ok: false, error: 'Unauthorized: Bearer token required (COMPANY_MCP_TOKEN)' });
        }
        const publicUrl = `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host || `localhost:${port}`}`;
        if (req.method === 'GET') {
          return sendJson(res, 200, {
            ok: true,
            name: 'company-office',
            version: '3.0.0',
            transport: 'streamable-http',
            sseEndpoint: '/sse',
            tools: MCP_TOOLS.length,
            authRequired: Boolean(mcpToken),
          });
        }
        if (req.method === 'DELETE') {
          res.writeHead(204, { 'Access-Control-Allow-Origin': '*' });
          res.end();
          return;
        }
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const sessionId = String(req.headers['mcp-session-id'] || crypto.randomUUID());
          const ctx = { store, demo, publicUrl };
          if (Array.isArray(body)) {
            const results = [];
            for (const item of body) {
              const out = await handleMcpJsonRpc(item, ctx);
              if (out) results.push(out);
            }
            if (!results.length) {
              res.writeHead(202, { 'Access-Control-Allow-Origin': '*', 'Mcp-Session-Id': sessionId });
              res.end();
              return;
            }
            return sendJson(res, 200, results, { 'Mcp-Session-Id': sessionId });
          }
          const out = await handleMcpJsonRpc(body, ctx);
          if (!out) {
            res.writeHead(202, { 'Access-Control-Allow-Origin': '*', 'Mcp-Session-Id': sessionId });
            res.end();
            return;
          }
          return sendJson(res, 200, out, { 'Mcp-Session-Id': sessionId });
        }
      }

      // Legacy SSE MCP (/sse + /messages)
      if (pathname === '/sse' && req.method === 'GET') {
        if (!isMcpAuthorized(req, reqUrl, mcpToken)) {
          return sendJson(res, 401, { ok: false, error: 'Unauthorized: Bearer token required (COMPANY_MCP_TOKEN)' });
        }
        const sessionId = crypto.randomUUID();
        const tokenParam = mcpToken && reqUrl.searchParams.get('token')
          ? `&token=${encodeURIComponent(reqUrl.searchParams.get('token'))}`
          : '';
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        res.write(`event: endpoint\ndata: /messages?sessionId=${sessionId}${tokenParam}\n\n`);
        const keepAlive = setInterval(() => {
          if (!res.writableEnded) res.write(': ping\n\n');
        }, 20000);
        keepAlive.unref?.();
        sseSessions.set(sessionId, { res, keepAlive });
        req.on('close', () => {
          clearInterval(keepAlive);
          sseSessions.delete(sessionId);
        });
        return;
      }

      if (pathname === '/messages' && req.method === 'POST') {
        if (!isMcpAuthorized(req, reqUrl, mcpToken)) {
          return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
        }
        const sessionId = reqUrl.searchParams.get('sessionId') || '';
        const sess = sseSessions.get(sessionId);
        const body = await readJsonBody(req);
        const publicUrl = `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host || `localhost:${port}`}`;
        const out = await handleMcpJsonRpc(body, { store, demo, publicUrl });
        if (sess && out && !sess.res.writableEnded) {
          sess.res.write(`event: message\ndata: ${JSON.stringify(out)}\n\n`);
        }
        return sendJson(res, 202, out || { accepted: true });
      }

      // Single-office REST API
      if (pathname === '/api/state' && req.method === 'GET') {
        return sendJson(res, 200, store.getSnapshot());
      }

      if (pathname === '/api/project/scout' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const scout = scoutProject(body.projectDir || body.project_dir || store.projectRoot, { maxLines: body.maxLines || body.max_lines });
        store.saveScoutResult(scout);
        return sendJson(res, 200, { ok: true, scout, recommendation: recommendBlueprint({ projectType: scout.suggestedType }) });
      }

      if (pathname === '/api/project/setup' && req.method === 'POST') {
        demo.stop();
        const body = await readJsonBody(req);
        const resSetup = store.setupProject(body);
        return sendJson(res, 200, resSetup);
      }

      if (pathname === '/api/project/brief' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const projectBrief = store.updateProjectBrief(body);
        return sendJson(res, 200, { ok: true, projectBrief });
      }

      if (pathname === '/api/options' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const options = buildTradeOffOptions({
          goal: body.goal || store.state.projectBrief.goal,
          projectType: body.projectType || body.project_type || store.state.projectBrief.projectType,
          brief: store.state.projectBrief,
          feature: body.feature || '',
        });
        store.setActiveOptions(options);
        return sendJson(res, 200, { ok: true, ...options });
      }

      if (pathname === '/api/agents/hire' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const agent = store.hireAgent(body);
        return sendJson(res, 200, { ok: true, agent, snapshot: store.getSnapshot() });
      }

      const fireMatch = pathname.match(/^\/api\/agents\/([^/]+)\/fire$/);
      if (fireMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const out = store.fireAgent(decodeURIComponent(fireMatch[1]), { reason: body.reason });
        return sendJson(res, 200, { ...out, snapshot: store.getSnapshot() });
      }

      const statusMatch = pathname.match(/^\/api\/agents\/([^/]+)\/(status|update)$/);
      if (statusMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const agent = store.updateAgentStatus(decodeURIComponent(statusMatch[1]), body, { live: Boolean(body.live) });
        return sendJson(res, 200, { ok: true, agent });
      }

      const chatMatch = pathname.match(/^\/api\/agents\/([^/]+)\/chat$/);
      if (chatMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const out = await handleAgentChat(store, decodeURIComponent(chatMatch[1]), body);
        return sendJson(res, 200, out);
      }

      const deptChatMatch = pathname.match(/^\/api\/departments\/([^/]+)\/chat$/);
      if (deptChatMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const out = await handleDepartmentChat(store, decodeURIComponent(deptChatMatch[1]), body);
        return sendJson(res, 200, out);
      }

      if (pathname === '/api/tasks/assign' && req.method === 'POST') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, ...store.assignTask(body) });
      }

      const taskUpdateMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/update$/);
      if (taskUpdateMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, task: store.updateTask(decodeURIComponent(taskUpdateMatch[1]), body) });
      }

      if (pathname === '/api/usage' && req.method === 'GET') {
        return sendJson(res, 200, store.getUsageReport());
      }

      if (pathname === '/api/usage/log' && req.method === 'POST') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, usage: store.logUsage(body) });
      }

      if (pathname === '/api/qa/run' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const qaGate = store.recordQaGate(body);
        return sendJson(res, 200, { ok: true, qaGate });
      }

      if (pathname === '/api/directives/poll' && req.method === 'POST') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, directives: store.pollDirectives(body.agentId || '*') });
      }

      const dirReplyMatch = pathname.match(/^\/api\/agents\/([^/]+)\/directives\/reply$/);
      if (dirReplyMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, store.replyDirective(decodeURIComponent(dirReplyMatch[1]), body.directiveId, body.reply));
      }

      if (pathname === '/api/demo/simulate' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (body.action === 'stop') return sendJson(res, 200, { ok: true, ...demo.stop() });
        if (body.action === 'step') return sendJson(res, 200, { ok: true, ...demo.stepOnce() });
        if (body.action === 'reset') {
          demo.stop();
          store.state = store.createDefaultState();
          store.saveNow();
          store.emitEvent('state:reset', { snapshot: store.getSnapshot() });
          return sendJson(res, 200, { ok: true, reset: true, snapshot: store.getSnapshot() });
        }
        return sendJson(res, 200, { ok: true, ...demo.start(body.intervalMs || 5500) });
      }

      if (pathname === '/api/hook' && req.method === 'POST') {
        const body = await readJsonBody(req);
        ingestHookPayload(body, store, watcher, demo);
        return sendJson(res, 200, { ok: true });
      }

      // Explicitly return 404 for removed v2 multi-building routes
      if (pathname === '/api/companies' || pathname.startsWith('/api/companies/')) {
        return sendJson(res, 404, { ok: false, error: 'Multi-building /api/companies removed in v3.0.0 single-office mode.' });
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { ok: false, error: `Not found: ${pathname}` });
      }

      // Static files from public/
      if (pathname === '/logo.png' && fs.existsSync(ASSETS_LOGO)) {
        res.writeHead(200, { 'Content-Type': 'image/png' });
        fs.createReadStream(ASSETS_LOGO).pipe(res);
        return;
      }

      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const fullPath = path.resolve(PUBLIC_DIR, rel);
      if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err?.message || String(err) });
    }
  });

  // WebSocket upgrade handler (RFC 6455 minimal zero-dep)
  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    wsClients.add(socket);
    socket.write(encodeWsText(JSON.stringify({ type: 'snapshot', snapshot: store.getSnapshot() })));

    let buffer = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 2) {
        const opcode = buffer[0] & 0x0f;
        const masked = (buffer[1] & 0x80) !== 0;
        let len = buffer[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buffer.length < 4) return;
          len = buffer.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buffer.length < 10) return;
          len = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (buffer.length < offset + maskLen + len) return;
        let payload = buffer.subarray(offset + maskLen, offset + maskLen + len);
        if (masked) {
          const mask = buffer.subarray(offset, offset + 4);
          payload = Buffer.from(payload);
          for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
        }
        buffer = buffer.subarray(offset + maskLen + len);
        if (opcode === 0x8) {
          wsClients.delete(socket);
          socket.end();
          return;
        }
        if (opcode === 0x9) socket.write(encodeWsPong(payload));
        if (opcode === 0x1) handleWsRpc(payload.toString('utf8'), socket, { store, demo });
      }
    });
    socket.on('close', () => wsClients.delete(socket));
    socket.on('error', () => wsClients.delete(socket));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const displayHost = host === '0.0.0.0' || host === '127.0.0.1' ? 'localhost' : host;
  const url = `http://${displayHost}:${actualPort}`;

  try {
    fs.writeFileSync(serverMetaFile, `${JSON.stringify({ url, port: actualPort, pid: process.pid, projectRoot: store.projectRoot, version: '3.0.0', startedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
  } catch {
    // Ignore
  }

  return {
    server,
    store,
    watcher,
    demo,
    port: actualPort,
    url,
    async close() {
      demo.stop();
      watcher.stop();
      store.saveNow();
      try {
        if (fs.existsSync(serverMetaFile)) fs.unlinkSync(serverMetaFile);
      } catch {
        // Ignore
      }
      for (const s of wsClients) s.destroy();
      wsClients.clear();
      for (const sess of sseSessions.values()) {
        clearInterval(sess.keepAlive);
        try {
          sess.res.end();
        } catch {
          // Ignore
        }
      }
      sseSessions.clear();
      await new Promise((r) => server.close(r));
    },
  };
}

function ingestHookPayload(payload, store, watcher, demo) {
  if (!payload || typeof payload !== 'object') return;
  const eventName = payload.hookEventName || payload.event || '';
  const cwd = payload.cwd || (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : null);
  if (payload.transcriptPath) watcher.register(payload.transcriptPath, payload.agentId || 'architect');
  const toolName = payload.toolName || payload.tool || '';
  const toolInput = payload.toolInput || payload.toolArgs || payload.args || {};

  if (eventName === 'SessionStart') {
    demo.stop();
    store.setMode('live');
    if (cwd) store.updateProjectBrief({ projectName: path.basename(cwd), decision_note: 'Live session started' });
    return;
  }
  if (toolName === 'replace_file_content' || toolName === 'write_to_file') {
    demo.stop();
    watcher.ingestRecord({ tool: toolName, args: toolInput }, inferAgentFromFile(toolInput.TargetFile, 'fe_dev'));
    return;
  }
  if (toolName === 'run_command') {
    demo.stop();
    watcher.ingestRecord({ tool: 'run_command', args: toolInput, output: payload.toolResponse || payload.output || '' }, 'qa_lead');
    return;
  }
  if (eventName === 'PreInvocation' && payload.lastUserInput) {
    const input = String(payload.lastUserInput);
    if (input.includes('/company') || input.includes('/plan')) {
      demo.stop();
      store.setMode('live');
      if (store.state.agents.po) {
        store.updateAgentStatus('po', { status: 'war_room', zone: 'war_room', activity: input.slice(0, 120) }, { live: true });
      }
    }
  }
}

async function handleWsRpc(rawText, socket, { store, demo }) {
  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch {
    return;
  }
  if (!msg || typeof msg !== 'object' || !msg.rpc) return;
  const reply = (payload) => {
    if (!socket.destroyed && socket.writable) {
      socket.write(encodeWsText(JSON.stringify({ type: 'rpc:result', reqId: msg.reqId, ...payload })));
    }
  };
  try {
    switch (msg.rpc) {
      case 'chat':
        return reply({ ok: true, result: await handleAgentChat(store, msg.agentId, { message: msg.message, forceDirective: Boolean(msg.forceDirective) }) });
      case 'department_chat':
        return reply({ ok: true, result: await handleDepartmentChat(store, msg.departmentId, { message: msg.message }) });
      case 'setup_project':
        demo.stop();
        return reply({ ok: true, result: store.setupProject(msg.payload || {}) });
      case 'scout_project': {
        const scout = scoutProject(msg.projectDir || store.projectRoot);
        store.saveScoutResult(scout);
        return reply({ ok: true, result: { scout, recommendation: recommendBlueprint({ projectType: scout.suggestedType }) } });
      }
      case 'present_options':
        return reply({
          ok: true,
          result: store.setActiveOptions(buildTradeOffOptions({
            goal: msg.goal || store.state.projectBrief.goal,
            projectType: msg.projectType || store.state.projectBrief.projectType,
            brief: store.state.projectBrief,
            feature: msg.feature || '',
          })),
        });
      case 'hire_agent':
        return reply({ ok: true, result: { agent: store.hireAgent(msg.payload || msg) } });
      case 'fire_agent':
        return reply({ ok: true, result: store.fireAgent(msg.agentId, { reason: msg.reason }) });
      case 'agent_status':
        return reply({ ok: true, result: { agent: store.updateAgentStatus(msg.agentId, msg.patch || msg) } });
      case 'qa_gate':
        return reply({ ok: true, result: { qaGate: store.recordQaGate(msg.payload || {}) } });
      case 'clear_unread':
        store.clearUnread(msg.agentId);
        return reply({ ok: true });
      case 'lighting':
        return reply({ ok: true, result: { lighting: store.setLighting(msg.lighting) } });
      case 'demo':
        if (msg.action === 'stop') return reply({ ok: true, result: demo.stop() });
        if (msg.action === 'step') return reply({ ok: true, result: demo.stepOnce() });
        if (msg.action === 'reset') {
          demo.stop();
          store.state = store.createDefaultState();
          store.saveNow();
          store.emitEvent('state:reset', { snapshot: store.getSnapshot() });
          return reply({ ok: true, result: { reset: true, snapshot: store.getSnapshot() } });
        }
        return reply({ ok: true, result: demo.start(msg.intervalMs || 5500) });
      default:
        return reply({ ok: false, error: `Unknown RPC: ${msg.rpc}` });
    }
  } catch (err) {
    reply({ ok: false, error: err?.message || String(err) });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startOfficeServer()
    .then(({ url, store }) => console.log(`[company-office] v3.0.0 Voxel Single Office listening at ${url} (project: ${store.projectRoot})`))
    .catch((err) => {
      console.error('[company-office] Failed to start:', err);
      process.exit(1);
    });
}
