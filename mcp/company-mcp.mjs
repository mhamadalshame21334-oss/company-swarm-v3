#!/usr/bin/env node
// Cross-platform Stdio JSON-RPC 2.0 MCP Server (13 tools) for Company Single-Office Plugin v3.0.0.

import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { MCP_TOOLS, callMcpTool } from '../server/mcp-tools.mjs';
import { CompanyStateStore } from '../server/state-store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_SCRIPT = path.resolve(__dirname, '..', 'server', 'office-server.mjs');
const PORT = Number(process.env.COMPANY_OFFICE_PORT) || 4747;
const PROJECT_ROOT = path.resolve(process.env.COMPANY_PROJECT_ROOT || process.cwd());
const BASE_URL = process.env.COMPANY_OFFICE_URL || `http://127.0.0.1:${PORT}`;
const PUBLIC_URL = `http://localhost:${PORT}`;

let localStore = null;

async function isServerHealthy() {
  try {
    return (await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(600) })).ok;
  } catch {
    return false;
  }
}

async function ensureServerRunning() {
  if (await isServerHealthy()) return true;
  if (process.env.COMPANY_MCP_NO_AUTOSPAWN === '1') return false;
  const child = spawn(process.execPath, [SERVER_SCRIPT], {
    detached: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      COMPANY_OFFICE_PORT: String(PORT),
      COMPANY_PROJECT_ROOT: PROJECT_ROOT,
    },
  });
  child.unref();
  for (let i = 0; i < 20; i += 1) {
    await new Promise((r) => setTimeout(r, 150));
    if (await isServerHealthy()) return true;
  }
  return false;
}

async function forwardViaHttpMcp(name, args) {
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.COMPANY_MCP_TOKEN) headers.Authorization = `Bearer ${process.env.COMPANY_MCP_TOKEN}`;
  const res = await fetch(`${BASE_URL}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`HTTP MCP returned ${res.status}`);
  const payload = await res.json();
  if (payload?.result) return payload.result;
  if (payload?.error) return { isError: true, content: [{ type: 'text', text: payload.error.message || 'MCP error' }] };
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] };
}

function getLocalStore() {
  if (!localStore) {
    localStore = new CompanyStateStore({
      projectRoot: PROJECT_ROOT,
      dataDir: process.env.COMPANY_DATA_DIR || path.join(PROJECT_ROOT, '.company'),
    });
  }
  return localStore;
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

async function handleToolCall(name, args = {}) {
  const serverUp = await ensureServerRunning();
  if (serverUp) {
    return forwardViaHttpMcp(name, args);
  }
  // Fallback direct execution against project-local .company/ state when autospawn is disabled
  const store = getLocalStore();
  return callMcpTool(name, args, { store, demo: null, publicUrl: PUBLIC_URL });
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'company-office', version: '3.0.0' },
      },
    });
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
  if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
  if (method === 'tools/call') {
    try {
      const result = await handleToolCall(params?.name, params?.arguments || {});
      return send({ jsonrpc: '2.0', id, result });
    } catch (err) {
      return send({
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: String(err?.message || err) }] },
      });
    }
  }
  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleMessage(JSON.parse(trimmed));
  } catch {
    // Ignore malformed stdin lines
  }
});
