// Zero-backend static simulator for GitHub Pages subpath hosting (v3.0.0).
// 100% relative assets, zero network dependency when ./api/health is unreachable.

import { BUDGET_TIERS_CLIENT, buildTradeOffOptions, recommendBlueprint } from './staffing-advisor.js';

const STATIC_DEPARTMENTS = {
  leadership: { id: 'leadership', name: 'Leadership & Strategy', shortName: 'Leadership', icon: '🧭', accent: '#d97706' },
  ui_ux:      { id: 'ui_ux',      name: 'UI/UX Design',          shortName: 'UI/UX',      icon: '🎨', accent: '#db2777' },
  software:   { id: 'software',   name: 'Software Engineering',  shortName: 'Software',   icon: '⌨️', accent: '#2563eb' },
  game_dev:   { id: 'game_dev',   name: 'Game Development',      shortName: 'Game Dev',   icon: '🎮', accent: '#7c3aed' },
  video_prod: { id: 'video_prod', name: 'Video & Motion',        shortName: 'Video',      icon: '🎬', accent: '#ea580c' },
  qa_ops:     { id: 'qa_ops',     name: 'QA & Coffee Lounge',    shortName: 'QA & Lounge',icon: '🧪', accent: '#059669' },
};

const STATIC_ROLES = {
  pm:            { name: 'Nadia',    title: 'Project Manager',      department: 'leadership', deskIndex: 0,  personality: 'Cozy Mentor',        bubble: '💬', palette: { hair: '#3b261d', skin: '#f2c7a5', shirt: '#d97706', pants: '#374151' }, brief: 'Aligns milestones & CEO gates.' },
  po:            { name: 'Maya',     title: 'Product Owner',        department: 'leadership', deskIndex: 1,  personality: 'Socratic Challenger',bubble: '💬', palette: { hair: '#2c1f30', skin: '#f4ccb0', shirt: '#c2410c', pants: '#27272a' }, brief: 'Owns scope, non-goals & binary DoD.' },
  architect:     { name: 'Victor',   title: 'System Architect',     department: 'leadership', deskIndex: 2,  personality: 'Pragmatic Builder',  bubble: '⌨️', palette: { hair: '#475569', skin: '#eed0b8', shirt: '#1d4ed8', pants: '#1e293b' }, brief: 'Writes <=40-line contracts & fileGlobs.' },
  critic:        { name: 'Calcifer', title: 'Red-Team Skeptic',     department: 'leadership', deskIndex: 3,  personality: 'Blunt Critic',       bubble: '🔥', palette: { hair: '#ea580c', skin: '#fde68a', shirt: '#b91c1c', pants: '#450a0a' }, brief: 'Stress-tests risks & cuts bloat.' },
  ux_researcher: { name: 'Sana',     title: 'UX Researcher',        department: 'ui_ux',      deskIndex: 4,  personality: 'Socratic Challenger',bubble: '🎨', palette: { hair: '#231f20', skin: '#e6b89c', shirt: '#be185d', pants: '#334155' }, brief: 'Audits flows & usability.' },
  ui_designer:   { name: 'Leo',      title: 'UI Designer',          department: 'ui_ux',      deskIndex: 5,  personality: 'Cozy Mentor',        bubble: '🎨', palette: { hair: '#92400e', skin: '#f6d5b8', shirt: '#ec4899', pants: '#1f2937' }, brief: 'Crafts clean visual layouts.' },
  design_sys:    { name: 'Iris',     title: 'Design Systems Lead',  department: 'ui_ux',      deskIndex: 6,  personality: 'Pragmatic Builder',  bubble: '🎨', palette: { hair: '#4c1d95', skin: '#f1c7a8', shirt: '#9333ea', pants: '#312e81' }, brief: 'Maintains tokens & contrast.' },
  fe_dev:        { name: 'Tariq',    title: 'Frontend Engineer',    department: 'software',   deskIndex: 7,  personality: 'Pragmatic Builder',  bubble: '⌨️', palette: { hair: '#1e1b18', skin: '#d9a47e', shirt: '#2563eb', pants: '#1e293b' }, brief: 'Builds 3D voxel & web UI.' },
  be_dev:        { name: 'Elena',    title: 'Backend Engineer',     department: 'software',   deskIndex: 8,  personality: 'Pragmatic Builder',  bubble: '⌨️', palette: { hair: '#5c3a21', skin: '#f3ceb1', shirt: '#0284c7', pants: '#0f172a' }, brief: 'Builds APIs, MCP & local state.' },
  ai_eng:        { name: 'Karim',    title: 'AI / ML Engineer',     department: 'software',   deskIndex: 9,  personality: 'Socratic Challenger',bubble: '⌨️', palette: { hair: '#111827', skin: '#d8a57d', shirt: '#0d9488', pants: '#1f2937' }, brief: 'Tunes prompts, evals & caps.' },
  game_designer: { name: 'Sora',     title: 'Game Designer',        department: 'game_dev',   deskIndex: 10, personality: 'Cozy Mentor',        bubble: '🎨', palette: { hair: '#1e3a8a', skin: '#f5d0b5', shirt: '#7c3aed', pants: '#1e1b4b' }, brief: 'Tunes core loops & pacing.' },
  gameplay_prog: { name: 'Jin',      title: 'Gameplay Programmer',  department: 'game_dev',   deskIndex: 11, personality: 'Pragmatic Builder',  bubble: '⌨️', palette: { hair: '#18181b', skin: '#efc8ab', shirt: '#4f46e5', pants: '#1e293b' }, brief: 'Builds controls & collision.' },
  tech_artist:   { name: 'Mei',      title: 'Technical Artist',     department: 'game_dev',   deskIndex: 12, personality: 'Cozy Mentor',        bubble: '🎨', palette: { hair: '#3f2021', skin: '#f4d2b8', shirt: '#a855f7', pants: '#3b0764' }, brief: 'Crafts 16x16 voxel textures.' },
  director:      { name: 'Rami',     title: 'Video Director',       department: 'video_prod', deskIndex: 13, personality: 'Cozy Mentor',        bubble: '🎨', palette: { hair: '#292524', skin: '#dba983', shirt: '#ea580c', pants: '#1c1917' }, brief: 'Scripts hooks & shot lists.' },
  motion_editor: { name: 'Yuna',     title: 'Motion & VFX Editor',  department: 'video_prod', deskIndex: 14, personality: 'Pragmatic Builder',  bubble: '🎨', palette: { hair: '#171717', skin: '#f6d5be', shirt: '#f97316', pants: '#27272a' }, brief: 'Cuts motion & captions.' },
  qa_lead:       { name: 'Sam',      title: 'QA Lead & Verifier',   department: 'qa_ops',     deskIndex: 15, personality: 'Blunt Critic',       bubble: '🧪', palette: { hair: '#451a03', skin: '#e8bc9a', shirt: '#059669', pants: '#064e3b' }, brief: 'Runs real Wave-3 QA checks.' },
};

export class StaticOfficeSim {
  constructor() {
    this.state = this.createInitialState();
    this.simStep = 0;
  }

  createInitialState() {
    const bp = recommendBlueprint({ projectType: 'web_saas', budgetTier: 'balanced_mid' });
    const agents = {};
    for (const id of bp.seatedAgentIds) {
      const r = STATIC_ROLES[id];
      agents[id] = {
        id,
        ...r,
        status: id === 'qa_lead' ? 'idle' : (['po', 'critic'].includes(id) ? 'war_room' : 'working'),
        zone: ['po', 'critic'].includes(id) ? 'war_room' : (id === 'qa_lead' ? 'lounge' : 'desk'),
        bubble: id === 'qa_lead' ? '☕' : r.bubble,
        activity: id === 'qa_lead' ? 'Coffee Lounge (0 tokens)' : r.brief,
        unreadCount: 0,
        usage: { totalTokens: id === 'fe_dev' ? 1850 : (id === 'be_dev' ? 1400 : 0), calls: id === 'fe_dev' || id === 'be_dev' ? 1 : 0, estimatedUsd: 0.0065 },
      };
    }
    const chats = {};
    for (const id of Object.keys(agents)) {
      chats[id] = [{ sender: 'agent', agentId: id, text: `Static demo seat ready on ${agents[id].brief}`, ts: new Date().toISOString() }];
    }
    const departmentChats = Object.fromEntries(Object.keys(STATIC_DEPARTMENTS).map((d) => [d, []]));
    return {
      version: '3.0.0',
      mode: 'static',
      lighting: 'day',
      projectBrief: {
        projectName: 'Voxel Studio Demo',
        projectType: 'web_saas',
        vision: 'Focused single-office Minecraft-style 3D plugin with low-usage swarm laws.',
        goal: 'Discuss ideas first, pick a budget tier, and verify every sprint with QA.',
        techStack: ['Node.js', 'Three.js (core only)', 'HTML/CSS/JS'],
        nonGoals: ['No multi-building clutter', 'No heavy GLBs'],
        budgetTier: 'balanced_mid',
      },
      departments: STATIC_DEPARTMENTS,
      agents,
      chats,
      departmentChats,
      activeOptions: buildTradeOffOptions({ goal: 'Build clean first feature', projectType: 'web_saas' }),
      archivedUsage: [],
      qaGate: { status: 'passed', command: 'node --test tests/plugin.test.mjs', passed: true },
    };
  }

  getSnapshot() {
    const tier = BUDGET_TIERS_CLIENT[this.state.projectBrief.budgetTier] || BUDGET_TIERS_CLIENT.balanced_mid;
    const activeRows = Object.values(this.state.agents).map((a) => ({
      id: a.id, name: a.name, title: a.title, department: a.department, archived: false, ...a.usage,
    }));
    const allRows = [...activeRows, ...this.state.archivedUsage.map((x) => ({ ...x, archived: true }))];
    const totalTokens = allRows.reduce((s, r) => s + (r.totalTokens || 0), 0);
    const loungeCount = Object.values(this.state.agents).filter((a) => a.zone === 'lounge').length;
    return {
      ...this.state,
      usage: {
        budgetTier: tier.id,
        budgetLabel: tier.shortName,
        tokenCap: tier.tokenCap,
        totalTokens,
        totalUsd: Number((totalTokens * 0.000002).toFixed(4)),
        capUtilizationPct: Math.min(100, Math.round((totalTokens / tier.tokenCap) * 100)),
        idleZeroTokenSeats: loungeCount,
        estimatedSavingsVsSwarmTokens: loungeCount * 6500 + 25000,
        agents: allRows,
      },
    };
  }

  setupProject(payload = {}) {
    const rec = recommendBlueprint(payload);
    this.state.projectBrief = {
      ...this.state.projectBrief,
      projectName: payload.projectName || this.state.projectBrief.projectName,
      projectType: rec.projectType,
      vision: payload.vision || this.state.projectBrief.vision,
      goal: payload.goal || this.state.projectBrief.goal,
      budgetTier: rec.budgetTier,
    };
    const nextAgents = {};
    for (const id of rec.seatedAgentIds) {
      const r = STATIC_ROLES[id];
      if (!r) continue;
      nextAgents[id] = {
        id,
        ...r,
        personality: payload.personalities?.[id] || r.personality,
        status: ['po', 'critic'].includes(id) ? 'war_room' : 'idle',
        zone: ['po', 'critic'].includes(id) ? 'war_room' : 'desk',
        activity: r.brief,
        unreadCount: 0,
        usage: { totalTokens: 0, calls: 0, estimatedUsd: 0 },
      };
      if (!this.state.chats[id]) {
        this.state.chats[id] = [{ sender: 'agent', agentId: id, text: `Seated on ${this.state.projectBrief.projectName} (${rec.projectType}).`, ts: new Date().toISOString() }];
      }
    }
    this.state.agents = nextAgents;
    this.state.activeOptions = rec.tradeOffOptions;
    return this.getSnapshot();
  }

  hireAgent({ agent_id, department, personality } = {}) {
    let id = agent_id;
    if (!id || this.state.agents[id]) {
      id = Object.keys(STATIC_ROLES).find((rid) => (!department || STATIC_ROLES[rid].department === department) && !this.state.agents[rid]);
    }
    if (!id || !STATIC_ROLES[id]) throw new Error('All 16 desks are currently filled.');
    const r = STATIC_ROLES[id];
    this.state.agents[id] = {
      id,
      ...r,
      personality: personality || r.personality,
      status: 'idle',
      zone: 'desk',
      activity: r.brief,
      unreadCount: 0,
      usage: { totalTokens: 0, calls: 0, estimatedUsd: 0 },
    };
    this.state.chats[id] = [{ sender: 'agent', agentId: id, text: `Joined ${this.state.projectBrief.projectName}!`, ts: new Date().toISOString() }];
    return this.getSnapshot();
  }

  fireAgent(agentId) {
    const a = this.state.agents[agentId];
    if (!a) return this.getSnapshot();
    this.state.archivedUsage.push({ id: a.id, name: a.name, title: a.title, department: a.department, ...a.usage });
    delete this.state.agents[agentId];
    return this.getSnapshot();
  }

  chatAgent(agentId, message) {
    const a = this.state.agents[agentId];
    if (!a) return null;
    this.state.chats[agentId] = this.state.chats[agentId] || [];
    this.state.chats[agentId].push({ sender: 'user', text: message, ts: new Date().toISOString() });
    const reply = `[${a.personality}] On ${this.state.projectBrief.projectName} (${this.state.projectBrief.projectType}): "${message.slice(0, 70)}" aligns with my ${a.title} scope. 📝 [PO Maya Sync] Noted in static preview.`;
    this.state.chats[agentId].push({ sender: 'agent', agentId, text: reply, ts: new Date().toISOString() });
    return this.getSnapshot();
  }

  chatDepartment(deptId, message) {
    this.state.departmentChats[deptId] = this.state.departmentChats[deptId] || [];
    this.state.departmentChats[deptId].push({ sender: 'user', agentName: 'CEO', text: message, ts: new Date().toISOString() });
    for (const m of Object.values(this.state.agents).filter((a) => a.department === deptId)) {
      this.state.departmentChats[deptId].push({
        sender: 'agent',
        agentId: m.id,
        agentName: `${m.name} (${m.title})`,
        personality: m.personality,
        text: `[${m.personality}] Ready to cover ${m.brief.toLowerCase()} for "${message.slice(0, 50)}" on ${this.state.projectBrief.projectName}.`,
        ts: new Date().toISOString(),
      });
    }
    return this.getSnapshot();
  }

  stepSimulation() {
    this.simStep = (this.simStep + 1) % 3;
    const ids = Object.keys(this.state.agents);
    for (const id of ids) {
      const a = this.state.agents[id];
      if (this.simStep === 0) {
        a.zone = ['po', 'critic', 'architect'].includes(id) ? 'war_room' : 'lounge';
        a.status = a.zone === 'war_room' ? 'war_room' : 'idle';
        a.bubble = a.zone === 'war_room' ? '💬' : '☕';
      } else if (this.simStep === 1) {
        const active = ['fe_dev', 'be_dev', 'ui_designer', 'gameplay_prog'].includes(id);
        a.zone = active ? 'desk' : 'lounge';
        a.status = active ? 'working' : 'idle';
        a.bubble = active ? '⌨️' : '☕';
      } else {
        a.zone = id === 'qa_lead' ? 'desk' : 'lounge';
        a.status = id === 'qa_lead' ? 'qa' : 'idle';
        a.bubble = id === 'qa_lead' ? '🧪' : '☕';
      }
    }
    return this.getSnapshot();
  }
}

export { STATIC_ROLES, STATIC_DEPARTMENTS };
