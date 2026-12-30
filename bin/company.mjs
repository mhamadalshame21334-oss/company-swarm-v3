#!/usr/bin/env node
// Company Single-Office Plugin CLI (v3.0.0)
// Commands: init [--project <dir>] [--force] | open [--project <dir>] [--port <n>] [--no-open] | scout [--project <dir>] [--json] | status [--project <dir>] [--json]

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scoutProject } from '../server/project-scout.mjs';
import { startOfficeServer } from '../server/office-server.mjs';
import { CompanyStateStore } from '../server/state-store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0] || 'status';
  const flags = { project: process.cwd(), port: 4747, force: false, json: false, noOpen: false };
  for (let i = 1; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--project' && args[i + 1]) flags.project = args[++i];
    else if (a.startsWith('--project=')) flags.project = a.slice('--project='.length);
    else if (a === '--port' && args[i + 1]) flags.port = Number(args[++i]) || 4747;
    else if (a.startsWith('--port=')) flags.port = Number(a.slice('--port='.length)) || 4747;
    else if (a === '--force') flags.force = true;
    else if (a === '--json') flags.json = true;
    else if (a === '--no-open') flags.noOpen = true;
  }
  flags.project = path.resolve(flags.project);
  return { cmd, flags };
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const sp = path.join(src, ent.name);
    const dp = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(sp, dp);
    else fs.copyFileSync(sp, dp);
  }
}

function writeFileIfNeeded(destPath, content, force) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  if (!force && fs.existsSync(destPath)) return false;
  fs.writeFileSync(destPath, content, 'utf8');
  return true;
}

function mergeMcpFile(cfgPath, mcpScript, projectRoot) {
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  let cfg = {};
  if (fs.existsSync(cfgPath)) {
    try {
      cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    } catch {
      cfg = {};
    }
  }
  if (!cfg || typeof cfg !== 'object') cfg = {};
  if (!cfg.mcpServers || typeof cfg.mcpServers !== 'object') cfg.mcpServers = {};
  cfg.mcpServers['company-office'] = {
    command: 'node',
    args: [mcpScript],
    env: { COMPANY_PROJECT_ROOT: projectRoot },
  };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
}

function runInit(projectDir, force) {
  fs.mkdirSync(projectDir, { recursive: true });
  const scout = scoutProject(projectDir);
  const store = new CompanyStateStore({ projectRoot: projectDir });
  store.saveScoutResult(scout);
  store.saveNow();

  const mcpScript = path.join(PLUGIN_ROOT, 'mcp', 'company-mcp.mjs');
  const created = [];

  // Gemini CLI / Extension adapter
  mergeMcpFile(path.join(projectDir, '.gemini', 'settings.json'), mcpScript, projectDir);
  created.push('.gemini/settings.json');
  if (writeFileIfNeeded(
    path.join(projectDir, '.gemini', 'commands', 'company.toml'),
    fs.readFileSync(path.join(PLUGIN_ROOT, '.gemini', 'commands', 'company.toml'), 'utf8'),
    force,
  )) created.push('.gemini/commands/company.toml');
  if (writeFileIfNeeded(
    path.join(projectDir, 'GEMINI.md'),
    fs.readFileSync(path.join(PLUGIN_ROOT, 'GEMINI.md'), 'utf8'),
    force,
  )) created.push('GEMINI.md');

  // Claude Code adapter
  copyDir(path.join(PLUGIN_ROOT, 'skills', 'company'), path.join(projectDir, '.claude', 'skills', 'company'));
  created.push('.claude/skills/company/');
  mergeMcpFile(path.join(projectDir, '.mcp.json'), mcpScript, projectDir);
  created.push('.mcp.json');
  if (writeFileIfNeeded(
    path.join(projectDir, 'CLAUDE.md'),
    fs.readFileSync(path.join(PLUGIN_ROOT, 'CLAUDE.md'), 'utf8'),
    force,
  )) created.push('CLAUDE.md');

  // Cursor adapter
  if (writeFileIfNeeded(
    path.join(projectDir, '.cursor', 'rules', 'company.mdc'),
    fs.readFileSync(path.join(PLUGIN_ROOT, '.cursor', 'rules', 'company.mdc'), 'utf8'),
    force,
  )) created.push('.cursor/rules/company.mdc');
  mergeMcpFile(path.join(projectDir, '.cursor', 'mcp.json'), mcpScript, projectDir);
  created.push('.cursor/mcp.json');

  // Windsurf & Universal AGENTS.md
  if (writeFileIfNeeded(
    path.join(projectDir, '.windsurf', 'rules', 'company.md'),
    fs.readFileSync(path.join(PLUGIN_ROOT, '.windsurf', 'rules', 'company.md'), 'utf8'),
    force,
  )) created.push('.windsurf/rules/company.md');
  if (writeFileIfNeeded(
    path.join(projectDir, 'AGENTS.md'),
    fs.readFileSync(path.join(PLUGIN_ROOT, 'AGENTS.md'), 'utf8'),
    force,
  )) created.push('AGENTS.md');

  console.log(`[company] Initialized single-office plugin v3.0.0 in ${projectDir}`);
  console.log(`  .company/: .gitignore, project-brief.json, office-state.json`);
  console.log(`  Adapters : ${created.join(', ')}`);
  console.log(`  Scout    : ${scout.lineCount} lines (~${scout.approxTokens} tokens, suggested type: ${scout.suggestedType})`);
}

function runScout(projectDir, asJson) {
  const scout = scoutProject(projectDir);
  if (asJson) console.log(JSON.stringify(scout, null, 2));
  else console.log(scout.projectContextPack);
}

function runStatus(projectDir, asJson) {
  const dataDir = path.join(projectDir, '.company');
  const briefPath = path.join(dataDir, 'project-brief.json');
  const statePath = path.join(dataDir, 'office-state.json');
  const serverPath = path.join(dataDir, 'server.json');
  const initialized = fs.existsSync(briefPath);
  const brief = initialized ? JSON.parse(fs.readFileSync(briefPath, 'utf8')) : null;
  const officeState = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : null;
  const server = fs.existsSync(serverPath) ? JSON.parse(fs.readFileSync(serverPath, 'utf8')) : null;

  const summary = {
    version: '3.0.0',
    projectRoot: projectDir,
    initialized,
    projectName: brief?.projectName || path.basename(projectDir),
    projectType: brief?.projectType || null,
    budgetTier: brief?.budgetTier || null,
    seatedAgents: officeState ? Object.keys(officeState.agents || {}) : (brief?.seatedAgentIds || []),
    taskCount: officeState ? (officeState.tasks || []).length : 0,
    serverUrl: server?.url || null,
  };

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Company Single-Office Plugin v3.0.0`);
    console.log(`  Project : ${summary.projectName} (${projectDir})`);
    console.log(`  Status  : ${summary.initialized ? 'Initialized' : 'Not initialized (run: company init --project <dir>)'}`);
    if (summary.projectType) console.log(`  Type    : ${summary.projectType} | Budget: ${summary.budgetTier}`);
    console.log(`  Seated  : ${summary.seatedAgents.length} / 16 desks (${summary.seatedAgents.join(', ') || 'none'})`);
    if (summary.serverUrl) console.log(`  Server  : ${summary.serverUrl}`);
  }
}

async function runOpen(projectDir, port, noOpen) {
  const srv = await startOfficeServer({ projectRoot: projectDir, port });
  console.log(`[company] Voxel Single Office running at ${srv.url}`);
  console.log(`[company] Project workspace: ${projectDir}`);
  if (!noOpen) {
    const opener = process.platform === 'darwin' ? 'open' : (process.platform === 'win32' ? 'start' : 'xdg-open');
    try {
      spawn(opener, [srv.url], { detached: true, stdio: 'ignore' }).unref();
    } catch {
      // Headless environment — URL already printed
    }
  }
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv);
  if (cmd === 'init') runInit(flags.project, flags.force);
  else if (cmd === 'scout') runScout(flags.project, flags.json);
  else if (cmd === 'status') runStatus(flags.project, flags.json);
  else if (cmd === 'open' || cmd === 'start') await runOpen(flags.project, flags.port, flags.noOpen);
  else {
    console.error(`Unknown command: ${cmd}. Use: company init | open | scout | status [--project <dir>]`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`[company] Error: ${err?.message || err}`);
  process.exit(1);
});
