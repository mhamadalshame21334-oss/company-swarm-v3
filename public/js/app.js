// Main Client Controller for Company Voxel Single Office (v3.0.0)
// 100% relative ./ URLs — works identically on localhost server AND GitHub Pages subpath.

import { OfficeAudioEngine } from './audio-engine.js';
import {
  PERSONALITY_OPTIONS,
  PROJECT_BLUEPRINTS,
  PROJECT_TYPES,
  recommendBlueprint,
} from './staffing-advisor.js';
import { STATIC_ROLES, StaticOfficeSim } from './static-office-sim.js';
import { VoxelOffice3D } from './voxel-office-3d.js';

const ALL_ROLES = STATIC_ROLES;

const state = {
  mode: 'static', // 'live' | 'static'
  snap: null,
  selectedAgentId: null,
  selectedDeptId: 'leadership',
  activeDrawerTab: 'agent',
  armedFireId: null,
  armedFireTimer: null,
  simTimer: null,
  wizStep: 1,
  ws: null,
  audio: new OfficeAudioEngine(),
  sim: new StaticOfficeSim(),
  office: null,
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('toastBanner');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 2800);
}

async function apiGet(relPath) {
  const res = await fetch(`./api/${relPath}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function apiPost(relPath, body = {}) {
  const res = await fetch(`./api/${relPath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(`HTTP ${res.status}: ${raw.slice(0, 80)}`);
  }
  if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function bootstrap() {
  populateStaticSelects();

  state.office = new VoxelOffice3D($('voxelCanvasMount'), {
    onSelectAgent: (id) => openAgentDrawer(id),
    onSelectDepartment: (deptId) => openDeptDrawer(deptId),
    onClickEmptyDesk: (desk) => openHireModal(desk.roleId, desk.deptId),
    onPointerLockChange: (locked) => {
      $('crosshair').hidden = !locked;
      $('btnFpsLock').classList.toggle('active', locked);
      $('btnFpsLock').textContent = locked ? '✕ Exit FPS' : '🎮 FPS Look';
    },
  });

  bindUi();

  try {
    const health = await fetch('./api/health', { signal: AbortSignal.timeout(1200) });
    if (health.ok) {
      state.mode = 'live';
      const snap = await apiGet('state');
      applySnapshot(snap);
      connectWebSocket();
      return;
    }
  } catch {
    // Graceful static fallback for GitHub Pages subpath mode
  }

  state.mode = 'static';
  applySnapshot(state.sim.getSnapshot());
}

function connectWebSocket() {
  try {
    const baseUrl = new URL('./', window.location.href);
    baseUrl.protocol = baseUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(baseUrl.href);
    state.ws = ws;
    ws.onmessage = async (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'snapshot' && msg.snapshot) {
          applySnapshot(msg.snapshot);
        } else if (msg.type === 'event') {
          if (msg.event?.type === 'agent:wave' && msg.event.agentId) {
            state.office.triggerWave(msg.event.agentId);
          }
          const snap = await apiGet('state');
          applySnapshot(snap);
        }
      } catch {
        // Ignore transient parse errors
      }
    };
  } catch {
    // Polling/HTTP fallback still works seamlessly
  }
}

function applySnapshot(snap) {
  state.snap = snap;
  const brief = snap.projectBrief || {};
  $('projectNameLabel').textContent = brief.projectName || 'My Project';
  $('projectTypeBadge').textContent = brief.projectType || 'web_saas';

  const dot = $('modeDot');
  dot.className = 'status-dot';
  if (state.mode === 'static') dot.classList.add('static');
  else if (snap.mode === 'demo') dot.classList.add('demo');

  state.office?.syncState(snap.agents || {}, snap.lighting || 'day');
  renderSeatBar();
  if ($('rightDrawer').classList.contains('open')) {
    if (state.activeDrawerTab === 'agent' && state.selectedAgentId) renderAgentPanel();
    if (state.activeDrawerTab === 'dept') renderDeptPanel();
  }
}

function renderSeatBar() {
  const list = $('seatList');
  list.innerHTML = '';
  const agents = Object.values(state.snap?.agents || {}).sort((a, b) => a.deskIndex - b.deskIndex);
  for (const a of agents) {
    const pill = document.createElement('div');
    pill.className = `seat-pill${state.selectedAgentId === a.id ? ' selected' : ''}`;
    const armed = state.armedFireId === a.id;
    pill.innerHTML = `
      <span class="seat-swatch" style="background:${a.palette?.shirt || '#3b82f6'}"></span>
      <span>${escapeHtml(a.name)}</span>
      <span>${escapeHtml(a.bubble || '')}</span>
      ${a.unreadCount ? `<span class="seat-unread">${a.unreadCount}</span>` : ''}
      <button class="seat-fire${armed ? ' armed' : ''}" data-fire="${a.id}" type="button" title="${armed ? 'Click again to confirm removal' : 'Quick-fire (2 clicks)'}">${armed ? 'Confirm?' : '🔥'}</button>
    `;
    pill.addEventListener('click', (e) => {
      if (e.target.closest('.seat-fire')) return;
      openAgentDrawer(a.id);
    });
    pill.querySelector('.seat-fire').addEventListener('click', (e) => {
      e.stopPropagation();
      handleTwoClickFire(a.id);
    });
    list.appendChild(pill);
  }
}

function handleTwoClickFire(agentId) {
  if (state.armedFireId !== agentId) {
    state.armedFireId = agentId;
    clearTimeout(state.armedFireTimer);
    state.armedFireTimer = setTimeout(() => {
      state.armedFireId = null;
      renderSeatBar();
      updateDrawerFireBtn();
    }, 3500);
    renderSeatBar();
    updateDrawerFireBtn();
    showToast(`Click 🔥 again to remove ${state.snap?.agents?.[agentId]?.name || agentId}`);
    return;
  }
  state.armedFireId = null;
  clearTimeout(state.armedFireTimer);
  fireAgent(agentId);
}

async function fireAgent(agentId) {
  try {
    if (state.mode === 'live') {
      const res = await apiPost(`agents/${encodeURIComponent(agentId)}/fire`, { reason: 'Quick-fire from HUD' });
      applySnapshot(res.snapshot);
    } else {
      applySnapshot(state.sim.fireAgent(agentId));
    }
    if (state.selectedAgentId === agentId) closeDrawer();
    showToast(`Removed @${agentId} (usage archived)`);
  } catch (err) {
    showToast(err.message);
  }
}

function updateDrawerFireBtn() {
  const btn = $('btnDrawerFire');
  if (!btn) return;
  const armed = state.selectedAgentId && state.armedFireId === state.selectedAgentId;
  btn.classList.toggle('armed', Boolean(armed));
  btn.textContent = armed ? '🔥 Confirm?' : '🔥 Fire';
}

function openAgentDrawer(agentId) {
  if (!state.snap?.agents?.[agentId]) return;
  state.selectedAgentId = agentId;
  state.activeDrawerTab = 'agent';
  $('tabAgent').classList.add('active');
  $('tabDept').classList.remove('active');
  $('panelAgent').hidden = false;
  $('panelDept').hidden = true;
  $('rightDrawer').classList.add('open');
  $('rightDrawer').setAttribute('aria-hidden', 'false');
  renderAgentPanel();
  renderSeatBar();
  state.office?.triggerWave(agentId);
}

function openDeptDrawer(deptId) {
  if (deptId && state.snap?.departments?.[deptId]) state.selectedDeptId = deptId;
  state.activeDrawerTab = 'dept';
  $('tabDept').classList.add('active');
  $('tabAgent').classList.remove('active');
  $('panelAgent').hidden = true;
  $('panelDept').hidden = false;
  $('rightDrawer').classList.add('open');
  $('rightDrawer').setAttribute('aria-hidden', 'false');
  $('deptChatSelect').value = state.selectedDeptId;
  renderDeptPanel();
}

function closeDrawer() {
  $('rightDrawer').classList.remove('open');
  $('rightDrawer').setAttribute('aria-hidden', 'true');
}

function renderAgentPanel() {
  const a = state.snap?.agents?.[state.selectedAgentId];
  if (!a) return;
  const dept = state.snap.departments?.[a.department];
  $('agentHero').innerHTML = `
    <div class="hero-title">
      <span class="seat-swatch" style="background:${a.palette?.shirt || '#3b82f6'};width:14px;height:14px;"></span>
      <span>${escapeHtml(a.name)} — ${escapeHtml(a.title)}</span>
    </div>
    <div class="hero-meta">${escapeHtml(dept?.name || a.department)} · ${escapeHtml(a.personality)} · ${escapeHtml(a.zone)}</div>
    <div class="hero-meta">${escapeHtml(a.activity || '')}</div>
  `;
  const b = state.snap.projectBrief || {};
  $('agentBriefChip').textContent = `Shared brief: ${b.projectName} (${b.projectType}) · ${b.budgetTier || 'balanced_mid'}`;
  updateDrawerFireBtn();

  const feed = $('agentChatFeed');
  feed.innerHTML = '';
  for (const m of state.snap.chats?.[a.id] || []) {
    const div = document.createElement('div');
    div.className = `msg ${m.sender}`;
    div.innerHTML = `<div class="msg-author">${m.sender === 'user' ? 'CEO' : escapeHtml(a.name)}</div>${escapeHtml(m.text)}`;
    feed.appendChild(div);
  }
  feed.scrollTop = feed.scrollHeight;
}

function renderDeptPanel() {
  const deptId = state.selectedDeptId;
  const dept = state.snap?.departments?.[deptId];
  const members = Object.values(state.snap?.agents || {}).filter((a) => a.department === deptId);
  $('deptHero').innerHTML = `
    <div class="hero-title">${dept?.icon || '🏢'} ${escapeHtml(dept?.name || deptId)}</div>
    <div class="hero-meta">Seated (${members.length}): ${members.map((m) => escapeHtml(m.name)).join(', ') || 'None seated — click + Hire'}</div>
  `;
  const b = state.snap?.projectBrief || {};
  $('deptBriefChip').textContent = `Shared brief: ${b.projectName} (${b.projectType}) · Replies from all seated members`;

  const feed = $('deptChatFeed');
  feed.innerHTML = '';
  for (const m of state.snap?.departmentChats?.[deptId] || []) {
    const div = document.createElement('div');
    div.className = `msg ${m.sender}`;
    div.innerHTML = `<div class="msg-author">${escapeHtml(m.agentName || (m.sender === 'user' ? 'CEO' : 'Agent'))}</div>${escapeHtml(m.text)}`;
    feed.appendChild(div);
  }
  feed.scrollTop = feed.scrollHeight;
}

function populateStaticSelects() {
  const typeSel = $('setupType');
  typeSel.innerHTML = PROJECT_TYPES.map((t) => `<option value="${t.id}">${t.icon} ${t.label}</option>`).join('');

  const deptSel = $('deptChatSelect');
  deptSel.innerHTML = [
    ['leadership', '🧭 Leadership & Strategy'],
    ['ui_ux', '🎨 UI/UX Design'],
    ['software', '⌨️ Software Engineering'],
    ['game_dev', '🎮 Game Development'],
    ['video_prod', '🎬 Video & Motion'],
    ['qa_ops', '🧪 QA & Coffee Lounge'],
  ].map(([id, label]) => `<option value="${id}">${label}</option>`).join('');

  const roleSel = $('hireRole');
  roleSel.innerHTML = Object.entries(ALL_ROLES)
    .map(([id, r]) => `<option value="${id}">${r.name} — ${r.title} (${r.department})</option>`)
    .join('');

  const persSel = $('hirePersonality');
  persSel.innerHTML = PERSONALITY_OPTIONS.map((p) => `<option value="${p}">${p}</option>`).join('');
}

function openSetupModal() {
  const b = state.snap?.projectBrief || {};
  $('setupName').value = b.projectName || '';
  $('setupType').value = b.projectType || 'web_saas';
  $('setupVision').value = b.vision || '';
  $('setupGoal').value = b.goal || '';
  $('setupFeatures').value = (b.features || []).join(', ');
  $('setupDesign').value = b.designNotes || '';
  $('setupStack').value = (b.techStack || []).join(', ');
  $('setupNonGoals').value = (b.nonGoals || []).join(', ');
  $('setupBudget').value = b.budgetTier || 'balanced_mid';
  state.wizStep = 1;
  renderWizardStep();
  renderSeatPicker();
  $('setupModal').hidden = false;
}

function renderWizardStep() {
  document.querySelectorAll('.wiz-step').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.step) === state.wizStep);
  });
  document.querySelectorAll('.wiz-pane').forEach((el) => {
    el.hidden = Number(el.dataset.pane) !== state.wizStep;
  });
  $('btnWizPrev').hidden = state.wizStep === 1;
  $('btnWizNext').hidden = state.wizStep === 3;
  $('btnWizSave').hidden = state.wizStep !== 3;
}

function renderSeatPicker() {
  const type = $('setupType').value || 'web_saas';
  const bp = PROJECT_BLUEPRINTS[type] || PROJECT_BLUEPRINTS.web_saas;
  $('blueprintRationale').textContent = `Blueprint (${bp.podSize} seats): ${bp.rationale}`;
  const container = $('setupSeatPicker');
  container.innerHTML = '';
  for (const [id, r] of Object.entries(ALL_ROLES)) {
    const checked = bp.seatedAgentIds.includes(id);
    const row = document.createElement('label');
    row.className = 'seat-check-row';
    row.innerHTML = `
      <input type="checkbox" value="${id}" ${checked ? 'checked' : ''} />
      <span><strong>${r.name}</strong> <small style="color:#9ca3af">${r.title}</small></span>
      <select data-pers="${id}">
        ${PERSONALITY_OPTIONS.map((p) => `<option value="${p}" ${p === r.defaultPersonality || p === r.personality ? 'selected' : ''}>${p}</option>`).join('')}
      </select>
    `;
    container.appendChild(row);
  }
}

function openCostModal() {
  const u = state.snap?.usage || { totalTokens: 0, tokenCap: 45000, totalUsd: 0, capUtilizationPct: 0, idleZeroTokenSeats: 0, estimatedSavingsVsSwarmTokens: 25000, budgetLabel: '⚖️ Balanced Mid', agents: [] };
  $('costBody').innerHTML = `
    <div class="stat-grid">
      <div class="stat-card"><small style="color:#9ca3af">Budget Tier</small><strong>${escapeHtml(u.budgetLabel)}</strong></div>
      <div class="stat-card"><small style="color:#9ca3af">Used / Cap</small><strong>${u.totalTokens.toLocaleString()} / ${u.tokenCap.toLocaleString()}</strong></div>
      <div class="stat-card"><small style="color:#9ca3af">Idle 0-Token Seats</small><strong>${u.idleZeroTokenSeats} (saved ~${Math.round(u.estimatedSavingsVsSwarmTokens / 1000)}k)</strong></div>
    </div>
    <div class="cap-bar"><div class="cap-fill" style="width:${Math.max(2, u.capUtilizationPct)}%"></div></div>
    <table class="usage-table">
      <thead><tr><th>Agent</th><th>Dept</th><th>Tokens</th><th>Calls</th><th>Status</th></tr></thead>
      <tbody>
        ${(u.agents || []).map((r) => `
          <tr>
            <td>${escapeHtml(r.name)} (${escapeHtml(r.id)})</td>
            <td>${escapeHtml(r.department)}</td>
            <td>${Number(r.totalTokens || 0).toLocaleString()}</td>
            <td>${Number(r.calls || 0)}</td>
            <td>${r.archived ? 'Archived' : 'Active'}</td>
          </tr>`).join('')}
      </tbody>
    </table>
  `;
  $('costModal').hidden = false;
}

function openOptionsModal() {
  const opts = state.snap?.activeOptions || recommendBlueprint({ projectType: state.snap?.projectBrief?.projectType }).tradeOffOptions;
  $('optionsBody').innerHTML = `
    <p style="margin:0;color:#9ca3af;font-size:12px;">Subject: ${escapeHtml(opts.subject || 'Sprint')}</p>
    ${(opts.options || []).map((o) => `
      <div class="opt-card ${o.recommended ? 'rec' : ''}">
        <h3>${escapeHtml(o.label)}</h3>
        <div class="opt-meta">${escapeHtml(o.estTokens)} · ${escapeHtml(o.estTime)} · Max subagents: ${o.maxSubagents}</div>
        <div>${escapeHtml(o.strategy)}</div>
      </div>`).join('')}
  `;
  $('optionsModal').hidden = false;
}

function openHireModal(prefRole, prefDept) {
  if (prefRole && ALL_ROLES[prefRole]) $('hireRole').value = prefRole;
  else if (prefDept) {
    const match = Object.keys(ALL_ROLES).find((id) => ALL_ROLES[id].department === prefDept && !state.snap?.agents?.[id]);
    if (match) $('hireRole').value = match;
  }
  $('hireModal').hidden = false;
}

function bindUi() {
  // Department tabs glide first-person camera cleanly
  $('deptTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.dept-tab');
    if (!btn) return;
    document.querySelectorAll('.dept-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const dept = btn.dataset.dept;
    state.office?.focusDepartment(dept);
    if (dept !== 'all') state.selectedDeptId = dept;
  });

  // Top bar compact controls
  $('btnCost').addEventListener('click', openCostModal);
  $('btnSetup').addEventListener('click', openSetupModal);
  $('btnHire').addEventListener('click', () => openHireModal());

  $('btnSim').addEventListener('click', async () => {
    if (state.simTimer) {
      clearInterval(state.simTimer);
      state.simTimer = null;
      $('btnSim').textContent = '▶ Sim';
      if (state.mode === 'live') await apiPost('demo/simulate', { action: 'stop' }).catch(() => {});
      return;
    }
    $('btnSim').textContent = '⏸ Sim';
    if (state.mode === 'live') {
      await apiPost('demo/simulate', { action: 'step' }).catch(() => {});
      state.simTimer = setInterval(() => apiPost('demo/simulate', { action: 'step' }).catch(() => {}), 4200);
    } else {
      applySnapshot(state.sim.stepSimulation());
      state.simTimer = setInterval(() => applySnapshot(state.sim.stepSimulation()), 3800);
    }
  });

  $('btnMenu').addEventListener('click', (e) => {
    e.stopPropagation();
    $('menuPopover').hidden = !$('menuPopover').hidden;
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menuPopover') && !e.target.closest('#btnMenu')) $('menuPopover').hidden = true;
  });

  document.querySelectorAll('[data-light]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-light]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.office?.applyLighting(btn.dataset.light);
    });
  });

  $('btnOptionsModal').addEventListener('click', () => { $('menuPopover').hidden = true; openOptionsModal(); });
  $('btnSoundToggle').addEventListener('click', () => {
    const on = state.audio.toggle();
    $('btnSoundToggle').textContent = on ? '🔊 Audio FX: On' : '🔇 Audio FX: Off';
  });
  $('btnResetOffice').addEventListener('click', async () => {
    $('menuPopover').hidden = true;
    if (state.mode === 'live') {
      const res = await apiPost('demo/simulate', { action: 'reset' });
      applySnapshot(res.snapshot);
    } else {
      state.sim = new StaticOfficeSim();
      applySnapshot(state.sim.getSnapshot());
    }
    showToast('Single office reset to default brief');
  });

  // First-person viewport controls
  $('btnToggleView').addEventListener('click', () => {
    const mode = state.office?.toggleOverview();
    $('btnToggleView').textContent = mode === 'overview' ? '🚶 1st Person' : '👁️ Overview';
  });
  $('btnFpsLock').addEventListener('click', () => state.office?.togglePointerLock());

  // Collapsible bottom seat bar
  $('btnToggleSeatbar').addEventListener('click', () => {
    document.body.classList.toggle('seatbar-collapsed');
  });

  // Right Drawer controls
  $('btnCloseDrawer').addEventListener('click', closeDrawer);
  $('tabAgent').addEventListener('click', () => {
    if (state.selectedAgentId) openAgentDrawer(state.selectedAgentId);
    else {
      const first = Object.keys(state.snap?.agents || {})[0];
      if (first) openAgentDrawer(first);
    }
  });
  $('tabDept').addEventListener('click', () => openDeptDrawer(state.selectedDeptId));
  $('deptChatSelect').addEventListener('change', (e) => {
    state.selectedDeptId = e.target.value;
    renderDeptPanel();
  });

  $('btnSendDesk').addEventListener('click', async () => {
    if (!state.selectedAgentId) return;
    if (state.mode === 'live') {
      await apiPost(`agents/${encodeURIComponent(state.selectedAgentId)}/status`, { status: 'working', zone: 'desk' });
      applySnapshot(await apiGet('state'));
    } else {
      state.sim.state.agents[state.selectedAgentId].zone = 'desk';
      state.sim.state.agents[state.selectedAgentId].status = 'working';
      applySnapshot(state.sim.getSnapshot());
    }
  });
  $('btnSendLounge').addEventListener('click', async () => {
    if (!state.selectedAgentId) return;
    if (state.mode === 'live') {
      await apiPost(`agents/${encodeURIComponent(state.selectedAgentId)}/status`, { status: 'idle', zone: 'lounge', bubble: '☕' });
      applySnapshot(await apiGet('state'));
    } else {
      state.sim.state.agents[state.selectedAgentId].zone = 'lounge';
      state.sim.state.agents[state.selectedAgentId].status = 'idle';
      state.sim.state.agents[state.selectedAgentId].bubble = '☕';
      applySnapshot(state.sim.getSnapshot());
    }
  });
  $('btnDrawerFire').addEventListener('click', () => {
    if (state.selectedAgentId) handleTwoClickFire(state.selectedAgentId);
  });

  $('agentChatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('agentChatInput');
    const text = input.value.trim();
    if (!text || !state.selectedAgentId) return;
    input.value = '';
    try {
      if (state.mode === 'live') {
        await apiPost(`agents/${encodeURIComponent(state.selectedAgentId)}/chat`, { message: text });
        applySnapshot(await apiGet('state'));
      } else {
        applySnapshot(state.sim.chatAgent(state.selectedAgentId, text));
      }
      renderAgentPanel();
      state.audio.playChime(659.25, 0.03);
    } catch (err) {
      showToast(err.message);
    }
  });

  $('deptChatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('deptChatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try {
      if (state.mode === 'live') {
        await apiPost(`departments/${encodeURIComponent(state.selectedDeptId)}/chat`, { message: text });
        applySnapshot(await apiGet('state'));
      } else {
        applySnapshot(state.sim.chatDepartment(state.selectedDeptId, text));
      }
      renderDeptPanel();
    } catch (err) {
      showToast(err.message);
    }
  });

  // Modals close buttons + Escape shortcut
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => { $(btn.dataset.close).hidden = true; });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    $('menuPopover').hidden = true;
    ['setupModal', 'costModal', 'optionsModal', 'hireModal'].forEach((id) => { $(id).hidden = true; });
    if ($('rightDrawer').classList.contains('open')) closeDrawer();
  });

  // Project Setup Wizard
  $('setupType').addEventListener('change', renderSeatPicker);
  $('btnWizPrev').addEventListener('click', () => { state.wizStep = Math.max(1, state.wizStep - 1); renderWizardStep(); });
  $('btnWizNext').addEventListener('click', () => { state.wizStep = Math.min(3, state.wizStep + 1); renderWizardStep(); });
  $('btnScoutNow').addEventListener('click', async () => {
    const pre = $('scoutPreview');
    pre.hidden = false;
    if (state.mode === 'live') {
      try {
        const res = await apiPost('project/scout', {});
        pre.textContent = res.scout.projectContextPack;
        if (res.scout.suggestedType) {
          $('setupType').value = res.scout.suggestedType;
          renderSeatPicker();
        }
      } catch (err) {
        pre.textContent = err.message;
      }
    } else {
      pre.textContent = '# Static Mode\nRun `company scout` locally inside your repo for zero-token scanning.';
    }
  });
  $('btnWizSave').addEventListener('click', async () => {
    const seatedAgentIds = [...document.querySelectorAll('#setupSeatPicker input[type="checkbox"]:checked')].map((el) => el.value);
    const personalities = {};
    document.querySelectorAll('#setupSeatPicker select[data-pers]').forEach((el) => { personalities[el.dataset.pers] = el.value; });
    const payload = {
      projectName: $('setupName').value.trim() || 'My Project',
      projectType: $('setupType').value,
      vision: $('setupVision').value.trim(),
      goal: $('setupGoal').value.trim(),
      features: $('setupFeatures').value,
      designNotes: $('setupDesign').value.trim(),
      techStack: $('setupStack').value,
      nonGoals: $('setupNonGoals').value,
      budgetTier: $('setupBudget').value,
      seatedAgentIds,
      personalities,
    };
    try {
      if (state.mode === 'live') {
        const res = await apiPost('project/setup', payload);
        applySnapshot(res.snapshot);
      } else {
        applySnapshot(state.sim.setupProject(payload));
      }
      $('setupModal').hidden = true;
      showToast(`Team seated (${seatedAgentIds.length} desks synced on projectBrief)`);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Hire modal confirm
  $('btnConfirmHire').addEventListener('click', async () => {
    const roleId = $('hireRole').value;
    const personality = $('hirePersonality').value;
    try {
      if (state.mode === 'live') {
        const res = await apiPost('agents/hire', { agent_id: roleId, personality });
        applySnapshot(res.snapshot);
      } else {
        applySnapshot(state.sim.hireAgent({ agent_id: roleId, personality }));
      }
      $('hireModal').hidden = true;
      showToast(`Seated @${roleId} (${personality})`);
    } catch (err) {
      showToast(err.message);
    }
  });
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

bootstrap();
