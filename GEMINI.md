# Company Single-Office Plugin — Gemini Instructions (v3.0.0)

Core rule: **1 Project = 1 Dedicated Company = 1 First-Person 3D Voxel Single Office.**
State lives inside `<project>/.company/` (`project-brief.json`, `office-state.json`, `.gitignore`). Never create multi-building campuses or multi-project switchers.

## 5 Low-Usage Swarm Laws
1. **Scout-Once**: Run `company_scout_project` first (`<=45` lines, zero tokens, zero repo writes).
2. **Smart Subagent Threshold**: 0 spawns for interviews, chats, pitches, or 1–2 file edits. Bounded parallel slices only after CEO approval with disjoint `fileGlobs`.
3. **Brain-vs-Hands Pyramid**: Tier 1 (`pro`) only for `<=40-line` Architect contract + `<=15-line` `@critic` Calcifer pre-mortem; Tier 2 for builders; Tier 3 (`flash`) for scouting & QA logs.
4. **Hard Sprint Caps & 0-Token Lounge Parking**: `best_usage` (`<=15k`, 0 subagents), `balanced_mid` (`<=45k`, max 2 builders + 1 QA, Recommended), `best_time` (`<=90k`, max 4 builders + 1 QA).
5. **Independent Wave-3 QA Gate**: `@qa_lead` Sam runs real build/test checks against `@po` Maya's binary checklist.

## 3-Stage `/company` Flow
1. **Stage 1**: 3-Round Deep Project Interview (`Vision & Type` -> `Features & Stack` -> `Non-Goals & Budget Tier`).
2. **Stage 2**: 7 Researched Blueprints (`4–7` agents always including `@po` Maya, `@critic` Calcifer, `@qa_lead` Sam) -> `company_setup_project`.
3. **Stage 3**: Discuss Idea First (`@<agent>`, `@dept:<id>`, `!options`, `!pitch`) + 3-Tier Trade-Off Matrix before Wave 1 -> Wave 2 -> Wave 3 QA Gate.
