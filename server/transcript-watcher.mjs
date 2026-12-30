// Live transcript watcher for the single-office plugin (v3.0.0).
// ZERO native /swarm tool tracking — maps file edits, commands, and @mentions to the 16 canonical seats.

import fs from 'node:fs';
import { normalizeRoleId } from './roles.mjs';

function shortPath(p = '') {
  const parts = String(p).replace(/\\/g, '/').split('/');
  return parts.length > 2 ? parts.slice(-2).join('/') : parts.join('/');
}

function extractSummary(args = {}) {
  if (typeof args.Description === 'string' && args.Description) return args.Description;
  if (typeof args.toolSummary === 'string' && args.toolSummary) return args.toolSummary;
  if (typeof args.CommandLine === 'string' && args.CommandLine) return args.CommandLine.slice(0, 100);
  if (typeof args.TargetFile === 'string' && args.TargetFile) return `Editing ${shortPath(args.TargetFile)}`;
  return '';
}

export function inferAgentFromFile(filePath = '', fallback = 'fe_dev') {
  const f = String(filePath).toLowerCase();
  if (/(prd|roadmap|backlog|story|spec|brief)/.test(f)) return 'po';
  if (/(architect|contract|schema|adr)/.test(f)) return 'architect';
  if (/(critic|review|audit|risk)/.test(f)) return 'critic';
  if (/(ux|persona|journey|wireframe)/.test(f)) return 'ux_researcher';
  if (/(token|design-sys|theme\.css|styles\.css)/.test(f)) return 'design_sys';
  if (/(style|css|layout|ui|portrait)/.test(f)) return 'ui_designer';
  if (/(shader|sprite|voxel|pixel|asset)/.test(f)) return 'tech_artist';
  if (/(gameplay|physics|level|game)/.test(f)) return 'gameplay_prog';
  if (/(remotion|ffmpeg|motion|video|edit|timeline)/.test(f)) return 'motion_editor';
  if (/(prompt|eval|llm|model|embed|ai)/.test(f)) return 'ai_eng';
  if (/(server\/|mcp\/|api\/|route|db|auth)/.test(f)) return 'be_dev';
  if (/(test|spec\.|verify|qa)/.test(f)) return 'qa_lead';
  if (/(public\/|src\/|component|app\.js|index\.html)/.test(f)) return 'fe_dev';
  return fallback;
}

export class TranscriptWatcher {
  constructor(store, intervalMs = 1200) {
    this.store = store;
    this.intervalMs = intervalMs;
    this.files = new Map();
    this.timer = null;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.pollAll(), this.intervalMs);
    this.timer.unref?.();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  register(transcriptPath, agentId = 'architect') {
    if (!transcriptPath || typeof transcriptPath !== 'string') return;
    if (!this.files.has(transcriptPath)) {
      this.files.set(transcriptPath, { offset: 0, agentId: normalizeRoleId(agentId) });
    }
  }

  pollAll() {
    for (const [filePath, meta] of this.files.entries()) {
      this.pollFile(filePath, meta);
    }
  }

  pollFile(filePath, meta) {
    try {
      if (!fs.existsSync(filePath)) return;
      const stat = fs.statSync(filePath);
      if (stat.size <= meta.offset) return;
      const readLen = Math.min(stat.size - meta.offset, 128 * 1024);
      const fd = fs.openSync(filePath, 'r');
      const buf = Buffer.alloc(readLen);
      fs.readSync(fd, buf, 0, readLen, meta.offset);
      fs.closeSync(fd);
      meta.offset += readLen;
      const text = buf.toString('utf8');
      for (const line of text.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          this.ingestRecord(JSON.parse(trimmed), meta.agentId);
        } catch {
          // Ignore partial trailing JSON lines
        }
      }
    } catch {
      // Ignore transient read issues
    }
  }

  ingestRecord(rec, defaultAgentId = 'fe_dev') {
    if (!rec || typeof rec !== 'object') return;
    const tool = rec.tool || rec.toolName || rec.name || '';
    const args = rec.args || rec.input || rec.parameters || {};

    if (tool === 'replace_file_content' || tool === 'write_to_file') {
      const file = shortPath(args.TargetFile || 'workspace-file');
      const targetId = inferAgentFromFile(file, defaultAgentId);
      if (!this.store.state.agents[targetId]) return;
      this.store.updateAgentStatus(
        targetId,
        {
          status: 'working',
          zone: 'desk',
          activeFile: file,
          activity: extractSummary(args) || `Editing ${file}`,
        },
        { live: true },
      );
      return;
    }

    if (tool === 'run_command') {
      const cmd = String(args.CommandLine || '').slice(0, 120);
      const isQa = /\b(test|pytest|vitest|jest|verify|lint|check|build)\b/i.test(cmd);
      const targetId = isQa && this.store.state.agents.qa_lead ? 'qa_lead' : defaultAgentId;
      if (!this.store.state.agents[targetId]) return;
      this.store.updateAgentStatus(
        targetId,
        {
          status: isQa ? 'qa' : 'working',
          zone: 'desk',
          bubble: isQa ? '🧪' : '⌨️',
          activity: extractSummary(args) || `Running ${cmd.slice(0, 60)}`,
        },
        { live: true },
      );
    }
  }
}
