---
name: company
description: Per-project single-company AI plugin (v3.0.0) with a clean first-person 3D Minecraft-style voxel single office, 5 Low-Usage Swarm Laws, 7 researched project blueprints, 13-tool MCP server, and strict 3-stage workflow (Interview -> Assemble -> Discuss First).
---

# `/company` — Per-Project Single-Office Plugin (v3.0.0)

**Core Rule:** **1 Project = 1 Dedicated Company = 1 Single Voxel 3D Office.**
All project state lives locally inside `<project>/.company/` (`project-brief.json`, `office-state.json`, `.gitignore`). There is NO multi-project switcher and NO multi-building view.

This plugin replaces heavy multi-agent orchestration with **5 Low-Usage Swarm Laws** (-75% to -85% token usage) and a featherlight **First-Person 3D Minecraft-style Voxel Single Office** (6 departments, 16 desks, shared `projectBrief`, 1-on-1 & whole-department chat, 2-click `🔥` quick-fire).

---

## The 5 Low-Usage Swarm Laws

1. **Scout-Once (`company_scout_project`)** — Run the zero-token read-only Node scout once per session to emit a `<=45-line` (`~350-token`) `projectContextPack` shared by every seated agent. Zero files written to the target repo.
2. **Smart Subagent Threshold** — **0 subagent spawns** for 3-round interviews, seating, 1-on-1 `@agent` chats, `@dept:<id>` huddles, pitches, and 1–2 file edits. Bounded parallel workers (`invoke_subagent` / Claude `Task` / sequential CLI turns) launch ONLY for CEO-approved sprints with 2+ strictly disjoint `fileGlobs` slices.
3. **Brain-vs-Hands Model Pyramid** — Tier 1 (`pro` / Opus) only for a `<=40-line` Architect contract and `<=15-line` `@critic` Calcifer pre-mortem; Tier 2 (`Carbon` / Sonnet / `flash`) for builders; Tier 3 (`flash` / `Hydrogen` / `Helium`) for scouting & QA verification logs.
4. **Hard Sprint Caps & 0-Token Idle Parking**:
   - `⚡ Best Usage`: `<=15k` tokens, `0` subagents
   - `⚖️ Balanced Mid (Recommended)`: `<=45k` tokens, max `2` builders + `1` QA
   - `🚀 Best Time`: `<=90k` tokens, max `4` builders + `1` QA
   - Idle or finished agents park immediately in the Coffee Lounge (`☕`, **0 tokens**).
5. **Independent Wave-3 QA Gate** — `@qa_lead` Sam executes real build/test commands once against `@po` Maya's binary acceptance checklist before reporting completion (`company_run_qa_gate`).

---

## Strict 3-Stage Workflow (NEVER Jump Straight to Code)

### Stage 1 — 3-Round Deep Project Interview
1. Call `company_scout_project` first (read-only).
2. Run the structured 3-round interview (see [references/deep-interview.md](./references/deep-interview.md)):
   - **Round 1**: Vision, Project Type (`web_saas` | `mobile_app` | `game_dev` | `video_prod` | `ui_ux_design` | `ai_backend` | `hybrid`), Audience, Primary Goal.
   - **Round 2**: Type-specific core features, design direction, and tech stack.
   - **Round 3**: Non-goals, edge cases, default budget tier, and approval gates.

### Stage 2 — Researched Team Assembly
- Present the optimal **4–7 agent pod** from the 7 researched blueprints (always including `@po` Maya, `@critic` Calcifer, and `@qa_lead` Sam) with selectable personality presets (`Cozy Mentor`, `Blunt Critic`, `Socratic Challenger`, `Pragmatic Builder`).
- Call `company_setup_project` to seat the customized team across the 6 zones / 16 desks and sync the shared `projectBrief`.
- Details: [references/project-blueprints.md](./references/project-blueprints.md).

### Stage 3 — Discuss Idea First (Wave 1 -> Wave 2 -> Wave 3)
- **Never jump straight to editing code.** Open CEO Command Chat and present the **3-Tier Trade-Off Matrix** via `company_present_options`:
  - `⚡ Option A: Best Usage` (`<=15k` tokens, `0` subagents)
  - `⚖️ Option B: Balanced Mid (Recommended)` (`<=45k` tokens, max `2` builders + `1` QA)
  - `🚀 Option C: Best Time` (`<=90k` tokens, max `4` builders + `1` QA)
- After CEO approval:
  - **Wave 1**: `<=40-line` `@architect` Victor contract + disjoint `fileGlobs` + mandatory `<=15-line` `@critic` Calcifer pre-mortem.
  - **Wave 2**: 0-spawn in-context execution or bounded disjoint builders (`company_assign_task`, `company_agent_status`).
  - **Wave 3**: Independent QA Gate by `@qa_lead` Sam (`company_run_qa_gate`), then park builders in Lounge (`☕`, 0 tokens) and show usage receipt (`company_log_usage`).

---

## CEO Command Chat Shortcuts

| Command | Behavior |
| --- | --- |
| `@<agent>` | Sticky 1-on-1 room grounded in `projectBrief` + Silent `📝 [PO Maya Sync]` on scope deltas |
| `@dept:<id>` | Broadcast to whole department (`leadership`, `ui_ux`, `software`, `game_dev`, `video_prod`, `qa_ops`) |
| `@war-room` / `@all` | Return to full-team War Room roundtable |
| `!grill` | Re-run targeted interview questions for the current feature |
| `!options` | Refresh 3-Tier Trade-Off Matrix (`Option A / B / C`) |
| `!pitch` | 3-option design/architecture pitch + mandatory `@critic` Calcifer audit |
| `!standup` / `!board` | Compact task status & disjoint `fileGlobs` summary |
| `!hire` / `!fire <id>` | Seat or remove an agent (usage archived on fire) |
| `!cost` | Print Usage & Cost Ledger vs active Budget Tier cap |

---

## 13 MCP Tools (`company-office` v3.0.0)

`company_scout_project`, `company_setup_project`, `company_get_state`, `company_update_project_brief`, `company_hire_agent`, `company_fire_agent`, `company_assign_task`, `company_agent_status`, `company_chat_agent`, `company_chat_department`, `company_present_options`, `company_log_usage`, `company_run_qa_gate`.

---

## References (Load On Demand)
- [references/deep-interview.md](./references/deep-interview.md) — 3-Round Deep Interview question banks
- [references/project-blueprints.md](./references/project-blueprints.md) — 7 researched 4–7 agent blueprints
- [references/low-usage-swarm.md](./references/low-usage-swarm.md) — 5 Low-Usage Swarm Laws & Model Pyramid
- [references/roles.md](./references/roles.md) — All 16 canonical seats across 6 departments + 4 personalities
- [references/office-protocol.md](./references/office-protocol.md) — REST/MCP endpoints, `.company/` files & 3D voxel office guide
