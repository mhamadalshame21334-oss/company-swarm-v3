import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PROJECT_BLUEPRINTS, buildTradeOffOptions, recommendBlueprint } from '../public/js/staffing-advisor.js';
import { scoutProject } from '../server/project-scout.mjs';
import { DEPARTMENTS, MAX_DESKS, ROLES } from '../server/roles.mjs';
import { startOfficeServer } from '../server/office-server.mjs';
import { MCP_TOOLS } from '../server/mcp-tools.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function mkTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (['node_modules', '.git', 'dist', 'vendor', 'downloads'].includes(ent.name)) continue;
      out.push(...walkFiles(p, exts));
    } else if (!exts || exts.some((e) => ent.name.endsWith(e))) {
      out.push(p);
    }
  }
  return out;
}

test('v3.0.0 manifests, 3D voxel single-office assets, zero swarm(, zero root-absolute URLs & zips', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '3.0.0');
  assert.equal(pkg.bin.company, './bin/company.mjs');

  for (const rel of ['plugin.json', 'gemini-extension.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']) {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.equal(j.version, '3.0.0', `${rel} version must be 3.0.0`);
  }

  for (const rel of ['GEMINI.md', '.gemini/commands/company.toml', 'platforms/gemini-gem.md', 'bin/company.mjs', 'docs/BLENDER_UBUNTU_GHIBLI_GUIDE.md', 'scripts/ubuntu_character_pipeline/verify_glb_assets.py']) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing expected file: ${rel}`);
  }

  // Heavy v2 3D bloat must be gone, while lightweight core three.module.js + voxel-office-3d.js remain
  assert.ok(!fs.existsSync(path.join(ROOT, 'public/assets/models')), 'GLB models directory must be removed');
  assert.ok(!fs.existsSync(path.join(ROOT, 'public/vendor/GLTFLoader.js')), 'GLTFLoader must be removed');
  assert.ok(!fs.existsSync(path.join(ROOT, 'public/vendor/OrbitControls.js')), 'OrbitControls must be removed');
  assert.ok(fs.existsSync(path.join(ROOT, 'public/vendor/three.module.js')), 'Core three.module.js must exist');
  assert.ok(fs.existsSync(path.join(ROOT, 'public/js/voxel-office-3d.js')), 'voxel-office-3d.js must exist');

  // ZERO_SWARM_REFERENCES across plugin code and docs
  const scanDirs = ['skills', 'rules', 'server', 'mcp', 'bin', 'public/js'];
  const filesToScan = [
    path.join(ROOT, 'AGENTS.md'),
    path.join(ROOT, 'CLAUDE.md'),
    path.join(ROOT, 'GEMINI.md'),
    ...scanDirs.flatMap((d) => walkFiles(path.join(ROOT, d), ['.js', '.mjs', '.md', '.toml'])),
  ];
  for (const f of filesToScan) {
    const txt = fs.readFileSync(f, 'utf8');
    assert.equal(/\bswarm\s*\(/.test(txt), false, `Found forbidden swarm( in ${path.relative(ROOT, f)}`);
  }

  // ZERO_ROOT_ABSOLUTE_URLS in public/
  const publicFiles = walkFiles(path.join(ROOT, 'public'), ['.html', '.css', '.js']);
  for (const f of publicFiles) {
    const txt = fs.readFileSync(f, 'utf8');
    assert.equal(/(?:href|src|fetch|url)\s*[=(]\s*["'`]\/(?:assets|api|js|vendor|downloads|styles\.css)/.test(txt), false, `Root-absolute URL in ${path.relative(ROOT, f)}`);
  }

  // rules/AGENTS.md size cap
  assert.ok(fs.readFileSync(path.join(ROOT, 'rules/AGENTS.md')).byteLength < 24000);

  // Release zips valid
  for (const zipPath of [
    path.join(ROOT, 'dist/company-swarm-plugin-v3.0.0.zip'),
    path.join(ROOT, 'dist/company-skill-pack-v3.0.0.zip'),
    path.join(ROOT, 'public/downloads/company-skill-pack-v3.0.0.zip'),
  ]) {
    assert.ok(fs.existsSync(zipPath), `Missing zip: ${zipPath}`);
    execFileSync('python3', ['-m', 'zipfile', '-t', zipPath]);
  }
});

test('6 departments, 16 desks, 7 researched blueprints (always Maya/Calcifer/Sam), and zero-token scout', () => {
  assert.equal(Object.keys(DEPARTMENTS).length, 6);
  assert.equal(Object.keys(ROLES).length, MAX_DESKS);
  assert.equal(MAX_DESKS, 16);
  assert.equal(Object.keys(PROJECT_BLUEPRINTS).length, 7);

  for (const [id, bp] of Object.entries(PROJECT_BLUEPRINTS)) {
    assert.ok(bp.seatedAgentIds.length >= 4 && bp.seatedAgentIds.length <= 7, `Blueprint ${id} size out of 4-7 range`);
    for (const core of ['po', 'critic', 'qa_lead']) {
      assert.ok(bp.seatedAgentIds.includes(core), `Blueprint ${id} must include ${core}`);
    }
    const rec = recommendBlueprint({ projectType: id });
    assert.equal(rec.tradeOffOptions.options.length, 3);
  }

  const opts = buildTradeOffOptions({ goal: 'Add voxel signs', projectType: 'game_dev' });
  assert.equal(opts.options[1].recommended, true);
  assert.equal(opts.options[0].maxSubagents, 0);

  const tmpProj = mkTempDir('company-scout-');
  try {
    fs.writeFileSync(path.join(tmpProj, 'package.json'), JSON.stringify({ name: 'demo-app', scripts: { test: 'node --test' }, dependencies: { react: '^18' } }));
    const beforeFiles = fs.readdirSync(tmpProj);
    const scout = scoutProject(tmpProj);
    const afterFiles = fs.readdirSync(tmpProj);
    assert.deepEqual(afterFiles, beforeFiles, 'Scout must write 0 files to target repo');
    assert.ok(scout.lineCount <= 45, 'Scout context pack must be <= 45 lines');
    assert.equal(scout.commands.test, 'npm test');
    assert.ok(scout.frameworks.includes('React'));
  } finally {
    fs.rmSync(tmpProj, { recursive: true, force: true });
  }
});

test('single-office REST API, .company/ persistence, 404 on /api/companies, department chat & PO Maya Sync', async () => {
  const projDir = mkTempDir('company-v3-proj-');
  const srv = await startOfficeServer({ port: 0, projectRoot: projDir });
  try {
    const health = await (await fetch(`${srv.url}/api/health`)).json();
    assert.equal(health.version, '3.0.0');
    assert.equal(health.singleOffice, true);
    assert.equal(health.mcpTools, 13);

    // .company/ created with .gitignore, project-brief.json, office-state.json
    const compDir = path.join(projDir, '.company');
    assert.ok(fs.existsSync(path.join(compDir, '.gitignore')));
    assert.ok(fs.existsSync(path.join(compDir, 'project-brief.json')));
    assert.ok(fs.existsSync(path.join(compDir, 'office-state.json')));

    // Multi-building /api/companies removed
    const oldRoute = await fetch(`${srv.url}/api/companies`);
    assert.equal(oldRoute.status, 404);

    // Scout & Setup
    const sc = await (await fetch(`${srv.url}/api/project/scout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
    assert.equal(sc.ok, true);
    assert.ok(sc.scout.lineCount <= 45);

    const setup = await (await fetch(`${srv.url}/api/project/setup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectName: 'VoxelForge', projectType: 'game_dev', goal: 'Ship playable demo', budgetTier: 'balanced_mid' }),
    })).json();
    assert.equal(setup.ok, true);
    assert.equal(setup.projectBrief.projectName, 'VoxelForge');
    assert.equal(setup.seatedCount, 7);

    // Options endpoint
    const optRes = await (await fetch(`${srv.url}/api/options`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal: 'Add inventory' }),
    })).json();
    assert.equal(optRes.options.length, 3);

    // 1-on-1 chat with scope change triggers Silent PO Maya Sync
    const cRes = await (await fetch(`${srv.url}/api/agents/critic/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Should we cut multiplayer feature from MVP scope?' }),
    })).json();
    assert.equal(cRes.ok, true);
    assert.ok(cRes.agentMessage.text.includes('VoxelForge'));
    assert.ok(cRes.agentMessage.text.includes('PO Maya Sync'));

    // Whole-department group chat returns replies from every seated member in game_dev (3 seats)
    const dRes = await (await fetch(`${srv.url}/api/departments/game_dev/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Align on voxel jump feel for VoxelForge' }),
    })).json();
    assert.equal(dRes.ok, true);
    assert.equal(dRes.replies.length, 3);

    // Hire + Fire archives usage
    const hired = await (await fetch(`${srv.url}/api/agents/hire`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent_id: 'fe_dev', personality: 'Cozy Mentor' }),
    })).json();
    assert.equal(hired.ok, true);
    await fetch(`${srv.url}/api/usage/log`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent_id: 'fe_dev', input_tokens: 500, output_tokens: 200 }),
    });
    const fired = await (await fetch(`${srv.url}/api/agents/fe_dev/fire`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Sprint ended' }),
    })).json();
    assert.equal(fired.ok, true);
    const usage = await (await fetch(`${srv.url}/api/usage`)).json();
    assert.ok(usage.agents.some((a) => a.id === 'fe_dev' && a.archived === true && a.totalTokens === 700));

    // QA Gate
    const qa = await (await fetch(`${srv.url}/api/qa/run`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'node --test', passed: true, output: 'ok' }),
    })).json();
    assert.equal(qa.qaGate.status, 'passed');
  } finally {
    await srv.close();
    fs.rmSync(projDir, { recursive: true, force: true });
  }
});

test('13 MCP tools over HTTP /mcp (with Bearer auth), SSE /sse & stdio mcp/company-mcp.mjs', async () => {
  assert.equal(MCP_TOOLS.length, 13);
  const projDir = mkTempDir('company-mcp-');
  const token = 'secret-test-token';
  const srv = await startOfficeServer({ port: 0, projectRoot: projDir, mcpToken: token });
  try {
    // Auth guard: 401 without token
    const unauth = await fetch(`${srv.url}/mcp`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(unauth.status, 401);

    // 200 with Bearer token
    const listRes = await (await fetch(`${srv.url}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    })).json();
    assert.equal(listRes.result.tools.length, 13);

    // SSE endpoint auth
    const sseUnauth = await fetch(`${srv.url}/sse`);
    assert.equal(sseUnauth.status, 401);
    const ac = new AbortController();
    const sseRes = await fetch(`${srv.url}/sse?token=${token}`, { signal: ac.signal });
    assert.equal(sseRes.status, 200);
    ac.abort();

    // Call company_setup_project + company_get_state over stdio fallback
    const child = spawn(process.execPath, [path.join(ROOT, 'mcp/company-mcp.mjs')], {
      env: { ...process.env, COMPANY_PROJECT_ROOT: projDir, COMPANY_MCP_NO_AUTOSPAWN: '1', COMPANY_OFFICE_URL: 'http://127.0.0.1:1' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const out = await new Promise((resolve) => {
      let buf = '';
      child.stdout.on('data', (d) => {
        buf += d.toString('utf8');
        if (buf.split('\n').filter(Boolean).length >= 2) {
          child.kill();
          resolve(buf);
        }
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })}\n`);
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })}\n`);
    });
    const lines = out.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    assert.equal(lines[0].result.serverInfo.version, '3.0.0');
    assert.equal(lines[1].result.tools.length, 13);
  } finally {
    await srv.close();
    fs.rmSync(projDir, { recursive: true, force: true });
  }
});

test('bin/company.mjs init/scout/status and hook-ingest.mjs protojson contract', async () => {
  const projDir = mkTempDir('company-cli-');
  const srv = await startOfficeServer({ port: 0, projectRoot: projDir });
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'bin/company.mjs'), 'init', '--project', projDir]);
    for (const rel of [
      '.company/.gitignore',
      '.company/project-brief.json',
      '.company/office-state.json',
      '.gemini/settings.json',
      '.gemini/commands/company.toml',
      'GEMINI.md',
      '.claude/skills/company/SKILL.md',
      '.mcp.json',
      'CLAUDE.md',
      '.cursor/rules/company.mdc',
      '.cursor/mcp.json',
      '.windsurf/rules/company.md',
      'AGENTS.md',
    ]) {
      assert.ok(fs.existsSync(path.join(projDir, rel)), `company init missing ${rel}`);
    }

    const scoutOut = execFileSync(process.execPath, [path.join(ROOT, 'bin/company.mjs'), 'scout', '--project', projDir], { encoding: 'utf8' });
    assert.ok(scoutOut.trim().split('\n').length <= 45);

    const statusJson = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'bin/company.mjs'), 'status', '--project', projDir, '--json'], { encoding: 'utf8' }));
    assert.equal(statusJson.version, '3.0.0');
    assert.equal(statusJson.initialized, true);

    const hookOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts/hook-ingest.mjs')], {
      input: JSON.stringify({
        hookEventName: 'PreToolUse',
        toolName: 'replace_file_content',
        toolInput: { TargetFile: path.join(projDir, 'public/js/app.js'), Description: 'Voxel UI polish' },
      }),
      encoding: 'utf8',
      env: { ...process.env, COMPANY_OFFICE_URL: srv.url, PLUGIN_DATA: path.join(projDir, '.company') },
    });
    assert.equal(hookOut.trim(), '{}');
    const st = await (await fetch(`${srv.url}/api/state`)).json();
    assert.equal(st.mode, 'live');
  } finally {
    await srv.close();
    fs.rmSync(projDir, { recursive: true, force: true });
  }
});
