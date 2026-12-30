# Company Voxel Single-Office Plugin (`v3.0.0`)

A focused, per-project AI company **plugin** built around **1 Project = 1 Dedicated Company = 1 Featherlight First-Person 3D Minecraft-Style Voxel Office**.

- **Clean, Low-Power 3D Voxel Office** (`public/js/voxel-office-3d.js`): Core `three.module.js` only — zero `.glb` models, zero `GLTFLoader`, zero `OrbitControls`, zero real-time shadow maps, crisp `16x16` pixel block textures, adaptive `30/10 FPS`, `WASD` walk-around, drag-to-look / optional pointer-lock FPS look, and instant `Overview` toggle.
- **6 Department Zones (16 Desks)**: Leadership (`pm`, `po`, `architect`, `critic` Calcifer), UI/UX (`ux_researcher`, `ui_designer`, `design_sys`), Software (`fe_dev`, `be_dev`, `ai_eng`), Game Dev (`game_designer`, `gameplay_prog`, `tech_artist`), Video (`director`, `motion_editor`), and QA & Coffee Lounge (`qa_lead` Sam).
- **5 Low-Usage Swarm Laws (-75% to -85% tokens)**: Zero-token `server/project-scout.mjs` (`<=45` lines), 0-spawn default, Brain-vs-Hands pyramid, hard budget caps (`<=15k` / `<=45k` / `<=90k`) + 0-token Lounge parking, and Independent Wave-3 QA Gate.
- **13-Tool MCP Server**: Runs over `stdio` (`mcp/company-mcp.mjs`), Streamable HTTP (`/mcp`), and Legacy SSE (`/sse`) with optional `COMPANY_MCP_TOKEN` Bearer auth.
- **Per-Project Local State**: `<project>/.company/{project-brief.json, office-state.json, .gitignore}`.

## Quick Start

```bash
# 1. Initialize a project with .company/ and multi-platform adapters
node bin/company.mjs init --project /path/to/your-project

# 2. Run the zero-token read-only scout
node bin/company.mjs scout --project /path/to/your-project

# 3. Open the First-Person 3D Voxel Single Office
node bin/company.mjs open --project /path/to/your-project --port 4747
```

## Multi-Platform Install

```bash
./install.sh --platform all --project /path/to/your-project
```

Supports Antigravity, Gemini CLI (`gemini-extension.json` + `.gemini/commands/company.toml`), Claude Code (`.claude-plugin/plugin.json` + `.mcp.json`), Cursor, Windsurf, Codex, and Gemini Gems (`platforms/gemini-gem.md`).

## Tests & Release Packaging

```bash
node --test tests/plugin.test.mjs
node scripts/package-release.mjs
```
