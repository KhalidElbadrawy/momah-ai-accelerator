# MoMAH AI Capability & Adoption Accelerator

A design studio for learning designers and change practitioners. It starts from an AI solution and
the tasks it changes, and ends with what each affected role needs to learn, how they will practise,
what support they need to adopt the change, and what evidence would show readiness.

This is a standalone application. It shares no repository, database, credentials or address with
any other tool. All content in it is synthetic demonstration data, not approved MoMAH material.

## What this build contains

| Area | State |
|---|---|
| Server, storage with version-checked saves, history, soft delete and restore | Built |
| Rules: capability gap, DAP readiness, journey validation, "Needs review", step gates | Built, unit tested |
| Synthetic Permit & Licensing Agent scenario | Built |
| Top menu: Home, Dashboard, Solutions, Design packages, Foundations, Settings and a Start an initiative button on every screen | Built |
| Home, Dashboard grouped by solution, Solutions with each solution's initiatives underneath (open, delete, restore), Initiative overview | Built |
| Foundations: overview, capability framework, user types, adoption personas and how the studio works, read-only in one place; each opens in a side panel inside an initiative at the step that uses it | Built |
| The flow: fifteen steps in six groups, each with an editor | Built |
| Journey Builder, Learner Preview (simulated progress), journey manifest, DAP register | Built |
| Design review with decision log, handoff package, printable design document | Built |
| Rafeeq: observations, journey drafts, narration scripts | Built; AI is optional |
| Delivery standards: how each learning mode and each persona's support track must be developed, implemented and accepted. One versioned set for the ministry (a starter set until confirmed), read in Foundations, edited in Settings. The handoff package and design document carry the standards for the modes and tracks a design uses, with any exception the design records | Built, unit tested |
| Authoring engine concept (from the Handoff page): how a team of agents would build a design's learning assets. Conceptual, not functional: no agent runs. The work plan is real and worked out by rule: every asset, its owner and its standard, downloadable as a production brief. The team is shown as an office of six illustrated characters at desks; each can be asked what it would do with the design. Suggested questions are answered by rule; a typed question needs the AI and is answered from the design only. A live floor plays a simulated day: the team works through the plan in an office seen from above and drawn in code: people sit at their screens and pass work from desk to desk, meet in a meeting room to align at the start and the halfway point, walk over to talk through work the reviewer sent back, and go to the break area when work or illustrative credits run out. It is rule-based, labelled as a simulation, and can be paused, scrubbed and replayed. The reviewer can send work back for rework; finished assets pile up at a sign-off desk where the person watching signs them off or sends them back; a wall board shows progress, credits and the longest queue. The status message a connected engine would send (`momah.agent-status`) is defined and validated, and is part of the production brief; nothing sends or receives it yet | Built, unit tested |
| Capability framework: observable behaviours for every domain at every level, versioned with the taxonomy; read in Foundations, edited in Settings | Built, unit tested |
| Adoption personas page with a scene per persona, compare view and a ready-made pulse survey with scoring rubric ("Try it" is a labelled simulation); wording, statements and cut-offs versioned in Settings | Built, unit tested |
| Persona mix per cohort with evidence, source and date; support tracks per persona inside each journey (never changing the core path or an assessment); placement rule for the learning platform in the handoff package and every manifest | Built, unit tested |
| User types as one ministry-wide list kept in Settings (name and meaning defined once); each solution ticks the types that apply and sets its own levels and journey outline. Renaming a type renames it on every solution that uses it; a type in use cannot be removed. Roles are defined once on the solution | Built, unit tested |
| Capability architecture: every role on every domain, gap heat-map, role pentagons, coverage in the journey builder, spreadsheet, picture, data and PDF page | Built, unit tested |
| Import from files on steps 1, 2, 3, 4, 6, 7 and 10: CSV and Excel are read in the browser (works with AI off); PDF, Word, PowerPoint and pictures are read by Rafeeq (up to 10 MB, 50 PDF pages; needs `ANTHROPIC_API_KEY`). One rule set places every row; the person accepts, edits or dismisses each item; rows that do not fit are listed with the reason; each item shows its source | Built, unit tested. Reading documents with a live AI key is not yet tested |
| Change Management Studio assessment as a file with a fixed shape, version and date: a snapshot, not a live connection. A newer file updates matching items and marks what was built on them Needs review | Built, unit tested |
| Start a new initiative from an existing one: the design is copied, evidence about people and approvals are not; target levels arrive to confirm, journeys as drafts | Built |
| Changes since approval: each approval keeps a record of the design; the review page lists what was added, changed or removed, the summary counts it, the handoff page and package warn. Approvals recorded before this cannot be compared | Built |
| Export each list (tasks, impacts, roles, current capability, cohorts, activities, solution profile) as a spreadsheet in the import columns; importing it back updates matching items, touching only the columns in the file | Built |
| Practice scenarios and questions for an objective, drafted from the task's AI touchpoint, human checkpoint and exception. No pass marks. Carried in the package, the manifest and the design document | Built |
| A second reading on the Design review page: checks from the studio's rules (for example a high-severity change that no journey item works on) and, with AI on, notes from Rafeeq with reasons. Advice only; it never blocks approval | Built |
| Arabic beside the English for learner-facing text: drafted by Rafeeq or typed, confirmed line by line. Only confirmed lines reach the manifest and the learner preview; a line is flagged and withdrawn when its English changes | Built |
| Support wording per persona, drafted only for a persona recorded in the role's cohort mix; never names the persona to the learner | Built |
| A one-page summary for leadership from the facts of the design; a draft until a person confirms it | Built |
| High-severity changes in the journey builder: each change rated high for the journey's role is shown as practised, left to reinforcement (with the reason), or not practised, with hands-on catalogue activities to add. A warning only. Carried in the manifest, the second reading and Rafeeq's attention list | Built |
| Settings: versioned capability taxonomy, user types, adoption personas | Built |
| Simpler screens: optional fields under “More detail” on the task and solution forms; journey checks, coverage and support tracks folded above the canvas until needed; a task with no name does not complete its step | Built |
| Accessibility: an automated WCAG 2.1 A/AA scan (axe) of every screen at desktop and phone width reports no violations; keyboard use, visible focus and reduced motion are covered by the browser suite. A manual screen-reader pass has not been done |  Checked |
| Sign-in and roles | Deferred by decision |
| Publishing to a learning platform, enrolment, real tracking, DAP launch | Out of scope: this is a design studio |

## Rafeeq

Rafeeq only proposes. Every suggestion shows its source, its reason and its assumptions, and
nothing changes until a person accepts it. The studio works the same with Rafeeq's services off.

| Setting | Effect when set | When not set |
|---|---|---|
| `ANTHROPIC_API_KEY` | Journey drafts and narration scripts are written by Claude. Rafeeq can read uploaded PDF, Word, PowerPoint and picture files; the file is sent to Claude for that request and is not stored by the studio. Scenarios, the second reading, support wording, the leadership summary and Arabic are drafted by Claude | They come from the studio's rules. Arabic is typed by hand. Documents cannot be read and the import panel says why; CSV and Excel import still works |

Keys are set in the hosting environment (on Render: the service's Environment page). They are
never stored in this repository or shown in the app. Use keys that belong to this tool only.
What is sent to the AI model is the role, its capability gaps, objectives and activity catalogue.
Keep real personal or sensitive data out until hosting, privacy and AI-model controls are approved.

## Layout

| Path | Contents |
|---|---|
| `shared/model.ts` | The data model and the fifteen-step workflow |
| `shared/taxonomy.ts` | Starting capability domains, proficiency levels and behaviours, and taxonomy versions |
| `shared/rules/architecture.ts` | The capability architecture, user-type defaults, journey coverage and its exports |
| `shared/import.ts` | Import templates, the rules that place each imported row, the Change Management Studio file shape, and what Rafeeq is asked for when it reads a document |
| `shared/rules/copy.ts` | What a new initiative takes from an existing one, and what it leaves |
| `shared/rules/changes.ts` | The record kept with an approval and the comparison with the design as it is now |
| `shared/assist.ts` | Rule-based versions of the five further drafts (scenarios, second reading, Arabic slots, support wording, leadership summary) and the facts Rafeeq is given for each |
| `shared/rules/impacts.ts` | How a journey answers the changes the change assessment rates high severity |
| `shared/files.ts` | Reading Excel, Word and PowerPoint files, file-kind checks and size limits |
| `shared/rafeeq.ts` | Rafeeq's rule-based drafts and the checks applied to every draft |
| `server/rafeeq.ts` | Calls to Claude |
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
