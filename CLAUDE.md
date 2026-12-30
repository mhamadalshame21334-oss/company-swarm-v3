# Company Single-Office Plugin — Claude Instructions (v3.0.0)

Core rule: **1 Project = 1 Dedicated Company = 1 Single First-Person 3D Voxel Office.**
Project state lives in `<project>/.company/` (`project-brief.json`, `office-state.json`, `.gitignore`).

## 5 Low-Usage Swarm Laws
1. **Scout-Once**: Call `company_scout_project` first (`<=45` lines, zero tokens, zero repo writes).
2. **Smart Subagent Threshold**: 0 spawns for interviews, seating, chats, pitches, or 1–2 file edits. Bounded parallel subagents (`Task` / `invoke_subagent`) run ONLY after CEO approval with disjoint `fileGlobs`.
3. **Brain-vs-Hands Pyramid**: Tier 1 (Opus/`pro`) only for `<=40-line` Architect contract + `<=15-line` `@critic` Calcifer pre-mortem; Tier 2 (Sonnet/`Carbon`) for builders; Tier 3 (`flash`/Haiku) for scouting & QA logs.
4. **Hard Sprint Caps & 0-Token Idle Parking**: `best_usage` (`<=15k`, 0 subagents), `balanced_mid` (`<=45k`, max 2 builders + 1 QA, Recommended), `best_time` (`<=90k`, max 4 builders + 1 QA).
5. **Independent Wave-3 QA Gate**: `@qa_lead` Sam runs real build/test commands once against `@po` Maya's binary checklist via `company_run_qa_gate`.

Follow `.claude/skills/company/SKILL.md` (or `skills/company/SKILL.md`): Stage 1 (3-Round Interview) -> Stage 2 (7 Blueprints + `company_setup_project`) -> Stage 3 (Discuss First + 3-Tier Options before coding).
