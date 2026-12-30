# Single-Office Protocol, APIs & First-Person 3D Voxel Office (v3.0.0)

## Local Per-Project Files (`<project>/.company/`)
- `project-brief.json` — Shareable project context, tech stack, non-goals, budget tier, seated team & personalities (safe to commit).
- `office-state.json` — Transient runtime desks, tasks, 1-on-1 chats, department chats, decision log & usage ledger (gitignored).
- `server.json` — Active local server URL/PID metadata (gitignored, cleaned up on exit).
- `.gitignore` — Auto-created to ignore transient runtime files.

## 13 MCP Tools (`stdio` + HTTP `/mcp` + Legacy SSE `/sse`)
Set optional `COMPANY_MCP_TOKEN` to enforce `Authorization: Bearer <token>` (or `?token=`).

1. `company_scout_project` — Zero-token read-only scan (`<=45` lines).
2. `company_setup_project` — Apply 3-round interview + researched 4–7 seat blueprint.
3. `company_get_state` — Snapshot shared `projectBrief`, 6 departments, seats, tasks & usage.
4. `company_update_project_brief` — Update brief fields + log Silent PO Maya Sync decision.
5. `company_hire_agent` — Seat an agent at an open desk (max 16).
6. `company_fire_agent` — Remove a seated agent and archive usage metrics.
7. `company_assign_task` — Assign story with disjoint `fileGlobs` overlap checking.
8. `company_agent_status` — Move agent between `desk` / `war_room` / `lounge` (`☕` 0 tokens).
9. `company_chat_agent` — 1-on-1 chat grounded in `projectBrief` + PO Sync delta logging.
10. `company_chat_department` — Whole-department group chat (every seated member replies).
11. `company_present_options` — Build 3-Tier Trade-Off Matrix (`Option A / B / C`).
12. `company_log_usage` — Log token/call spend against the active budget tier cap.
13. `company_run_qa_gate` — Execute/record `@qa_lead` Sam's Wave-3 QA gate.

## REST Endpoints (`server/office-server.mjs`)
- `GET ./api/health` · `GET ./api/state` · `GET ./api/usage`
- `POST ./api/project/scout` · `POST ./api/project/setup` · `POST ./api/project/brief`
- `POST ./api/options` · `POST ./api/qa/run` · `POST ./api/usage/log`
- `POST ./api/agents/hire` · `POST ./api/agents/:id/fire` · `POST ./api/agents/:id/status` · `POST ./api/agents/:id/chat`
- `POST ./api/departments/:id/chat` · `POST ./api/tasks/assign` · `POST ./api/tasks/:id/update`
- `POST ./api/demo/simulate` · `POST ./api/hook`
- Removed in v3.0.0: `/api/companies` returns `404` (single-office only).

## First-Person 3D Minecraft-Style Voxel Office
- Powered by core `three.module.js` only (zero GLB models, zero shadow maps, zero post-processing, `low-power` GPU mode, `16x16` nearest-neighbor pixel blocks, adaptive `30/10 FPS`).
- `WASD` / Arrow keys walk at eye height (`y = 1.68`) with collision.
- Drag mouse to look around, or click `🎮 FPS Look` for pointer lock (`ESC` releases), `E` to interact with aimed target, or `👁️ Overview` for angled room view.
- Click a seated blocky agent for 1-on-1 chat, a wall department sign for Whole-Department group chat, or an empty desk to seat a new agent.
