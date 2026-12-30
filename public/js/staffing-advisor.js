// Pure ESM Staffing Advisor & 7 Researched Project Blueprints (shared by Node server & Browser UI).
// Zero Node-only imports so GitHub Pages static mode and Node backend use identical logic.

export const PROJECT_TYPES = [
  { id: 'web_saas', label: 'Web App / SaaS', icon: '🌐', tagline: 'Full-stack web apps, dashboards, marketplaces & APIs' },
  { id: 'mobile_app', label: 'Mobile App', icon: '📱', tagline: 'iOS / Android / React Native / Flutter client apps' },
  { id: 'game_dev', label: 'Game Development', icon: '🎮', tagline: '2D/3D indie games, interactive worlds & playable prototypes' },
  { id: 'video_prod', label: 'Video & Motion', icon: '🎬', tagline: 'Trailers, motion graphics, demos & Remotion/FFmpeg pipelines' },
  { id: 'ui_ux_design', label: 'UI/UX & Design System', icon: '🎨', tagline: 'Brand UX flows, prototypes, design tokens & component kits' },
  { id: 'ai_backend', label: 'AI / Backend Platform', icon: '🤖', tagline: 'APIs, MCP servers, LLM workflows, evals & data pipelines' },
  { id: 'hybrid', label: 'Hybrid Multi-Disciplinary', icon: '✨', tagline: 'Cross-functional product combining web, brand & custom craft' },
];

export const PERSONALITY_OPTIONS = [
  'Cozy Mentor',
  'Blunt Critic',
  'Socratic Challenger',
  'Pragmatic Builder',
];

export const BUDGET_TIERS_CLIENT = {
  best_usage: {
    id: 'best_usage',
    name: '⚡ Option A: Best Usage',
    shortName: '⚡ Best Usage',
    tokenCap: 15000,
    maxSubagents: 0,
    maxBuilders: 0,
    maxQa: 0,
    recommended: false,
    estTime: 'Sequential in-context',
    summary: '0 subagent spawns; all edits executed in-context with Scout-Once context pack.',
  },
  balanced_mid: {
    id: 'balanced_mid',
    name: '⚖️ Option B: Balanced Mid (Recommended)',
    shortName: '⚖️ Balanced Mid',
    tokenCap: 45000,
    maxSubagents: 3,
    maxBuilders: 2,
    maxQa: 1,
    recommended: true,
    estTime: '~2x faster wall-clock',
    summary: 'Tier 1 contract + Calcifer pre-mortem, up to 2 disjoint builders + 1 independent QA gate.',
  },
  best_time: {
    id: 'best_time',
    name: '🚀 Option C: Best Time',
    shortName: '🚀 Best Time',
    tokenCap: 90000,
    maxSubagents: 5,
    maxBuilders: 4,
    maxQa: 1,
    recommended: false,
    estTime: '~3.5x faster wall-clock',
    summary: 'Up to 4 strictly disjoint file-glob builders in parallel + 1 independent QA gate.',
  },
};

export const PROJECT_BLUEPRINTS = {
  web_saas: {
    id: 'web_saas',
    label: 'Web App / SaaS Pod',
    podSize: 7,
    seatedAgentIds: ['po', 'architect', 'critic', 'ui_designer', 'fe_dev', 'be_dev', 'qa_lead'],
    defaultBudgetTier: 'balanced_mid',
    rationale: 'Balances clean UX, frontend/backend split with disjoint fileGlobs, Calcifer red-teaming, and Wave-3 QA.',
    sampleFileGlobs: {
      ui_designer: ['public/styles.css', 'src/styles/**'],
      fe_dev: ['public/js/**', 'src/components/**', 'src/pages/**'],
      be_dev: ['server/**', 'api/**', 'src/server/**'],
      qa_lead: ['tests/**'],
    },
    interviewRound2Prompts: [
      'Core user flows & must-have screens for v1?',
      'Visual tone, auth/persistence needs, and preferred stack?',
    ],
  },
  mobile_app: {
    id: 'mobile_app',
    label: 'Mobile App Pod',
    podSize: 6,
    seatedAgentIds: ['po', 'architect', 'critic', 'ui_designer', 'fe_dev', 'qa_lead'],
    defaultBudgetTier: 'balanced_mid',
    rationale: 'Focused client-first pod minimizing coordination overhead while keeping offline/device edge cases audited.',
    sampleFileGlobs: {
      ui_designer: ['src/theme/**', 'assets/**'],
      fe_dev: ['src/screens/**', 'src/components/**', 'app/**'],
      qa_lead: ['tests/**', '__tests__/**'],
    },
    interviewRound2Prompts: [
      'Target OS (iOS, Android, or cross-platform React Native/Flutter) and offline needs?',
      'Top 3 daily screens and device capabilities (camera, notifications, biometrics)?',
    ],
  },
  game_dev: {
    id: 'game_dev',
    label: 'Game Dev Pod',
    podSize: 7,
    seatedAgentIds: ['po', 'architect', 'critic', 'game_designer', 'gameplay_prog', 'tech_artist', 'qa_lead'],
    defaultBudgetTier: 'balanced_mid',
    rationale: 'Pairs core gameplay loop design with systems programming, voxel/pixel art, and playtest verification.',
    sampleFileGlobs: {
      game_designer: ['docs/design/**', 'data/levels/**'],
      gameplay_prog: ['src/game/**', 'scripts/**'],
      tech_artist: ['assets/**', 'shaders/**', 'src/render/**'],
      qa_lead: ['tests/**'],
    },
    interviewRound2Prompts: [
      'Core 30-second gameplay loop, controls, and win/loss condition?',
      'Target engine/runtime (Three.js Voxel, Godot, Unity) and art style?',
    ],
  },
  video_prod: {
    id: 'video_prod',
    label: 'Video & Motion Pod',
    podSize: 5,
    seatedAgentIds: ['po', 'critic', 'director', 'motion_editor', 'qa_lead'],
    defaultBudgetTier: 'best_usage',
    rationale: 'Lean 5-seat creative pod keeping narrative hooks sharp, motion edits fast, and export specs verified.',
    sampleFileGlobs: {
      director: ['scripts/**', 'storyboards/**'],
      motion_editor: ['src/scenes/**', 'src/compositions/**'],
      qa_lead: ['tests/**', 'out/**'],
    },
    interviewRound2Prompts: [
      'Target runtime, aspect ratio (16:9 / 9:16), and primary audience hook?',
      'Assets provided (voiceover, brand kit, screen captures) vs generated?',
    ],
  },
  ui_ux_design: {
    id: 'ui_ux_design',
    label: 'UI/UX Design System Pod',
    podSize: 6,
    seatedAgentIds: ['po', 'critic', 'ux_researcher', 'ui_designer', 'design_sys', 'qa_lead'],
    defaultBudgetTier: 'best_usage',
    rationale: 'Research-backed UX flows, visual polish, semantic token discipline, and accessibility verification.',
    sampleFileGlobs: {
      ux_researcher: ['docs/ux/**'],
      ui_designer: ['src/screens/**', 'public/index.html'],
      design_sys: ['src/tokens/**', 'public/styles.css'],
      qa_lead: ['tests/**'],
    },
    interviewRound2Prompts: [
      'Brand personality, color/typography mood, and key user journeys?',
      'Accessibility bar (WCAG AA/AAA) and deliverables (tokens, HTML prototype, components)?',
    ],
  },
  ai_backend: {
    id: 'ai_backend',
    label: 'AI / Backend Platform Pod',
    podSize: 6,
    seatedAgentIds: ['po', 'architect', 'critic', 'be_dev', 'ai_eng', 'qa_lead'],
    defaultBudgetTier: 'balanced_mid',
    rationale: 'Combines API reliability, prompt/eval engineering, Calcifer threat-modeling, and deterministic QA tests.',
    sampleFileGlobs: {
      be_dev: ['server/**', 'api/**'],
      ai_eng: ['prompts/**', 'evals/**', 'src/ai/**'],
      qa_lead: ['tests/**'],
    },
    interviewRound2Prompts: [
      'Primary API/MCP contract, data storage, and latency/token budget constraints?',
      'Evaluation criteria (accuracy, determinism, fallback behavior when offline)?',
    ],
  },
  hybrid: {
    id: 'hybrid',
    label: 'Hybrid Product Pod',
    podSize: 7,
    seatedAgentIds: ['pm', 'po', 'architect', 'critic', 'ui_designer', 'fe_dev', 'qa_lead'],
    defaultBudgetTier: 'balanced_mid',
    rationale: 'Cross-functional 7-seat studio pod with PM coordination, UX polish, builder execution, and QA gate.',
    sampleFileGlobs: {
      ui_designer: ['public/styles.css', 'docs/design/**'],
      fe_dev: ['public/**', 'src/**'],
      qa_lead: ['tests/**'],
    },
    interviewRound2Prompts: [
      'Which disciplines must ship together in v1 (web, game, video, design, or API)?',
      'What single milestone proves the hybrid launch succeeded?',
    ],
  },
};

export function normalizeProjectType(raw = 'web_saas') {
  const key = String(raw || 'web_saas').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (PROJECT_BLUEPRINTS[key]) return key;
  if (key.includes('game')) return 'game_dev';
  if (key.includes('video') || key.includes('motion')) return 'video_prod';
  if (key.includes('mobile') || key.includes('ios') || key.includes('android')) return 'mobile_app';
  if (key.includes('design') || key.includes('ui') || key.includes('ux')) return 'ui_ux_design';
  if (key.includes('ai') || key.includes('backend') || key.includes('api') || key.includes('mcp')) return 'ai_backend';
  if (key.includes('hybrid') || key.includes('multi')) return 'hybrid';
  return 'web_saas';
}

export function recommendBlueprint(answers = {}) {
  const projectType = normalizeProjectType(answers.projectType || answers.project_type || 'web_saas');
  const bp = PROJECT_BLUEPRINTS[projectType] || PROJECT_BLUEPRINTS.web_saas;
  const budgetTier = BUDGET_TIERS_CLIENT[answers.budgetTier || answers.budget_tier]
    ? (answers.budgetTier || answers.budget_tier)
    : bp.defaultBudgetTier;

  const customSeats = Array.isArray(answers.seatedAgentIds || answers.seated_agents)
    ? [...new Set(answers.seatedAgentIds || answers.seated_agents)]
    : [...bp.seatedAgentIds];

  if (!Array.isArray(answers.seatedAgentIds) && !Array.isArray(answers.seated_agents)) {
    for (const core of ['po', 'critic', 'qa_lead']) {
      if (!customSeats.includes(core)) customSeats.push(core);
    }
  }

  const tierSpec = BUDGET_TIERS_CLIENT[budgetTier] || BUDGET_TIERS_CLIENT.balanced_mid;

  return {
    projectType,
    blueprint: bp,
    seatedAgentIds: customSeats.slice(0, 16),
    podSize: customSeats.length,
    budgetTier,
    tierSpec,
    rationale: bp.rationale,
    sampleFileGlobs: bp.sampleFileGlobs,
    interviewRound2Prompts: bp.interviewRound2Prompts,
    tradeOffOptions: buildTradeOffOptions({
      goal: answers.goal || answers.vision || 'Current sprint',
      projectType,
      seatedAgentIds: customSeats,
    }),
  };
}

export function buildTradeOffOptions({ goal = 'Next feature sprint', projectType = 'web_saas', brief = null, feature = '', seatedAgentIds = null } = {}) {
  const type = normalizeProjectType(projectType || brief?.projectType || 'web_saas');
  const bp = PROJECT_BLUEPRINTS[type] || PROJECT_BLUEPRINTS.web_saas;
  const crew = Array.isArray(seatedAgentIds) && seatedAgentIds.length
    ? seatedAgentIds
    : (Array.isArray(brief?.seatedAgentIds) && brief.seatedAgentIds.length ? brief.seatedAgentIds : bp.seatedAgentIds);
  const subject = String(feature || goal || brief?.goal || 'Planned sprint').trim();
  const builders = crew.filter((id) => !['pm', 'po', 'architect', 'critic', 'qa_lead'].includes(id));

  return {
    subject,
    projectType: type,
    generatedAt: new Date().toISOString(),
    options: [
      {
        id: 'best_usage',
        code: 'Option A',
        label: '⚡ Option A: Best Usage',
        recommended: false,
        tokenCap: 15000,
        maxSubagents: 0,
        maxBuilders: 0,
        maxQa: 0,
        estTokens: '6k–15k tokens',
        estTime: 'Sequential (single context, warm cache)',
        crew: ['po', 'critic', ...(builders.slice(0, 1)), 'qa_lead'],
        strategy: 'Zero subagent spawns. Execute Architect contract, Calcifer check, implementation, and QA gate cleanly in-context.',
        bestFor: '1–2 file changes, bug fixes, tight token budgets, and exploratory spikes.',
      },
      {
        id: 'balanced_mid',
        code: 'Option B',
        label: '⚖️ Option B: Balanced Mid (Recommended)',
        recommended: true,
        tokenCap: 45000,
        maxSubagents: 3,
        maxBuilders: 2,
        maxQa: 1,
        estTokens: '18k–45k tokens',
        estTime: '~2x faster wall-clock',
        crew: ['po', 'architect', 'critic', ...(builders.slice(0, 2)), 'qa_lead'],
        strategy: 'Tier 1 <=40-line contract + <=15-line Calcifer pre-mortem, then up to 2 disjoint fileGlob builders + 1 independent QA gate.',
        bestFor: 'Most feature sprints with separate UI + backend or code + docs slices.',
      },
      {
        id: 'best_time',
        code: 'Option C',
        label: '🚀 Option C: Best Time',
        recommended: false,
        tokenCap: 90000,
        maxSubagents: 5,
        maxBuilders: 4,
        maxQa: 1,
        estTokens: '45k–90k tokens',
        estTime: '~3.5x faster wall-clock',
        crew: ['po', 'architect', 'critic', ...(builders.slice(0, 4)), 'qa_lead'],
        strategy: 'Max safe parallelism: up to 4 strictly disjoint fileGlob builders concurrently + 1 independent Wave-3 QA gate.',
        bestFor: 'Large multi-subsystem milestones where speed outweighs token budget.',
      },
    ],
  };
}

export const recommendStaffing = recommendBlueprint;
