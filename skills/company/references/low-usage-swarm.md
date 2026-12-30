# The 5 Low-Usage Swarm Laws (-75% to -85% Token Usage)

Why v3.0.0 completely removes heavyweight native multi-agent orchestrators:
- Spawning large pools of unconstrained agents causes every worker to re-read the entire repository independently, multiplying prompt costs 4x–8x.
- Instead, v3.0.0 runs ONE focused single-office plugin obeying 5 strict laws:

## Law 1 — Scout-Once (`server/project-scout.mjs`)
- Zero-token Node.js scan produces one `<=45-line` (`~350-token`) `projectContextPack` covering stack, frameworks, scripts, git status, top entries, and key files.
- Zero files written to the target repository.
- Pin this pack into every builder brief so no worker re-crawls the repo.

## Law 2 — Smart Subagent Threshold
- **0 spawns** for interviews, seating, 1-on-1 `@agent` chats, `@dept:<id>` huddles, boardroom pitches, and 1–2 file edits.
- Parallel subagents launch **ONLY** after CEO approval on sprints with **2+ strictly disjoint `fileGlobs` slices**.

## Law 3 — Brain-vs-Hands Model Pyramid
| Tier | Models | Used For |
| --- | --- | --- |
| **Tier 1 (Brain)** | `pro` / Opus | `<=40-line` Architect contract + `<=15-line` `@critic` Calcifer pre-mortem |
| **Tier 2 (Hands)** | `Carbon` / Sonnet / `flash` | Bounded builder slices with exact `fileGlobs` and Context Pack |
| **Tier 3 (Scout/Gate)** | `flash` / `Hydrogen` / `Helium` | Log summaries, test execution & Wave-3 QA Gate |

## Law 4 — Hard Sprint Caps & 0-Token Idle Parking
- `best_usage` (`⚡`): `<=15k` tokens, `0` subagents
- `balanced_mid` (`⚖️`, Recommended): `<=45k` tokens, max `2` builders + `1` QA
- `best_time` (`🚀`): `<=90k` tokens, max `4` builders + `1` QA
- The moment a seat finishes or isn't needed in the active wave, move it to `zone: "lounge"` (`☕`, **0 tokens**).

## Law 5 — Independent Wave-3 QA Gate
- Builders never mark their own work `done`.
- `@qa_lead` Sam runs real build/test commands once against `@po` Maya's binary checklist via `company_run_qa_gate`.
