// Single-Office Low-Usage Sprint Demo Choreographer (v3.0.0)
// Demonstrates the 5 Low-Usage Swarm Laws: Scout-Once -> War Room & Calcifer ->
// Disjoint Parallel Builders -> Independent Wave-3 QA Gate -> 0-Token Lounge Parking.

export class DemoChoreographer {
  constructor(store) {
    this.store = store;
    this.timer = null;
    this.stepIdx = 0;
  }

  safeUpdate(id, patch) {
    if (this.store.state.agents[id]) {
      this.store.updateAgentStatus(id, patch);
    }
  }

  getSteps() {
    return [
      () => {
        this.safeUpdate('po', { status: 'war_room', zone: 'war_room', bubble: '💬', activity: 'Aligning 3-round brief & binary checklist' });
        this.safeUpdate('architect', { status: 'war_room', zone: 'war_room', bubble: '⌨️', activity: 'Drafting <=40-line contract & disjoint fileGlobs' });
        this.safeUpdate('critic', { status: 'critique', zone: 'war_room', bubble: '🔥', activity: 'Pre-mortem audit: cutting bloat & hidden risks' });
        this.safeUpdate('ui_designer', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Waiting in Coffee Lounge (0 tokens)' });
        this.safeUpdate('fe_dev', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Waiting in Coffee Lounge (0 tokens)' });
        this.safeUpdate('be_dev', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Waiting in Coffee Lounge (0 tokens)' });
        this.safeUpdate('qa_lead', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Waiting for Wave-3 QA gate (0 tokens)' });
      },
      () => {
        this.safeUpdate('po', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Brief locked — parked at 0 tokens' });
        this.safeUpdate('architect', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Contract locked — parked at 0 tokens' });
        this.safeUpdate('critic', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Risks noted — parked at 0 tokens' });
        this.safeUpdate('fe_dev', { status: 'working', zone: 'desk', bubble: '⌨️', activity: 'Building voxel-office-3d.js slice', activeFile: 'public/js/voxel-office-3d.js' });
        this.safeUpdate('be_dev', { status: 'working', zone: 'desk', bubble: '⌨️', activity: 'Wiring 13-tool MCP & project-scout.mjs', activeFile: 'server/office-server.mjs' });
        this.store.logUsage({ agent_id: 'fe_dev', input_tokens: 1800, output_tokens: 900, calls: 1 });
        this.store.logUsage({ agent_id: 'be_dev', input_tokens: 1600, output_tokens: 850, calls: 1 });
      },
      () => {
        this.safeUpdate('fe_dev', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Slice complete — parked at 0 tokens' });
        this.safeUpdate('be_dev', { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Slice complete — parked at 0 tokens' });
        this.safeUpdate('qa_lead', { status: 'qa', zone: 'desk', bubble: '🧪', activity: 'Running node --test tests/plugin.test.mjs' });
        this.store.logUsage({ agent_id: 'qa_lead', input_tokens: 700, output_tokens: 350, calls: 1 });
      },
      () => {
        this.store.recordQaGate({
          passed: true,
          command: 'node --test tests/plugin.test.mjs',
          output: 'All single-office v3.0.0 checks green!',
        });
        for (const id of Object.keys(this.store.state.agents)) {
          this.safeUpdate(id, { status: 'idle', zone: 'lounge', bubble: '☕', activity: 'Sprint green — 0-token standby in Lounge' });
        }
      },
    ];
  }

  start(intervalMs = 5500) {
    this.stop();
    this.store.setMode('demo');
    this.stepIdx = 0;
    const steps = this.getSteps();
    steps[this.stepIdx]();
    this.stepIdx = 1;
    this.timer = setInterval(() => {
      if (this.store.state.mode === 'live') {
        this.stop();
        return;
      }
      steps[this.stepIdx % steps.length]();
      this.stepIdx = (this.stepIdx + 1) % steps.length;
    }, intervalMs);
    this.timer.unref?.();
    return { running: true, step: 1, totalSteps: steps.length };
  }

  stepOnce() {
    const steps = this.getSteps();
    const current = this.stepIdx % steps.length;
    steps[current]();
    this.stepIdx = (current + 1) % steps.length;
    return { step: current + 1, totalSteps: steps.length };
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    return { running: false };
  }
}
