# Stage 2 — 7 Researched Project Blueprints

Every blueprint seats an optimal **4–7 agent pod** across the single voxel office and **always includes**:
- **`@po` (Maya)** — Binary acceptance criteria, non-goals & Silent PO Sync
- **`@critic` (Calcifer)** — Mandatory `<=15-line` pre-mortem red-team audit
- **`@qa_lead` (Sam)** — Independent Wave-3 QA Gate executing real checks

| Blueprint ID | Pod Size | Seated Agents | Default Budget | Disjoint `fileGlobs` Split |
| --- | --- | --- | --- | --- |
| `web_saas` | 7 | `po`, `architect`, `critic`, `ui_designer`, `fe_dev`, `be_dev`, `qa_lead` | `balanced_mid` | `public/styles.css`, `public/js/**`, `server/**`, `tests/**` |
| `mobile_app` | 6 | `po`, `architect`, `critic`, `ui_designer`, `fe_dev`, `qa_lead` | `balanced_mid` | `src/theme/**`, `src/screens/**`, `tests/**` |
| `game_dev` | 7 | `po`, `architect`, `critic`, `game_designer`, `gameplay_prog`, `tech_artist`, `qa_lead` | `balanced_mid` | `docs/design/**`, `src/game/**`, `assets/**`, `tests/**` |
| `video_prod` | 5 | `po`, `critic`, `director`, `motion_editor`, `qa_lead` | `best_usage` | `scripts/**`, `src/scenes/**`, `out/**` |
| `ui_ux_design` | 6 | `po`, `critic`, `ux_researcher`, `ui_designer`, `design_sys`, `qa_lead` | `best_usage` | `docs/ux/**`, `src/screens/**`, `src/tokens/**`, `tests/**` |
| `ai_backend` | 6 | `po`, `architect`, `critic`, `be_dev`, `ai_eng`, `qa_lead` | `balanced_mid` | `server/**`, `prompts/**`, `tests/**` |
| `hybrid` | 7 | `pm`, `po`, `architect`, `critic`, `ui_designer`, `fe_dev`, `qa_lead` | `balanced_mid` | `docs/design/**`, `public/**`, `tests/**` |

## Customizing Seats & Personalities
Before calling `company_setup_project`, let the CEO toggle seats on/off (up to 16 total desks) and assign any of the 4 personality presets:
- **Cozy Mentor** (`☕`) — Warm, step-by-step clarity
- **Blunt Critic** (`🔥`) — Sharp, adversarial risk-hunting
- **Socratic Challenger** (`🔍`) — Clarifying edge-case questions
- **Pragmatic Builder** (`🛠️`) — Concrete file paths, ship fast
