# Stage 1 — 3-Round Deep Project Interview

Run `company_scout_project` **before** asking Round 1 so questions skip anything already visible in `package.json`, git history, or source folders.

Use clickable Q&A pickers when the host platform provides them; keep each round concise (3–4 high-signal questions).

## Round 1 — Vision, Type, Audience & Primary Goal
1. **Vision**: In 1–2 sentences, what should exist and feel true when v1 ships?
2. **Project Type** (choose 1 of the 7 researched blueprints):
   - `web_saas` — Full-stack web app, dashboard, marketplace, or SaaS
   - `mobile_app` — iOS / Android / React Native / Flutter app
   - `game_dev` — 2D/3D indie game or interactive voxel experience
   - `video_prod` — Trailer, demo, motion graphics, or Remotion/FFmpeg pipeline
   - `ui_ux_design` — UX research, prototype, or design system kit
   - `ai_backend` — API, MCP server, agent workflow, or eval harness
   - `hybrid` — Multi-disciplinary product combining two or more tracks
3. **Audience**: Who uses this on day one?
4. **Primary Goal**: What single measurable milestone defines v1 success?

## Round 2 — Type-Specific Features, Design & Stack
Ask only the questions matching the Round 1 type:
- **`web_saas`**: Core v1 user flows/screens? Auth/persistence needs, visual mood, and preferred web stack?
- **`mobile_app`**: Target OS (iOS/Android/cross-platform)? Offline support & key device APIs (camera, push, storage)?
- **`game_dev`**: Core 30-second gameplay loop, controls & win/loss state? Engine/runtime & visual style?
- **`video_prod`**: Runtime, aspect ratio (`16:9` / `9:16`), hook? Existing footage/audio vs generated assets?
- **`ui_ux_design`**: Brand tone, typography/color direction? WCAG contrast bar & output artifacts (tokens, prototype)?
- **`ai_backend`**: Primary API/MCP contract & storage? Latency/token budget & deterministic fallback strategy?
- **`hybrid`**: Which disciplines must ship together in v1, and what proves the combined release works?

## Round 3 — Non-Goals, Edge Cases, Budget Tier & Approval Gates
1. **Non-Goals (Cuts)**: What are we explicitly **not** building in v1?
2. **Edge Cases**: Which 2–3 failure modes matter most (empty states, offline mode, bad input, large lists)?
3. **Default Budget Tier**:
   - `best_usage` (`⚡ <=15k` tokens, `0` subagents)
   - `balanced_mid` (`⚖️ <=45k` tokens, max `2` builders + `1` QA) — **Recommended**
   - `best_time` (`🚀 <=90k` tokens, max `4` builders + `1` QA)
4. **Approval Gates**: Confirm CEO sign-off points (before Wave-2 edits, before pushing/tagging, or after QA failures).

Once Round 3 completes, move immediately to **Stage 2 (`company_setup_project`)**.
