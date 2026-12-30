// 1-on-1 Agent & Whole-Department Group Chat Responder (v3.0.0)
// Grounded in the shared state.projectBrief + agent role + personality.
// Automatically logs Silent PO Maya Sync when scope, features, priorities, or decisions change.

import { getDepartmentSpec, getPersonalitySpec, normalizeRoleId } from './roles.mjs';

const SCOPE_CHANGE_RE = /\b(add|remove|drop|cut|change|switch|priority|scope|deadline|budget|feature|mvp|must|defer|instead|new task|lock|decide|decision|approve)\b/i;
const DIRECTIVE_RE = /\b(implement|build|fix|create|refactor|run tests|ship|update|write|delete|deploy)\b/i;

function isScopeDelta(text = '') {
  return SCOPE_CHANGE_RE.test(text);
}

function isActionableDirective(text = '', forceDirective = false) {
  return Boolean(forceDirective || DIRECTIVE_RE.test(text));
}

function buildBriefSummary(brief = {}) {
  const stack = Array.isArray(brief.techStack) ? brief.techStack.slice(0, 4).join(', ') : '';
  const nonGoals = Array.isArray(brief.nonGoals) ? brief.nonGoals.slice(0, 2).join('; ') : '';
  return `${brief.projectName || 'this project'} (${brief.projectType || 'web_saas'}${stack ? `, stack: ${stack}` : ''}${nonGoals ? `, non-goals: ${nonGoals}` : ''})`;
}

function craftAgentReply(agent, state, userMessage, { isGroup = false } = {}) {
  const brief = state.projectBrief || {};
  const personality = getPersonalitySpec(agent.personality);
  const briefRef = buildBriefSummary(brief);
  const taskList = (state.tasks || []).filter((t) => t.owner === agent.id && t.status !== 'done');
  const activeTask = taskList[0] ? `Active task ${taskList[0].id}: "${taskList[0].title}".` : `Zone: ${agent.zone}.`;
  const trimmed = String(userMessage || '').trim();

  if (agent.id === 'critic') {
    return `${personality.opener} Looking at "${trimmed.slice(0, 70)}" for ${briefRef}: (1) verify it doesn't leak past our non-goals, (2) keep the implementation minimal so Wave-3 QA can prove it fast, (3) watch empty/error states before coding.`;
  }
  if (agent.id === 'po') {
    return `${personality.opener} Anchoring "${trimmed.slice(0, 70)}" to ${briefRef}. I'll keep acceptance criteria binary so Sam (@qa_lead) can verify pass/fail without ambiguity. ${activeTask}`;
  }
  if (agent.id === 'architect') {
    return `${personality.opener} For ${briefRef}, I'd keep the contract under 40 lines with strictly disjoint fileGlobs so builders never collide. ${activeTask}`;
  }
  if (agent.id === 'qa_lead') {
    const cmd = brief.detectedCommands?.test || 'automated test suite';
    return `${personality.opener} Ready to verify "${trimmed.slice(0, 60)}" on ${briefRef} using real checks (${cmd}) against Maya's binary checklist — no confidence-only sign-offs.`;
  }
  if (isGroup) {
    return `${personality.opener} From my ${agent.title} seat on ${brief.projectName || 'this project'} (${brief.budgetTier || 'balanced_mid'}): I can handle the ${agent.brief.toLowerCase()} angle cleanly without stepping outside my file slice.`;
  }
  return `${personality.opener} On ${briefRef} — "${trimmed.slice(0, 80)}" fits my ${agent.title} focus (${agent.brief}). ${activeTask} Keep me parked at 0 tokens when you don't need active edits.`;
}

async function optionalGeminiEnhance(agent, brief, userMessage, fallbackReply) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallbackReply;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const model = process.env.COMPANY_GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const prompt = [
      `You are ${agent.name} (${agent.title}), personality: ${agent.personality}.`,
      `Shared Project Brief: ${JSON.stringify({
        projectName: brief.projectName,
        projectType: brief.projectType,
        vision: brief.vision,
        goal: brief.goal,
        techStack: brief.techStack,
        nonGoals: brief.nonGoals,
        budgetTier: brief.budgetTier,
      })}`,
      `User says: "${userMessage}"`,
      `Respond concisely in first person (2 sentences max), grounded strictly in the brief above.`,
    ].join('\n');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: controller.signal,
    });
    if (!res.ok) return fallbackReply;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? text.trim() : fallbackReply;
  } catch {
    return fallbackReply;
  } finally {
    clearTimeout(timer);
  }
}

export async function handleAgentChat(store, agentId, { message, forceDirective = false } = {}) {
  const start = Date.now();
  const id = normalizeRoleId(agentId);
  const agent = store.state.agents[id];
  if (!agent) {
    throw new Error(`Agent not seated in office: ${agentId}`);
  }
  const text = String(message || '').trim();
  if (!text) throw new Error('Message cannot be empty');

  const directive = isActionableDirective(text, forceDirective) ? store.queueDirective(id, text) : null;
  const userMessage = store.appendChat(id, {
    sender: 'user',
    text,
    deliveryStatus: directive ? 'queued' : 'instant',
    directiveId: directive?.id || null,
  });

  const baseReply = craftAgentReply(agent, store.state, text);
  const replyText = directive ? baseReply : await optionalGeminiEnhance(agent, store.state.projectBrief, text, baseReply);

  let poSync = null;
  let finalReply = replyText;
  if (isScopeDelta(text)) {
    poSync = `📝 [PO Maya Sync] Logged scope/decision delta from @${id}: "${text.slice(0, 90)}"`;
    finalReply = `${replyText}\n\n${poSync}`;
    store.logDecision('po_sync', `From 1-on-1 @${id}: ${text.slice(0, 120)}`);
  }

  const agentMessage = store.appendChat(id, {
    sender: 'agent',
    text: finalReply,
    deliveryStatus: directive ? 'queued' : 'instant',
    directiveId: directive?.id || null,
    poSync,
  });

  store.emitEvent('agent:wave', { agentId: id });

  return {
    ok: true,
    agentId: id,
    userMessage,
    agentMessage,
    poSync,
    directive,
    latencyMs: Date.now() - start,
  };
}

export async function handleDepartmentChat(store, deptId, { message } = {}) {
  const dept = getDepartmentSpec(deptId);
  if (!dept) {
    throw new Error(`Unknown department: ${deptId}`);
  }
  const text = String(message || '').trim();
  if (!text) throw new Error('Department chat message cannot be empty');

  const userMessage = store.appendDepartmentChat(dept.id, {
    sender: 'user',
    agentName: 'CEO',
    text,
  });

  const members = Object.values(store.state.agents).filter((a) => a.department === dept.id);
  const replies = [];

  for (const member of members) {
    const body = craftAgentReply(member, store.state, text, { isGroup: true });
    const entry = store.appendDepartmentChat(dept.id, {
      sender: 'agent',
      agentId: member.id,
      agentName: `${member.name} (${member.title})`,
      personality: member.personality,
      text: body,
    });
    replies.push(entry);
    store.emitEvent('agent:wave', { agentId: member.id });
  }

  let poSync = null;
  if (members.length && isScopeDelta(text)) {
    poSync = `📝 [PO Maya Sync] Captured department decision in ${dept.name}: "${text.slice(0, 90)}"`;
    store.appendDepartmentChat(dept.id, {
      sender: 'system',
      agentId: 'po',
      agentName: 'PO Maya Sync',
      text: poSync,
    });
    store.logDecision('po_sync', `Dept ${dept.id}: ${text.slice(0, 120)}`);
  }

  return {
    ok: true,
    departmentId: dept.id,
    departmentName: dept.name,
    userMessage,
    replies,
    poSync,
  };
}
