// Per-project single-company runtime state store (v3.0.0).
// Stores state inside <projectRoot>/.company/:
//   - project-brief.json (shareable project context & team config)
//   - office-state.json  (runtime desks, tasks, chats, usage ledger, decision log)
//   - .gitignore         (ignores transient runtime files)

import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  buildTradeOffOptions,
  normalizeProjectType,
  recommendBlueprint,
} from '../public/js/staffing-advisor.js';
import {
  BUDGET_TIERS,
  DEPARTMENTS,
  MAX_DESKS,
  PERSONALITIES,
  ROLES,
  getBudgetTierSpec,
  getDepartmentSpec,
  getRoleSpec,
  normalizeRoleId,
} from './roles.mjs';

const DEFAULT_GITIGNORE = `# Transient runtime files (do not commit)
office-state.json
server.json
events.jsonl
*.log
`;

const TOKEN_RATES_PER_1K = {
  'Tier 1 (Brain)': 0.006,
  'Tier 2 (Hands)': 0.002,
  'Tier 3 / Gate': 0.0005,
};

function safeReadJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function globPrefixOverlap(a = [], b = []) {
  const clean = (g) => String(g || '').replace(/^\.\//, '').replace(/\/\*+$/, '').replace(/\*+$/, '').trim();
  const overlaps = [];
  for (const ga of a) {
    const ca = clean(ga);
    if (!ca) continue;
    for (const gb of b) {
      const cb = clean(gb);
      if (!cb) continue;
      if (ca === cb || ca.startsWith(cb) || cb.startsWith(ca)) {
        overlaps.push(`${ga} ↔ ${gb}`);
      }
    }
  }
  return overlaps;
}

export class CompanyStateStore extends EventEmitter {
  constructor(optionsOrDir = {}) {
    super();
    const opts = typeof optionsOrDir === 'string'
      ? { dataDir: optionsOrDir, projectRoot: path.dirname(optionsOrDir) }
      : (optionsOrDir || {});

    this.projectRoot = path.resolve(opts.projectRoot || process.env.COMPANY_PROJECT_ROOT || process.cwd());
    this.dataDir = path.resolve(opts.dataDir || path.join(this.projectRoot, '.company'));
    this.briefFile = path.join(this.dataDir, 'project-brief.json');
    this.stateFile = path.join(this.dataDir, 'office-state.json');
    this.gitignoreFile = path.join(this.dataDir, '.gitignore');
    this.saveTimer = null;

    this.ensureDataDir();
    this.state = this.loadState();
  }

  ensureDataDir() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (!fs.existsSync(this.gitignoreFile)) {
      try {
        fs.writeFileSync(this.gitignoreFile, DEFAULT_GITIGNORE, 'utf8');
      } catch {
        // Ignore read-only filesystem edge case
      }
    }
  }

  buildAgentRecord(roleOrId, overrides = {}) {
    const spec = getRoleSpec(typeof roleOrId === 'string' ? roleOrId : roleOrId?.id) || null;
    const id = overrides.id || spec?.id || `custom_${randomUUID().slice(0, 6)}`;
    const department = getDepartmentSpec(overrides.department || spec?.department)?.id || 'software';
    const personality = PERSONALITIES[overrides.personality]
      ? overrides.personality
      : (spec?.defaultPersonality || 'Pragmatic Builder');
    const modelTier = overrides.modelTier || spec?.modelTier || 'Tier 2 (Hands)';
    const usedDesks = new Set(Object.values(this.state?.agents || {}).map((a) => a.deskIndex));
    let deskIndex = Number.isInteger(overrides.deskIndex) ? overrides.deskIndex : (spec?.deskIndex ?? 0);
    if (usedDesks.has(deskIndex)) {
      for (let i = 0; i < MAX_DESKS; i += 1) {
        if (!usedDesks.has(i)) {
          deskIndex = i;
          break;
        }
      }
    }

    return {
      id,
      name: overrides.name || spec?.name || id,
      title: overrides.title || spec?.title || 'Specialist',
      department,
      deskIndex,
      personality,
      modelTier,
      llmModel: overrides.llmModel || spec?.llmModel || 'Carbon / Sonnet / flash',
      status: overrides.status || 'idle',
      zone: overrides.zone || 'desk',
      bubble: overrides.bubble || spec?.defaultBubble || '💬',
      activity: overrides.activity || spec?.defaultActivity || 'Ready for instructions',
      activeFile: overrides.activeFile || '',
      brief: overrides.brief || spec?.specialty || '',
      palette: overrides.palette || spec?.palette || { hair: '#27272a', skin: '#f1c7a5', shirt: '#3b82f6', accent: '#dbeafe', pants: '#1e293b' },
      portrait: overrides.portrait || spec?.portrait || './assets/portraits/worker.png',
      unreadCount: Number(overrides.unreadCount || 0),
      sharedBriefVersion: Number(overrides.sharedBriefVersion || 1),
      usage: {
        inputTokens: Number(overrides.usage?.inputTokens || 0),
        outputTokens: Number(overrides.usage?.outputTokens || 0),
        totalTokens: Number(overrides.usage?.totalTokens || 0),
        calls: Number(overrides.usage?.calls || 0),
        estimatedUsd: Number(overrides.usage?.estimatedUsd || 0),
        idleParkedCount: Number(overrides.usage?.idleParkedCount || 0),
      },
      seatedAt: overrides.seatedAt || new Date().toISOString(),
    };
  }

  createDefaultBrief(projectRoot = this.projectRoot) {
    const bp = recommendBlueprint({ projectType: 'web_saas', budgetTier: 'balanced_mid' });
    return {
      schemaVersion: '3.0.0',
      projectName: path.basename(projectRoot) || 'My Project',
      projectType: 'web_saas',
      vision: 'Build a focused, clean product with one dedicated single-office team and zero wasted tokens.',
      audience: 'End users & stakeholders',
      goal: 'Run 3-Round Interview, review Calcifer red-team risks, and ship verified increments.',
      features: ['Core happy path', 'Clean responsive UX', 'Automated tests'],
      designNotes: 'Minimal, accessible, fast-loading interface.',
      techStack: ['Node.js', 'HTML/CSS/JS'],
      nonGoals: ['No multi-building clutter', 'No native /swarm token bloat'],
      edgeCases: ['Empty state', 'Offline/static fallback', 'Invalid inputs'],
      budgetTier: 'balanced_mid',
      approvalGates: ['Before starting Wave 2 edits', 'Before marking sprint done'],
      contextPack: `# Project Context Pack — ${path.basename(projectRoot)}\nRoot: ${projectRoot}\nScout Policy: Run company_scout_project once to populate.`,
      seatedAgentIds: bp.seatedAgentIds,
      personalities: Object.fromEntries(bp.seatedAgentIds.map((id) => [id, ROLES[id]?.defaultPersonality || 'Pragmatic Builder'])),
      version: 1,
      updatedAt: new Date().toISOString(),
    };
  }

  createDefaultState(existingBrief = null) {
    const brief = existingBrief || this.createDefaultBrief();
    const agents = {};
    const seatedIds = Array.isArray(brief.seatedAgentIds) && brief.seatedAgentIds.length
      ? brief.seatedAgentIds.slice(0, MAX_DESKS)
      : ['po', 'architect', 'critic', 'ui_designer', 'fe_dev', 'be_dev', 'qa_lead'];

    for (const rawId of seatedIds) {
      const id = normalizeRoleId(rawId);
      const spec = getRoleSpec(id);
      if (!spec) continue;
      const personality = brief.personalities?.[id] || spec.defaultPersonality;
      agents[id] = {
        id,
        name: spec.name,
        title: spec.title,
        department: spec.department,
        deskIndex: spec.deskIndex,
        personality,
        modelTier: spec.modelTier,
        llmModel: spec.llmModel,
        status: id === 'qa_lead' ? 'idle' : (['po', 'critic'].includes(id) ? 'war_room' : 'idle'),
        zone: ['po', 'critic'].includes(id) ? 'war_room' : (id === 'qa_lead' ? 'lounge' : 'desk'),
        bubble: id === 'qa_lead' ? '☕' : spec.defaultBubble,
        activity: id === 'qa_lead' ? 'Standing by in Coffee Lounge (0 tokens)' : spec.defaultActivity,
        activeFile: '',
        brief: spec.specialty,
        palette: spec.palette,
        portrait: spec.portrait,
        unreadCount: 0,
        sharedBriefVersion: brief.version || 1,
        usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0, calls: 0, estimatedUsd: 0, idleParkedCount: id === 'qa_lead' ? 1 : 0 },
        seatedAt: new Date().toISOString(),
      };
    }

    const chats = {};
    for (const id of Object.keys(agents)) {
      chats[id] = [
        {
          id: `msg_${randomUUID().slice(0, 8)}`,
          sender: 'agent',
          agentId: id,
          text: `Ready on ${brief.projectName} (${brief.projectType}). ${agents[id].brief}`,
          ts: new Date().toISOString(),
        },
      ];
    }

    const departmentChats = {};
    for (const deptId of Object.keys(DEPARTMENTS)) {
      departmentChats[deptId] = [];
    }

    return {
      version: '3.0.0',
      mode: 'demo',
      projectRoot: this.projectRoot,
      lighting: 'day',
      projectBrief: brief,
      departments: DEPARTMENTS,
      agents,
      tasks: [
        {
          id: 'S1',
          title: 'Scout project & align 3-round brief',
          owner: agents.po ? 'po' : Object.keys(agents)[0] || 'po',
          department: 'leadership',
          status: 'done',
          fileGlobs: ['.company/project-brief.json'],
          acceptance: ['projectContextPack <= 45 lines', 'Non-goals locked'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'S2',
          title: 'Architect <=40-line contract & Calcifer pre-mortem',
          owner: agents.critic ? 'critic' : 'architect',
          department: 'leadership',
          status: 'in_progress',
          fileGlobs: ['docs/architecture/**'],
          acceptance: ['Disjoint fileGlobs verified', 'Top risks flagged'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      chats,
      departmentChats,
      directives: [],
      decisionLog: [
        {
          id: `dec_${randomUUID().slice(0, 8)}`,
          source: 'system',
          summary: `Initialized single-office plugin for ${brief.projectName} (${brief.budgetTier}).`,
          ts: new Date().toISOString(),
        },
      ],
      activeOptions: buildTradeOffOptions({
        goal: brief.goal,
        projectType: brief.projectType,
        brief,
      }),
      qaGate: {
        status: 'pending',
        verifier: 'qa_lead',
        command: null,
        checklist: ['All automated tests pass', 'Zero console errors', 'Zero root-absolute URLs in public/'],
        output: '',
        passed: null,
        ranAt: null,
      },
      archivedUsage: [],
      updatedAt: new Date().toISOString(),
    };
  }

  loadState() {
    const savedBrief = safeReadJson(this.briefFile);
    const savedState = safeReadJson(this.stateFile);
    if (savedState && savedState.version === '3.0.0' && savedState.agents && savedState.departments) {
      if (savedBrief) savedState.projectBrief = { ...savedState.projectBrief, ...savedBrief };
      savedState.projectRoot = this.projectRoot;
      savedState.departments = DEPARTMENTS;
      savedState.departmentChats = savedState.departmentChats || {};
      for (const d of Object.keys(DEPARTMENTS)) {
        if (!Array.isArray(savedState.departmentChats[d])) savedState.departmentChats[d] = [];
      }
      savedState.chats = savedState.chats || {};
      savedState.tasks = Array.isArray(savedState.tasks) ? savedState.tasks : [];
      savedState.directives = Array.isArray(savedState.directives) ? savedState.directives : [];
      savedState.decisionLog = Array.isArray(savedState.decisionLog) ? savedState.decisionLog : [];
      savedState.archivedUsage = Array.isArray(savedState.archivedUsage) ? savedState.archivedUsage : [];
      return savedState;
    }
    const fresh = this.createDefaultState(savedBrief || null);
    this.saveNow(fresh);
    return fresh;
  }

  scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 120);
    this.saveTimer.unref?.();
  }

  saveNow(targetState = this.state) {
    try {
      this.ensureDataDir();
      targetState.updatedAt = new Date().toISOString();
      fs.writeFileSync(this.briefFile, `${JSON.stringify(targetState.projectBrief, null, 2)}\n`, 'utf8');
      fs.writeFileSync(this.stateFile, `${JSON.stringify(targetState, null, 2)}\n`, 'utf8');
    } catch {
      // Avoid crashing server if folder disappears during teardown
    }
  }

  emitEvent(type, payload = {}) {
    const ev = { type, ...payload, ts: new Date().toISOString() };
    this.emit('event', ev);
    return ev;
  }

  setMode(mode) {
    this.state.mode = mode === 'live' ? 'live' : 'demo';
    this.scheduleSave();
    this.emitEvent('mode:changed', { mode: this.state.mode });
  }

  setLighting(lighting) {
    if (!['day', 'sunset', 'night'].includes(lighting)) return this.state.lighting;
    this.state.lighting = lighting;
    this.scheduleSave();
    this.emitEvent('lighting:changed', { lighting });
    return lighting;
  }

  saveScoutResult(scout) {
    this.state.projectBrief = {
      ...this.state.projectBrief,
      projectName: this.state.projectBrief.projectName || scout.name,
      contextPack: scout.projectContextPack,
      techStack: scout.stack?.length ? scout.stack : this.state.projectBrief.techStack,
      detectedCommands: scout.commands || {},
      scoutedAt: new Date().toISOString(),
      version: Number(this.state.projectBrief.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    };
    for (const agent of Object.values(this.state.agents)) {
      agent.sharedBriefVersion = this.state.projectBrief.version;
    }
    this.logDecision('scout', `Scouted ${scout.name} (${scout.lineCount} lines, ~${scout.approxTokens} tokens, 0 files written).`);
    this.scheduleSave();
    this.emitEvent('project:scouted', { brief: this.state.projectBrief, lineCount: scout.lineCount });
    return this.state.projectBrief;
  }

  setupProject(payload = {}) {
    const rec = recommendBlueprint({
      projectType: payload.projectType || payload.project_type || this.state.projectBrief.projectType,
      budgetTier: payload.budgetTier || payload.budget_tier || this.state.projectBrief.budgetTier,
      goal: payload.goal || payload.vision || this.state.projectBrief.goal,
      seatedAgentIds: payload.seatedAgentIds || payload.seated_agents,
    });

    const nextVersion = Number(this.state.projectBrief.version || 1) + 1;
    const rawPersonalities = payload.personalities || {};
    const seatedIds = rec.seatedAgentIds.map((id) => normalizeRoleId(id)).filter((id) => Boolean(ROLES[id]));
    const personalities = {};
    for (const id of seatedIds) {
      personalities[id] = PERSONALITIES[rawPersonalities[id]]
        ? rawPersonalities[id]
        : (this.state.agents[id]?.personality || ROLES[id].defaultPersonality);
    }

    const toArray = (v, fallback) => {
      if (Array.isArray(v)) return v.map((s) => String(s).trim()).filter(Boolean);
      if (typeof v === 'string' && v.trim()) return v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      return fallback;
    };

    const brief = {
      ...this.state.projectBrief,
      schemaVersion: '3.0.0',
      projectName: String(payload.projectName || payload.project_name || this.state.projectBrief.projectName || path.basename(this.projectRoot)).trim(),
      projectType: normalizeProjectType(rec.projectType),
      vision: String(payload.vision ?? this.state.projectBrief.vision).trim(),
      audience: String(payload.audience ?? this.state.projectBrief.audience).trim(),
      goal: String(payload.goal ?? this.state.projectBrief.goal).trim(),
      features: toArray(payload.features, this.state.projectBrief.features),
      designNotes: String(payload.designNotes ?? payload.design_notes ?? this.state.projectBrief.designNotes).trim(),
      techStack: toArray(payload.techStack ?? payload.tech_stack, this.state.projectBrief.techStack),
      nonGoals: toArray(payload.nonGoals ?? payload.non_goals, this.state.projectBrief.nonGoals),
      edgeCases: toArray(payload.edgeCases ?? payload.edge_cases, this.state.projectBrief.edgeCases),
      budgetTier: rec.budgetTier,
      approvalGates: toArray(payload.approvalGates ?? payload.approval_gates, this.state.projectBrief.approvalGates),
      seatedAgentIds: seatedIds,
      personalities,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };

    // Archive usage for agents being unseated so history is never lost
    const nextSet = new Set(seatedIds);
    for (const [oldId, oldAgent] of Object.entries(this.state.agents)) {
      if (!nextSet.has(oldId) && oldAgent.usage?.totalTokens > 0) {
        this.state.archivedUsage.push({
          id: oldId,
          name: oldAgent.name,
          title: oldAgent.title,
          department: oldAgent.department,
          reason: 'Unseated during Project Setup',
          usage: { ...oldAgent.usage },
          archivedAt: new Date().toISOString(),
        });
      }
    }

    const nextAgents = {};
    for (const id of seatedIds.slice(0, MAX_DESKS)) {
      const existing = this.state.agents[id];
      const spec = getRoleSpec(id);
      if (existing) {
        nextAgents[id] = {
          ...existing,
          personality: personalities[id],
          sharedBriefVersion: nextVersion,
        };
      } else if (spec) {
        nextAgents[id] = this.buildAgentRecord(id, {
          personality: personalities[id],
          sharedBriefVersion: nextVersion,
          zone: ['po', 'critic'].includes(id) ? 'war_room' : 'desk',
          status: ['po', 'critic'].includes(id) ? 'war_room' : 'idle',
        });
      }
      if (!Array.isArray(this.state.chats[id])) {
        this.state.chats[id] = [
          {
            id: `msg_${randomUUID().slice(0, 8)}`,
            sender: 'agent',
            agentId: id,
            text: `Seated for ${brief.projectName} (${brief.projectType}) — synced on shared projectBrief v${nextVersion}.`,
            ts: new Date().toISOString(),
          },
        ];
      }
    }

    this.state.projectBrief = brief;
    this.state.agents = nextAgents;
    this.state.activeOptions = buildTradeOffOptions({
      goal: brief.goal,
      projectType: brief.projectType,
      brief,
      seatedAgentIds: seatedIds,
    });
    this.logDecision('setup', `Configured ${brief.projectName} (${brief.projectType}) with ${seatedIds.length} agents & budget ${brief.budgetTier}.`);
    this.scheduleSave();
    this.emitEvent('project:setup', { snapshot: this.getSnapshot() });
    return {
      ok: true,
      projectBrief: brief,
      blueprint: rec.blueprint,
      seatedCount: seatedIds.length,
      activeOptions: this.state.activeOptions,
      snapshot: this.getSnapshot(),
    };
  }

  updateProjectBrief(patch = {}) {
    const nextVersion = Number(this.state.projectBrief.version || 1) + 1;
    const updated = { ...this.state.projectBrief };
    const mapKeys = {
      project_name: 'projectName',
      projectName: 'projectName',
      project_type: 'projectType',
      projectType: 'projectType',
      vision: 'vision',
      audience: 'audience',
      goal: 'goal',
      features: 'features',
      design_notes: 'designNotes',
      designNotes: 'designNotes',
      tech_stack: 'techStack',
      techStack: 'techStack',
      non_goals: 'nonGoals',
      nonGoals: 'nonGoals',
      edge_cases: 'edgeCases',
      edgeCases: 'edgeCases',
      budget_tier: 'budgetTier',
      budgetTier: 'budgetTier',
      approval_gates: 'approvalGates',
      approvalGates: 'approvalGates',
    };
    for (const [k, v] of Object.entries(patch)) {
      const dest = mapKeys[k];
      if (!dest || v === undefined) continue;
      if (dest === 'projectType') updated[dest] = normalizeProjectType(v);
      else if (dest === 'budgetTier') updated[dest] = BUDGET_TIERS[v] ? v : updated.budgetTier;
      else updated[dest] = v;
    }
    updated.version = nextVersion;
    updated.updatedAt = new Date().toISOString();
    this.state.projectBrief = updated;
    for (const agent of Object.values(this.state.agents)) {
      agent.sharedBriefVersion = nextVersion;
    }
    const note = patch.decision_note || patch.decisionNote || `Updated projectBrief v${nextVersion}.`;
    this.logDecision('po_sync', note);
    this.scheduleSave();
    this.emitEvent('project:brief', { projectBrief: updated });
    return updated;
  }

  hireAgent(payload = {}) {
    const currentCount = Object.keys(this.state.agents).length;
    if (currentCount >= MAX_DESKS) {
      throw new Error(`Office is at full capacity (${MAX_DESKS} desks). Fire a seat before hiring.`);
    }
    const rawId = payload.agent_id || payload.agentId || payload.roleId || payload.id || '';
    const normId = rawId ? normalizeRoleId(rawId) : '';
    let id = normId;
    if (!id || this.state.agents[id]) {
      // Pick first unseated canonical role in requested department if possible
      const dept = getDepartmentSpec(payload.department);
      const candidates = dept ? dept.seatIds : Object.keys(ROLES);
      const free = candidates.find((cid) => !this.state.agents[cid]);
      id = free || `${normId || 'specialist'}_${randomUUID().slice(0, 4)}`;
    }

    const spec = getRoleSpec(normId || id);
    const agent = this.buildAgentRecord(spec || id, {
      id,
      name: payload.name || spec?.name || id,
      title: payload.title || spec?.title || 'Specialist',
      department: payload.department || spec?.department || 'software',
      personality: payload.personality || spec?.defaultPersonality || 'Pragmatic Builder',
      modelTier: payload.model_tier || payload.modelTier || spec?.modelTier || 'Tier 2 (Hands)',
      llmModel: payload.llmModel || spec?.llmModel || 'Carbon / Sonnet / flash',
      brief: payload.brief || spec?.specialty || 'Support the active project sprint.',
      deskIndex: Number.isInteger(payload.deskIndex) ? payload.deskIndex : undefined,
      sharedBriefVersion: this.state.projectBrief.version || 1,
    });

    this.state.agents[agent.id] = agent;
    if (!this.state.projectBrief.seatedAgentIds.includes(agent.id)) {
      this.state.projectBrief.seatedAgentIds.push(agent.id);
    }
    this.state.projectBrief.personalities[agent.id] = agent.personality;
    this.state.chats[agent.id] = [
      {
        id: `msg_${randomUUID().slice(0, 8)}`,
        sender: 'agent',
        agentId: agent.id,
        text: `Joined ${DEPARTMENTS[agent.department]?.name || agent.department} for ${this.state.projectBrief.projectName}!`,
        ts: new Date().toISOString(),
      },
    ];
    this.logDecision('hire', `Seated ${agent.name} (@${agent.id}, ${agent.personality}) at desk #${agent.deskIndex + 1}.`);
    this.scheduleSave();
    this.emitEvent('agent:hired', { agent });
    return agent;
  }

  fireAgent(agentId, { reason = 'Removed from single office' } = {}) {
    const id = normalizeRoleId(agentId);
    const agent = this.state.agents[id];
    if (!agent) {
      throw new Error(`Agent not seated: ${agentId}`);
    }
    this.state.archivedUsage.push({
      id: agent.id,
      name: agent.name,
      title: agent.title,
      department: agent.department,
      reason,
      usage: { ...agent.usage },
      archivedAt: new Date().toISOString(),
    });
    delete this.state.agents[id];
    this.state.projectBrief.seatedAgentIds = this.state.projectBrief.seatedAgentIds.filter((x) => x !== id);
    this.logDecision('fire', `Removed ${agent.name} (@${id}) — reason: ${reason}`);
    this.scheduleSave();
    this.emitEvent('agent:fired', { agentId: id, reason });
    return { ok: true, firedId: id, name: agent.name, archivedUsageCount: this.state.archivedUsage.length };
  }

  updateAgentStatus(agentId, patch = {}, { live = false } = {}) {
    if (live) this.state.mode = 'live';
    const id = normalizeRoleId(agentId);
    let agent = this.state.agents[id];
    if (!agent) {
      // Allow status updates to gracefully seat an existing canonical role if under cap
      if (ROLES[id] && Object.keys(this.state.agents).length < MAX_DESKS) {
        agent = this.hireAgent({ agent_id: id });
      } else {
        throw new Error(`Agent not seated: ${agentId}`);
      }
    }

    const nextZone = patch.zone || patch.targetZone || agent.zone;
    const nextStatus = patch.status || agent.status;
    if (nextZone === 'lounge' && agent.zone !== 'lounge') {
      agent.usage.idleParkedCount = Number(agent.usage.idleParkedCount || 0) + 1;
    }

    agent.status = nextStatus;
    agent.zone = nextZone;
    if (patch.activity !== undefined || patch.currentActivity !== undefined) {
      agent.activity = String(patch.activity ?? patch.currentActivity).slice(0, 180);
    }
    if (patch.activeFile !== undefined || patch.active_file !== undefined) {
      agent.activeFile = String(patch.activeFile ?? patch.active_file).slice(0, 160);
    }
    if (patch.bubble) agent.bubble = String(patch.bubble).slice(0, 8);
    else if (nextZone === 'lounge') agent.bubble = '☕';
    else if (nextStatus === 'critique') agent.bubble = '🔥';
    else if (nextStatus === 'qa') agent.bubble = '🧪';
    else if (nextStatus === 'war_room') agent.bubble = '💬';
    else if (nextStatus === 'working') {
      agent.bubble = ['ui_ux', 'game_dev', 'video_prod'].includes(agent.department) ? '🎨' : '⌨️';
    }
    if (patch.personality && PERSONALITIES[patch.personality]) {
      agent.personality = patch.personality;
      this.state.projectBrief.personalities[id] = patch.personality;
    }
    if (Number(patch.tokensDelta || patch.tokens_delta || 0) > 0) {
      const tok = Number(patch.tokensDelta || patch.tokens_delta);
      this.logUsage({ agent_id: id, input_tokens: Math.round(tok * 0.65), output_tokens: Math.round(tok * 0.35), calls: 1 });
    }
    this.scheduleSave();
    this.emitEvent('agent:updated', { agent });
    return agent;
  }

  assignTask(payload = {}) {
    const ownerId = normalizeRoleId(payload.owner || 'fe_dev');
    const owner = this.state.agents[ownerId];
    const department = getDepartmentSpec(payload.department || owner?.department)?.id || 'software';
    const fileGlobs = Array.isArray(payload.file_globs || payload.fileGlobs)
      ? (payload.file_globs || payload.fileGlobs).map((g) => String(g).trim()).filter(Boolean)
      : [];

    // Enforce disjoint fileGlobs awareness across active in_progress tasks
    const conflicts = [];
    if (fileGlobs.length) {
      for (const existing of this.state.tasks) {
        if (existing.status === 'in_progress' && existing.owner !== ownerId && Array.isArray(existing.fileGlobs)) {
          const hits = globPrefixOverlap(fileGlobs, existing.fileGlobs);
          if (hits.length) {
            conflicts.push({ taskId: existing.id, owner: existing.owner, overlaps: hits });
          }
        }
      }
    }

    const id = payload.id || `S${this.state.tasks.length + 1}`;
    const task = {
      id,
      title: String(payload.title || 'Untitled task').trim(),
      owner: ownerId,
      department,
      status: payload.status || 'in_progress',
      fileGlobs,
      acceptance: Array.isArray(payload.acceptance) ? payload.acceptance : [],
      conflicts,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const idx = this.state.tasks.findIndex((t) => t.id === id);
    if (idx >= 0) this.state.tasks[idx] = { ...this.state.tasks[idx], ...task, updatedAt: new Date().toISOString() };
    else this.state.tasks.push(task);

    if (owner && task.status === 'in_progress') {
      this.updateAgentStatus(ownerId, {
        status: ownerId === 'qa_lead' ? 'qa' : (ownerId === 'critic' ? 'critique' : 'working'),
        zone: ownerId === 'po' || ownerId === 'architect' || ownerId === 'critic' ? 'war_room' : 'desk',
        activity: `${task.id}: ${task.title}`,
        activeFile: fileGlobs[0] || '',
      });
    }
    this.logDecision('task', `Assigned ${task.id} (${task.title}) to @${ownerId}${conflicts.length ? ' [WARNING: overlapping fileGlobs]' : ''}.`);
    this.scheduleSave();
    this.emitEvent('task:assigned', { task, conflicts });
    return { task, conflicts };
  }

  updateTask(taskId, patch = {}) {
    const idx = this.state.tasks.findIndex((t) => t.id === taskId);
    if (idx < 0) throw new Error(`Task not found: ${taskId}`);
    const updated = { ...this.state.tasks[idx], ...patch, updatedAt: new Date().toISOString() };
    this.state.tasks[idx] = updated;
    if (updated.status === 'done' && this.state.agents[updated.owner]) {
      this.updateAgentStatus(updated.owner, {
        status: 'idle',
        zone: 'lounge',
        bubble: '☕',
        activity: `${updated.id} shipped — parked in Coffee Lounge (0 tokens)`,
      });
    }
    this.scheduleSave();
    this.emitEvent('task:updated', { task: updated });
    return updated;
  }

  logUsage(entry = {}) {
    const id = normalizeRoleId(entry.agent_id || entry.agentId || 'fe_dev');
    const agent = this.state.agents[id];
    const input = Math.max(0, Number(entry.input_tokens ?? entry.inputTokens ?? 0));
    const output = Math.max(0, Number(entry.output_tokens ?? entry.outputTokens ?? 0));
    const total = input + output || Math.max(0, Number(entry.total_tokens ?? entry.totalTokens ?? 0));
    const calls = Math.max(0, Number(entry.calls ?? 1));
    const tier = entry.model_tier || entry.modelTier || agent?.modelTier || 'Tier 2 (Hands)';
    const rate = TOKEN_RATES_PER_1K[tier] ?? 0.002;
    const usd = Number(((total / 1000) * rate).toFixed(5));

    if (agent) {
      agent.usage.inputTokens += input;
      agent.usage.outputTokens += output;
      agent.usage.totalTokens += total;
      agent.usage.calls += calls;
      agent.usage.estimatedUsd = Number((agent.usage.estimatedUsd + usd).toFixed(5));
    }
    if (entry.note) this.logDecision('usage', `@${id}: ${entry.note} (+${total} tok)`);
    this.scheduleSave();
    this.emitEvent('usage:logged', { agentId: id, totalTokens: total, estimatedUsd: usd });
    return this.getUsageReport();
  }

  recordQaGate(payload = {}) {
    const qa = {
      status: payload.passed === true ? 'passed' : (payload.passed === false ? 'failed' : 'pending'),
      verifier: 'qa_lead',
      command: payload.command || this.state.qaGate?.command || null,
      checklist: Array.isArray(payload.checklist) && payload.checklist.length
        ? payload.checklist
        : this.state.qaGate.checklist,
      output: String(payload.output || '').slice(0, 4000),
      passed: typeof payload.passed === 'boolean' ? payload.passed : null,
      ranAt: new Date().toISOString(),
    };
    this.state.qaGate = qa;
    if (this.state.agents.qa_lead) {
      this.updateAgentStatus('qa_lead', {
        status: qa.passed === true ? 'idle' : 'qa',
        zone: qa.passed === true ? 'lounge' : 'desk',
        bubble: qa.passed === true ? '☕' : '🧪',
        activity: qa.passed === true ? 'QA Gate PASSED — back in Lounge (0 tokens)' : 'QA Gate running checks',
      });
    }
    this.logDecision('qa', `QA Gate ${qa.status.toUpperCase()}${qa.command ? ` (${qa.command})` : ''}.`);
    this.scheduleSave();
    this.emitEvent('qa:updated', { qaGate: qa });
    return qa;
  }

  setActiveOptions(options) {
    this.state.activeOptions = options;
    this.scheduleSave();
    this.emitEvent('options:updated', { activeOptions: options });
    return options;
  }

  appendChat(agentId, msg) {
    const id = normalizeRoleId(agentId);
    if (!Array.isArray(this.state.chats[id])) this.state.chats[id] = [];
    const entry = {
      id: `msg_${randomUUID().slice(0, 8)}`,
      sender: msg.sender || 'user',
      agentId: id,
      text: String(msg.text || ''),
      deliveryStatus: msg.deliveryStatus || 'instant',
      directiveId: msg.directiveId || null,
      poSync: msg.poSync || null,
      ts: new Date().toISOString(),
    };
    this.state.chats[id].push(entry);
    if (this.state.chats[id].length > 100) this.state.chats[id] = this.state.chats[id].slice(-100);
    if (entry.sender === 'agent' && this.state.agents[id]) {
      this.state.agents[id].unreadCount = Number(this.state.agents[id].unreadCount || 0) + 1;
    }
    this.scheduleSave();
    this.emitEvent('chat:message', { agentId: id, message: entry });
    return entry;
  }

  appendDepartmentChat(deptId, msg) {
    const dept = getDepartmentSpec(deptId);
    const id = dept ? dept.id : String(deptId || 'leadership');
    if (!Array.isArray(this.state.departmentChats[id])) this.state.departmentChats[id] = [];
    const entry = {
      id: `dmsg_${randomUUID().slice(0, 8)}`,
      departmentId: id,
      sender: msg.sender || 'user',
      agentId: msg.agentId || null,
      agentName: msg.agentName || (msg.sender === 'user' ? 'CEO' : 'Agent'),
      personality: msg.personality || null,
      text: String(msg.text || ''),
      ts: new Date().toISOString(),
    };
    this.state.departmentChats[id].push(entry);
    if (this.state.departmentChats[id].length > 120) this.state.departmentChats[id] = this.state.departmentChats[id].slice(-120);
    this.scheduleSave();
    this.emitEvent('department:chat', { departmentId: id, message: entry });
    return entry;
  }

  clearUnread(agentId) {
    const id = normalizeRoleId(agentId);
    if (this.state.agents[id]) {
      this.state.agents[id].unreadCount = 0;
      this.scheduleSave();
    }
  }

  queueDirective(agentId, text) {
    const d = {
      id: `dir_${randomUUID().slice(0, 8)}`,
      agentId: normalizeRoleId(agentId),
      text: String(text || ''),
      status: 'pending',
      createdAt: new Date().toISOString(),
      reply: null,
    };
    this.state.directives.push(d);
    this.scheduleSave();
    this.emitEvent('directive:queued', { directive: d });
    return d;
  }

  pollDirectives(agentId = '*') {
    const want = agentId === '*' ? null : normalizeRoleId(agentId);
    const found = this.state.directives.filter((d) => d.status === 'pending' && (!want || d.agentId === want));
    return found;
  }

  replyDirective(agentId, directiveId, reply) {
    const dir = this.state.directives.find((d) => d.id === directiveId);
    if (!dir) throw new Error(`Directive not found: ${directiveId}`);
    dir.status = 'replied';
    dir.reply = String(reply || '');
    dir.repliedAt = new Date().toISOString();
    const msg = this.appendChat(agentId || dir.agentId, {
      sender: 'agent',
      text: dir.reply,
      deliveryStatus: 'replied',
      directiveId: dir.id,
    });
    this.scheduleSave();
    return { ok: true, directive: dir, message: msg };
  }

  logDecision(source, summary) {
    this.state.decisionLog.push({
      id: `dec_${randomUUID().slice(0, 8)}`,
      source,
      summary: String(summary || ''),
      ts: new Date().toISOString(),
    });
    if (this.state.decisionLog.length > 80) this.state.decisionLog = this.state.decisionLog.slice(-80);
  }

  getUsageReport() {
    const tier = getBudgetTierSpec(this.state.projectBrief.budgetTier);
    const activeRows = Object.values(this.state.agents).map((a) => ({
      id: a.id,
      name: a.name,
      title: a.title,
      department: a.department,
      modelTier: a.modelTier,
      zone: a.zone,
      archived: false,
      ...a.usage,
    }));
    const archivedRows = this.state.archivedUsage.map((x) => ({
      id: x.id,
      name: x.name,
      title: x.title,
      department: x.department,
      reason: x.reason,
      archived: true,
      ...x.usage,
    }));
    const allRows = [...activeRows, ...archivedRows];
    const totalTokens = allRows.reduce((s, r) => s + Number(r.totalTokens || 0), 0);
    const totalUsd = Number(allRows.reduce((s, r) => s + Number(r.estimatedUsd || 0), 0).toFixed(5));
    const totalCalls = allRows.reduce((s, r) => s + Number(r.calls || 0), 0);
    const idleCount = Object.values(this.state.agents).filter((a) => a.zone === 'lounge').length;
    const savedByLowUsage = Math.round(idleCount * 6500 + 25000);

    return {
      budgetTier: tier.id,
      budgetLabel: tier.shortLabel,
      tokenCap: tier.tokenCap,
      maxSubagents: tier.maxSubagents,
      totalTokens,
      totalUsd,
      totalCalls,
      capUtilizationPct: Math.min(100, Math.round((totalTokens / tier.tokenCap) * 100)),
      idleZeroTokenSeats: idleCount,
      estimatedSavingsVsSwarmTokens: savedByLowUsage,
      agents: allRows,
    };
  }

  getStats() {
    const seated = Object.values(this.state.agents);
    const usage = this.getUsageReport();
    return {
      seatedCount: seated.length,
      maxDesks: MAX_DESKS,
      workingCount: seated.filter((a) => a.status === 'working' || a.status === 'qa').length,
      warRoomCount: seated.filter((a) => a.zone === 'war_room').length,
      loungeCount: seated.filter((a) => a.zone === 'lounge').length,
      totalTasks: this.state.tasks.length,
      doneTasks: this.state.tasks.filter((t) => t.status === 'done').length,
      totalTokens: usage.totalTokens,
      tokenCap: usage.tokenCap,
      totalUsd: usage.totalUsd,
      qaStatus: this.state.qaGate?.status || 'pending',
    };
  }

  getSnapshot({ includeChats = true } = {}) {
    const snap = {
      version: '3.0.0',
      mode: this.state.mode,
      projectRoot: this.projectRoot,
      lighting: this.state.lighting,
      projectBrief: this.state.projectBrief,
      departments: DEPARTMENTS,
      agents: this.state.agents,
      tasks: this.state.tasks,
      decisionLog: this.state.decisionLog.slice(-20),
      activeOptions: this.state.activeOptions,
      qaGate: this.state.qaGate,
      stats: this.getStats(),
      usage: this.getUsageReport(),
      updatedAt: this.state.updatedAt,
    };
    if (includeChats) {
      snap.chats = this.state.chats;
      snap.departmentChats = this.state.departmentChats;
    }
    return snap;
  }
}
