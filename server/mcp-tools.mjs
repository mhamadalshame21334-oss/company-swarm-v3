// 13-Tool MCP Registry & JSON-RPC 2.0 Dispatcher for Company Single-Office Plugin v3.0.0

import { execSync } from 'node:child_process';
import { buildTradeOffOptions } from '../public/js/staffing-advisor.js';
import { handleAgentChat, handleDepartmentChat } from './chat-responder.mjs';
import { scoutProject } from './project-scout.mjs';

export const MCP_TOOLS = [
  {
    name: 'company_scout_project',
    description: 'Zero-token read-only scan of the target project directory producing a <=45-line projectContextPack shared by all seated agents.',
    inputSchema: {
      type: 'object',
      properties: {
        project_dir: { type: 'string', description: 'Optional project directory (defaults to COMPANY_PROJECT_ROOT / cwd).' },
        max_lines: { type: 'number', description: 'Maximum lines in projectContextPack (10..45, default 45).' },
      },
    },
  },
  {
    name: 'company_setup_project',
    description: 'Stage 2 setup: configure the single office from the 3-round interview, selecting a researched blueprint (4-7 agents) and personalities.',
    inputSchema: {
      type: 'object',
      required: ['project_name', 'project_type'],
      properties: {
        project_name: { type: 'string' },
        project_type: { type: 'string', enum: ['web_saas', 'mobile_app', 'game_dev', 'video_prod', 'ui_ux_design', 'ai_backend', 'hybrid'] },
        vision: { type: 'string' },
        audience: { type: 'string' },
        goal: { type: 'string' },
        features: { type: 'array', items: { type: 'string' } },
        design_notes: { type: 'string' },
        tech_stack: { type: 'array', items: { type: 'string' } },
        non_goals: { type: 'array', items: { type: 'string' } },
        edge_cases: { type: 'array', items: { type: 'string' } },
        budget_tier: { type: 'string', enum: ['best_usage', 'balanced_mid', 'best_time'] },
        approval_gates: { type: 'array', items: { type: 'string' } },
        seated_agents: { type: 'array', items: { type: 'string' } },
        personalities: { type: 'object' },
      },
    },
  },
  {
    name: 'company_get_state',
    description: 'Return the single-office state snapshot including shared projectBrief, 6 departments, seated agents, tasks, QA gate, and usage ledger.',
    inputSchema: {
      type: 'object',
      properties: {
        include_chats: { type: 'boolean', description: 'Include 1-on-1 and department chat transcripts (default false for low tokens).' },
      },
    },
  },
  {
    name: 'company_update_project_brief',
    description: 'Update the shared projectBrief (and log a Silent PO Maya Sync decision entry).',
    inputSchema: {
      type: 'object',
      properties: {
        project_name: { type: 'string' },
        vision: { type: 'string' },
        goal: { type: 'string' },
        features: { type: 'array', items: { type: 'string' } },
        non_goals: { type: 'array', items: { type: 'string' } },
        tech_stack: { type: 'array', items: { type: 'string' } },
        budget_tier: { type: 'string', enum: ['best_usage', 'balanced_mid', 'best_time'] },
        decision_note: { type: 'string' },
      },
    },
  },
  {
    name: 'company_hire_agent',
    description: 'Seat an agent at an open desk (max 16 desks) in the single office with optional personality preset.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string' },
        name: { type: 'string' },
        title: { type: 'string' },
        department: { type: 'string', enum: ['leadership', 'ui_ux', 'software', 'game_dev', 'video_prod', 'qa_ops'] },
        personality: { type: 'string', enum: ['Cozy Mentor', 'Blunt Critic', 'Socratic Challenger', 'Pragmatic Builder'] },
        model_tier: { type: 'string' },
        brief: { type: 'string' },
      },
    },
  },
  {
    name: 'company_fire_agent',
    description: 'Remove a seated agent from the single office while archiving their usage metrics.',
    inputSchema: {
      type: 'object',
      required: ['agent_id'],
      properties: {
        agent_id: { type: 'string' },
        reason: { type: 'string' },
      },
    },
  },
  {
    name: 'company_assign_task',
    description: 'Assign a sprint task with disjoint fileGlobs checking (warns if parallel tasks overlap).',
    inputSchema: {
      type: 'object',
      required: ['title', 'owner'],
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        owner: { type: 'string' },
        department: { type: 'string' },
        status: { type: 'string', enum: ['backlog', 'in_progress', 'qa', 'done'] },
        file_globs: { type: 'array', items: { type: 'string' } },
        acceptance: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'company_agent_status',
    description: 'Update an agent status, zone (desk|war_room|lounge), activity, active file, bubble, or token delta.',
    inputSchema: {
      type: 'object',
      required: ['agent_id'],
      properties: {
        agent_id: { type: 'string' },
        status: { type: 'string', enum: ['idle', 'working', 'war_room', 'qa', 'critique'] },
        zone: { type: 'string', enum: ['desk', 'war_room', 'lounge'] },
        activity: { type: 'string' },
        active_file: { type: 'string' },
        bubble: { type: 'string' },
        tokens_delta: { type: 'number' },
      },
    },
  },
  {
    name: 'company_chat_agent',
    description: 'Send a 1-on-1 message to a seated agent grounded in shared projectBrief (with Silent PO Maya Sync on scope deltas).',
    inputSchema: {
      type: 'object',
      required: ['agent_id', 'message'],
      properties: {
        agent_id: { type: 'string' },
        message: { type: 'string' },
        force_directive: { type: 'boolean' },
      },
    },
  },
  {
    name: 'company_chat_department',
    description: 'Broadcast a CEO message to every seated agent in a department zone and receive grounded responses.',
    inputSchema: {
      type: 'object',
      required: ['department_id', 'message'],
      properties: {
        department_id: { type: 'string', enum: ['leadership', 'ui_ux', 'software', 'game_dev', 'video_prod', 'qa_ops'] },
        message: { type: 'string' },
      },
    },
  },
  {
    name: 'company_present_options',
    description: 'Generate the 3-Tier Trade-Off Matrix (Option A: Best Usage, Option B: Balanced Mid [Recommended], Option C: Best Time) before starting implementation.',
    inputSchema: {
      type: 'object',
      required: ['goal'],
      properties: {
        goal: { type: 'string' },
        project_type: { type: 'string' },
        feature: { type: 'string' },
      },
    },
  },
  {
    name: 'company_log_usage',
    description: 'Record token and tool-call usage for an agent against the active budget tier cap.',
    inputSchema: {
      type: 'object',
      required: ['agent_id'],
      properties: {
        agent_id: { type: 'string' },
        input_tokens: { type: 'number' },
        output_tokens: { type: 'number' },
        model_tier: { type: 'string' },
        calls: { type: 'number' },
        note: { type: 'string' },
      },
    },
  },
  {
    name: 'company_run_qa_gate',
    description: 'Record or execute the independent Wave-3 QA Gate (@qa_lead Sam) against Maya binary checklist.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string' },
        checklist: { type: 'array', items: { type: 'string' } },
        passed: { type: 'boolean' },
        output: { type: 'string' },
        execute: { type: 'boolean', description: 'When true, executes command inside projectRoot and records exit status.' },
      },
    },
  },
];

function toolOk(payload) {
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] };
}

function toolErr(message) {
  return { isError: true, content: [{ type: 'text', text: String(message) }] };
}

export async function callMcpTool(name, args = {}, ctx = {}) {
  const { store, demo, publicUrl } = ctx;
  switch (name) {
    case 'company_scout_project': {
      const target = args.project_dir || store.projectRoot;
      const scout = scoutProject(target, { maxLines: args.max_lines });
      store.saveScoutResult(scout);
      return toolOk({ ...scout, url: publicUrl });
    }
    case 'company_setup_project': {
      if (demo) demo.stop();
      const res = store.setupProject(args);
      const { snapshot, ...summary } = res;
      return toolOk({ ...summary, url: publicUrl, stats: snapshot.stats });
    }
    case 'company_get_state': {
      return toolOk({ url: publicUrl, ...store.getSnapshot({ includeChats: Boolean(args.include_chats) }) });
    }
    case 'company_update_project_brief': {
      const brief = store.updateProjectBrief(args);
      return toolOk({ ok: true, projectBrief: brief });
    }
    case 'company_hire_agent': {
      return toolOk({ ok: true, agent: store.hireAgent(args) });
    }
    case 'company_fire_agent': {
      return toolOk(store.fireAgent(args.agent_id, { reason: args.reason }));
    }
    case 'company_assign_task': {
      return toolOk({ ok: true, ...store.assignTask(args) });
    }
    case 'company_agent_status': {
      const { agent_id, ...patch } = args;
      return toolOk({ ok: true, agent: store.updateAgentStatus(agent_id, patch, { live: true }) });
    }
    case 'company_chat_agent': {
      return toolOk(await handleAgentChat(store, args.agent_id, {
        message: args.message,
        forceDirective: Boolean(args.force_directive),
      }));
    }
    case 'company_chat_department': {
      return toolOk(await handleDepartmentChat(store, args.department_id, { message: args.message }));
    }
    case 'company_present_options': {
      const options = buildTradeOffOptions({
        goal: args.goal,
        projectType: args.project_type || store.state.projectBrief.projectType,
        brief: store.state.projectBrief,
        feature: args.feature || '',
      });
      store.setActiveOptions(options);
      return toolOk({ ok: true, ...options });
    }
    case 'company_log_usage': {
      return toolOk({ ok: true, usage: store.logUsage(args) });
    }
    case 'company_run_qa_gate': {
      let passed = typeof args.passed === 'boolean' ? args.passed : null;
      let output = args.output || '';
      const cmd = args.command || store.state.projectBrief?.detectedCommands?.test || null;
      if (args.execute && cmd) {
        try {
          output = execSync(cmd, {
            cwd: store.projectRoot,
            encoding: 'utf8',
            timeout: 60000,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          passed = true;
        } catch (err) {
          output = `${err.stdout || ''}\n${err.stderr || err.message || ''}`.trim();
          passed = false;
        }
      }
      const qaGate = store.recordQaGate({ command: cmd, checklist: args.checklist, passed, output });
      return toolOk({ ok: true, qaGate });
    }
    default:
      return toolErr(`Unknown tool: ${name}`);
  }
}

export async function handleMcpJsonRpc(msg, ctx) {
  if (!msg || typeof msg !== 'object') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  const { id, method, params } = msg;
  if (method === 'notifications/initialized' || method === 'notifications/cancelled' || id === undefined) {
    return null;
  }
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'company-office', version: '3.0.0' },
      },
    };
  }
  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const result = await callMcpTool(params?.name, params?.arguments || {}, ctx);
      return { jsonrpc: '2.0', id, result };
    } catch (err) {
      return { jsonrpc: '2.0', id, result: toolErr(err?.message || err) };
    }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}
