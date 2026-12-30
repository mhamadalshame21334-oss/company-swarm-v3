// Zero-token, read-only Node.js project scout.
// Scans a project workspace once and emits a <=45-line (~350-token) projectContextPack
// shared by every seated agent in the single office. Never writes files into the target repo.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const IGNORE_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.company',
  '.venv',
  'venv',
  '__pycache__',
  'target',
  'vendor',
  'coverage',
  '.cache',
  '.turbo',
]);

const EXT_LABELS = {
  '.js': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.jsx': 'JSX',
  '.ts': 'TypeScript',
  '.tsx': 'TSX',
  '.py': 'Python',
  '.rs': 'Rust',
  '.go': 'Go',
  '.java': 'Java',
  '.kt': 'Kotlin',
  '.swift': 'Swift',
  '.dart': 'Dart',
  '.cs': 'C#',
  '.cpp': 'C++',
  '.c': 'C',
  '.gd': 'GDScript',
  '.glsl': 'GLSL',
  '.wgsl': 'WGSL',
  '.html': 'HTML',
  '.css': 'CSS',
  '.scss': 'SCSS',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.md': 'Markdown',
  '.json': 'JSON',
  '.yaml': 'YAML',
  '.yml': 'YAML',
  '.toml': 'TOML',
};

const KEY_FILES = [
  'package.json',
  'tsconfig.json',
  'pyproject.toml',
  'requirements.txt',
  'Cargo.toml',
  'go.mod',
  'pubspec.yaml',
  'project.godot',
  'Dockerfile',
  'docker-compose.yml',
  'Makefile',
  'README.md',
  'plugin.json',
  'gemini-extension.json',
  'CLAUDE.md',
  'GEMINI.md',
  'AGENTS.md',
  '.mcp.json',
  'public/index.html',
  'index.html',
  'src/main.tsx',
  'src/App.tsx',
  'src/index.ts',
  'src/index.js',
  'app/page.tsx',
];

function safeReadJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function safeReadText(filePath, maxBytes = 8192) {
  try {
    return fs.readFileSync(filePath, 'utf8').slice(0, maxBytes);
  } catch {
    return '';
  }
}

function detectGit(root) {
  try {
    const inside = execFileSync('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2500,
    }).trim();
    if (inside !== 'true') {
      return { isRepo: false, branch: null, dirtyCount: 0, recentCommits: [] };
    }
    const branch = execFileSync('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2500,
    }).trim();
    const statusOut = execFileSync('git', ['-C', root, 'status', '--porcelain'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2500,
    }).trim();
    const dirtyCount = statusOut ? statusOut.split('\n').filter(Boolean).length : 0;
    let recentCommits = [];
    try {
      const logOut = execFileSync('git', ['-C', root, 'log', '-n', '3', '--oneline'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2500,
      }).trim();
      recentCommits = logOut ? logOut.split('\n').slice(0, 3) : [];
    } catch {
      // Fresh repo with no commits yet
    }
    return { isRepo: true, branch, dirtyCount, recentCommits };
  } catch {
    return { isRepo: false, branch: null, dirtyCount: 0, recentCommits: [] };
  }
}

function shallowCensus(root) {
  const extCounts = {};
  let fileCount = 0;
  let dirCount = 0;
  const topEntries = [];

  try {
    const entries = fs.readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (IGNORE_DIRS.has(ent.name)) continue;
      topEntries.push(ent.isDirectory() ? `${ent.name}/` : ent.name);
      if (ent.isDirectory()) {
        dirCount += 1;
        const subDir = path.join(root, ent.name);
        try {
          for (const sub of fs.readdirSync(subDir, { withFileTypes: true })) {
            if (IGNORE_DIRS.has(sub.name)) continue;
            if (sub.isFile()) {
              fileCount += 1;
              const ext = path.extname(sub.name).toLowerCase();
              const label = EXT_LABELS[ext];
              if (label) extCounts[label] = (extCounts[label] || 0) + 1;
            } else if (sub.isDirectory()) {
              dirCount += 1;
            }
          }
        } catch {
          // Ignore unreadable subdirectory
        }
      } else if (ent.isFile()) {
        fileCount += 1;
        const ext = path.extname(ent.name).toLowerCase();
        const label = EXT_LABELS[ext];
        if (label) extCounts[label] = (extCounts[label] || 0) + 1;
      }
    }
  } catch {
    // Ignore unreadable root
  }

  const topLangs = Object.entries(extCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([lang, count]) => `${lang} (${count})`);

  return { fileCount, dirCount, topEntries: topEntries.slice(0, 14), topLangs, extCounts };
}

function inferProjectType({ stack, frameworks, root, pkg, topEntries }) {
  const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  const depKeys = Object.keys(deps).join(' ').toLowerCase();
  const entriesStr = topEntries.join(' ').toLowerCase();

  if (
    stack.has('Godot') ||
    stack.has('Unity') ||
    stack.has('Unreal') ||
    /\b(phaser|pixi|kaboom|pygame|bevy|babylonjs)\b/.test(depKeys)
  ) {
    return 'game_dev';
  }
  if (
    /\b(remotion|ffmpeg|fluent-ffmpeg|manim|motion-canvas)\b/.test(depKeys) ||
    fs.existsSync(path.join(root, 'remotion.config.ts'))
  ) {
    return 'video_prod';
  }
  if (
    stack.has('Flutter') ||
    /\b(react-native|expo|capacitor|ionic)\b/.test(depKeys) ||
    (fs.existsSync(path.join(root, 'ios')) && fs.existsSync(path.join(root, 'android')))
  ) {
    return 'mobile_app';
  }
  if (
    /\b(openai|@google\/genai|anthropic|langchain|llama|transformers|torch|fastapi)\b/.test(depKeys) &&
    !frameworks.has('React') &&
    !frameworks.has('Next.js') &&
    !frameworks.has('Vue')
  ) {
    return 'ai_backend';
  }
  if (
    (/\b(storybook|figma|tokens|style-dictionary)\b/.test(depKeys) || entriesStr.includes('tokens')) &&
    !entriesStr.includes('server/')
  ) {
    return 'ui_ux_design';
  }
  if (frameworks.has('Next.js') || frameworks.has('React') || frameworks.has('Vue') || frameworks.has('Svelte') || frameworks.has('Express')) {
    return 'web_saas';
  }
  if (stack.has('Python') || stack.has('Go') || stack.has('Rust')) {
    return 'ai_backend';
  }
  return 'web_saas';
}

export function scoutProject(targetDir = process.cwd(), options = {}) {
  const root = path.resolve(targetDir || process.cwd());
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`Project directory not found: ${root}`);
  }

  const maxLines = Math.min(45, Math.max(10, Number(options.maxLines) || 45));
  const stack = new Set();
  const frameworks = new Set();
  const commands = { test: null, build: null, lint: null, start: null };
  const keyFiles = KEY_FILES.filter((f) => fs.existsSync(path.join(root, f)));
  const pkgPath = path.join(root, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? safeReadJson(pkgPath) : null;
  const name = pkg?.name || path.basename(root);

  if (pkg) {
    stack.add('Node.js');
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    if (deps.typescript || fs.existsSync(path.join(root, 'tsconfig.json'))) stack.add('TypeScript');
    if (deps.react) frameworks.add('React');
    if (deps.next) frameworks.add('Next.js');
    if (deps.vite) frameworks.add('Vite');
    if (deps.vue) frameworks.add('Vue');
    if (deps.svelte) frameworks.add('Svelte');
    if (deps.express) frameworks.add('Express');
    if (deps.fastify) frameworks.add('Fastify');
    if (deps.tailwindcss) frameworks.add('Tailwind');
    if (deps['react-native'] || deps.expo) frameworks.add('React Native');
    if (deps.phaser) frameworks.add('Phaser');
    if (deps.remotion) frameworks.add('Remotion');
    const sc = pkg.scripts || {};
    if (sc.test) commands.test = 'npm test';
    if (sc.build) commands.build = 'npm run build';
    if (sc.lint) commands.lint = 'npm run lint';
    if (sc.start) commands.start = 'npm start';
    else if (sc.dev) commands.start = 'npm run dev';
  }

  if (fs.existsSync(path.join(root, 'pyproject.toml')) || fs.existsSync(path.join(root, 'requirements.txt'))) {
    stack.add('Python');
    const pyText = `${safeReadText(path.join(root, 'pyproject.toml'))}\n${safeReadText(path.join(root, 'requirements.txt'))}`;
    if (/fastapi/i.test(pyText)) frameworks.add('FastAPI');
    if (/django/i.test(pyText)) frameworks.add('Django');
    if (/flask/i.test(pyText)) frameworks.add('Flask');
    if (/pygame/i.test(pyText)) frameworks.add('Pygame');
    if (/pytest/i.test(pyText) && !commands.test) commands.test = 'pytest';
  }
  if (fs.existsSync(path.join(root, 'Cargo.toml'))) {
    stack.add('Rust');
    if (!commands.test) commands.test = 'cargo test';
    if (!commands.build) commands.build = 'cargo build';
  }
  if (fs.existsSync(path.join(root, 'go.mod'))) {
    stack.add('Go');
    if (!commands.test) commands.test = 'go test ./...';
    if (!commands.build) commands.build = 'go build ./...';
  }
  if (fs.existsSync(path.join(root, 'pubspec.yaml'))) {
    stack.add('Flutter');
    frameworks.add('Flutter');
    if (!commands.test) commands.test = 'flutter test';
  }
  if (fs.existsSync(path.join(root, 'pom.xml')) || fs.existsSync(path.join(root, 'build.gradle'))) {
    stack.add('Java');
  }
  if (fs.existsSync(path.join(root, 'project.godot'))) {
    stack.add('Godot');
    frameworks.add('Godot');
  }
  if (fs.existsSync(path.join(root, 'Assets')) && fs.existsSync(path.join(root, 'ProjectSettings'))) {
    stack.add('Unity');
    frameworks.add('Unity');
  }
  if (fs.existsSync(path.join(root, 'Dockerfile'))) {
    stack.add('Docker');
  }
  if (fs.existsSync(path.join(root, 'public', 'index.html')) || fs.existsSync(path.join(root, 'index.html'))) {
    if (!stack.size) stack.add('Static Web');
    frameworks.add('Static Web');
  }
  if (fs.existsSync(path.join(root, 'Makefile'))) {
    const mk = safeReadText(path.join(root, 'Makefile'));
    if (!commands.test && /^test:/m.test(mk)) commands.test = 'make test';
    if (!commands.build && /^build:/m.test(mk)) commands.build = 'make build';
  }

  const git = detectGit(root);
  const stats = shallowCensus(root);
  const suggestedType = inferProjectType({ stack, frameworks, root, pkg, topEntries: stats.topEntries });
  const stackArr = [...stack];
  const fwArr = [...frameworks];

  const lines = [
    `# Project Context Pack — ${name}`,
    `Root: ${root}`,
    `Suggested Type: ${suggestedType}`,
    `Stack: ${stackArr.length ? stackArr.join(', ') : 'General / Greenfield'}`,
    `Frameworks: ${fwArr.length ? fwArr.join(', ') : 'None detected'}`,
    `Census (shallow): ${stats.fileCount} files, ${stats.dirCount} dirs`,
    `Top Languages: ${stats.topLangs.length ? stats.topLangs.join(', ') : 'None yet'}`,
    `Commands:`,
    `  - test: ${commands.test || '(none detected)'}`,
    `  - build: ${commands.build || '(none detected)'}`,
    `  - lint: ${commands.lint || '(none detected)'}`,
    `  - start: ${commands.start || '(none detected)'}`,
    `Git: ${git.isRepo ? `${git.branch} (${git.dirtyCount} uncommitted)` : 'not a git repo'}`,
  ];

  if (git.recentCommits.length) {
    lines.push('Recent Commits:');
    for (const commit of git.recentCommits.slice(0, 3)) {
      lines.push(`  - ${commit}`);
    }
  }
  if (keyFiles.length) {
    lines.push(`Key Files: ${keyFiles.slice(0, 12).join(', ')}`);
  }
  if (stats.topEntries.length) {
    lines.push('Top Entries:');
    for (const entry of stats.topEntries.slice(0, 12)) {
      lines.push(`  - ${entry}`);
    }
  }
  lines.push('Scout Policy: Zero-token read-only scan (0 files written to target repo).');

  const finalLines = lines.slice(0, maxLines);
  const projectContextPack = finalLines.join('\n');
  const approxTokens = Math.ceil(projectContextPack.length / 4);

  return {
    ok: true,
    root,
    name,
    suggestedType,
    stack: stackArr,
    frameworks: fwArr,
    commands,
    git,
    topEntries: stats.topEntries,
    keyFiles,
    stats: { fileCount: stats.fileCount, dirCount: stats.dirCount, topLangs: stats.topLangs },
    projectContextPack,
    contextPack: projectContextPack,
    lineCount: finalLines.length,
    approxTokens,
  };
}
