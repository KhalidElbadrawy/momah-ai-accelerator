# MoMAH AI Capability & Adoption Accelerator

A design studio for learning designers and change practitioners. It starts from an AI solution and
the tasks it changes, and ends with what each affected role needs to learn, how they will practise,
what support they need to adopt the change, and what evidence would show readiness.

This is a standalone application. It shares no repository, database, credentials or address with
any other tool. All content in it is synthetic demonstration data, not approved MoMAH material.

## What this build contains (stage 1 of 7)

| Area | State |
|---|---|
| Server, storage with version-checked saves, history, soft delete and restore | Built |
| Data model: tasks, roles, targets, evidence, cohorts, objectives, modes, activities, DAP coverage, journeys | Built |
| Rules: capability gap, DAP readiness, journey validation, "Needs review", step gates | Built, unit tested |
| Synthetic Permit & Licensing Agent scenario | Built |
| Home, Dashboard, Solutions library, Initiatives, Initiative overview, step status pages | Built |
| Journey Builder, Learner Preview, journey manifest, DAP register screen | Stage 2 |
| Step editors 1 to 10 | Stages 3 and 4 |
| Reinforcement, readiness evidence, review, package and exports | Stage 5 |
| Rafeeq (optional AI suggestions) | Stage 6 |
| Sign-in and roles | Deferred by decision |

## Layout

| Path | Contents |
|---|---|
| `shared/model.ts` | The data model and the fifteen-step workflow |
| `shared/taxonomy.ts` | Starting capability domains and proficiency levels |
| `shared/rules/` | Deterministic rules as pure functions, used by the browser and the tests |
| `shared/seed/` | The synthetic demonstration scenario |
| `server/` | Web server and storage (PostgreSQL, or memory when no database is set) |
| `src/` | The browser app: React and TypeScript |
| `src/styles/tokens.css` | Design tokens from the MOMAH design system |
| `tests/` | Unit and API tests, and a browser run in `tests/e2e/` |
| `render.yaml` | Render blueprint: this tool's own web service and database |

## Running it

```bash
npm ci
npm run build
npm start                 # http://localhost:3000
```

Without `DATABASE_URL` the server keeps records in memory and says so on screen. Settings are
listed in `.env.example`.

For development, run the server (`npm start`) and, in a second terminal, `npm run dev`.

## Tests

```bash
npm test                                           # rules, API with memory storage, isolation
TEST_DATABASE_URL=postgres://... npm test          # the same, plus the API against PostgreSQL
BASE=http://localhost:3000 node tests/e2e/smoke.cjs   # browser run; needs Playwright
```

Use a disposable database for the last two.

## Deploying on Render

1. In Render, choose New, then Blueprint, and pick this repository.
2. Render reads `render.yaml` and creates the web service `momah-ai-accelerator` and the database
   `momah-ai-accelerator-db`, and connects them.
3. Every push to `main` then deploys. Tests run first; if they fail the live version stays up.

## Rules the code must keep

- The role and its tasks decide target capabilities. Current against target decides the learning
  gap. Unknown proficiency stays unknown.
- Adoption cohorts shape support and reinforcement only. They never change a capability target.
- A guided walkthrough or in-workflow practice is delivery-ready only when the DAP overlay is
  validated for the exact task and its launch address and access are approved.
- The studio designs how readiness will be assessed. It never reports that readiness was achieved.
- Preview progress and scores are simulated and labelled as simulated.
- The tool works fully with AI off.

## Design system

Colours, type, spacing and shape come from the MOMAH design system, version 1. Its own notes say
the two brand colours were sampled from a small logo image and the rest follows the national
Platforms Code, so the values are kept in one file and should be confirmed against the ministry's
brand guideline. No ministry logo is used: the files were not supplied, and the guideline says not
to redraw it.
