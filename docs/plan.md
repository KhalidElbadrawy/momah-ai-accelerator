# Plan

Status on 14 December 2026. All five rounds are built, tested and deployed. The tables below are kept as the record of what was specified.

Not built, by decision or because they were listed as open: F7 (the optional Guides diagram), a typed-question box in Rafeeq, storing a note and history for user types and delivery standards, guarding the browser Back button against unsaved Settings changes, and a stored snapshot per package (a package downloaded again is rebuilt from the design as it is now). The Arabic text of the Officer journey in the demo was written for the demonstration and has not been read by a fluent reviewer.

# Build order

Five rounds. Each round ends tested and pushed, so the live site always works. Each part below keeps its own "Order" note for what comes first inside it.

| Round | What gets built | Items | What exists at the end |
|-------|-----------------|-------|------------------------|
| 1. The data underneath | The seven domains, the full five-role demo initiative, the Demo tag, load and reset, the updated automated checks, Settings tabs with the Installation tab | C1–C6, DM1–DM3, DM8, T1, T4 | The finished demo initiative, open and editable in the tool |
| 2. The guided walk | The four other solutions, the Demo page, the guide strip, the authoring floor as the main thing, the dashboard's "Capability across solutions" view, the menu and the landing page | DM4–DM6, E1–E8, D7, M1–M5, landing page items | The demo can be presented end to end |
| 3. The screens the walk passes through, in story order | Design steps, journey builder, learner preview, Arabic text, design review, handoff, design document, manifest demoted, the guidance readiness tab bug | I1–I7, J1–J7, V1–V6, DM7, R1–R6, H1–H6, Y1–Y6, X1–X3, G1 | The demo looks finished at every stage |
| 4. The pages around an initiative | Solutions, the rest of the dashboard, start an initiative, initiative summary, design packages | S1–S6, D1–D6, N1–N7, U1–U6, P1–P6 | The tool holds up with many solutions |
| 5. Reference and assistant | Foundations, the rest of Settings, the Rafeeq panel, the rest of guidance readiness | F1–F6, T2, T3, T5, T6, K1–K6, G2–G6 | Everything in the plan is done |

Why this order:

- Round 1 comes first because the seven domains and the new demo data change what almost every screen shows: wider tables, five roles, five journeys. Screens polished before that would be polished against data that is about to change, and the automated checks, which are tied to today's demo data, are rewritten once. Inside the round: the seven domains, then the demo initiative, then tag, load and reset.
- The walk comes before the polish so the demo can be presented after round 2, even if some screens are still rough. Round 3 then improves them in the order the audience sees them, so if time runs short the cut falls furthest from the demo.

Not in any round: F7 (the optional Foundations diagram) and the items listed as "To decide" in each part.

# Landing page

## Done

| # | Change | Result |
|---|--------|--------|
| 1 | Fill the empty video block | A 45-second film with music, cut to the beat, in a dark band under the hero |
| 4 | Make the hero picture real | An animated city that plays the studio's story in four beats |
| 6 | Move the numbers strip | Now below "How it works" |

## Remaining

| Order | # | Change | What it involves | Open question |
|-------|---|--------|------------------|---------------|
| 1 | 7 | Shorten the second hero button | It reads "Continue: Permit & Licensing Agent: capability and adoption design". Change it to "Continue your latest initiative". | None |
| 2 | 2 | Show the virtual office | A new section with the top-view office and the six agents at work, linking to the authoring page. | A live looping scene, or a short clip? |
| 3 | 3 | Introduce Rafeeq | A short section: what the assistant does, that it is optional, and that the studio works with AI switched off. | None |
| 4 | 8 | Make "How it works" clickable | Each of the six steps links to the matching part of the studio. | Where do the links go when no initiative exists yet? |
| 5 | 5 | Drop the repeated "In this build" tags | The same tag is on several cards in "What the studio gives you". Keep one line above the cards instead. | None |

## Follow-ups from recent work

| Item | Why |
|------|-----|
| Confirm the music take | Two takes exist. The film is cut to the first one. The calmer one needs a re-cut if preferred. |
| Check the numbers strip in its new place | It shows zeros on a fresh copy. Decide whether to hide it until there is something to count. |
| Arabic cut of the film | The film is English only. An Arabic cut needs natively written copy and a right-to-left layout. |
| Check the live site | None of the recent pushes has been checked on Render. |

## Order and reasons

1. Item 7 first: it is a one-line change and removes the last thing tying the hero to one solution.
2. Items 2 and 3 next: they add what the page is still missing, the office and Rafeeq.
3. Items 8 and 5 last: they are polish on sections that already work.

# Menu

The menu today: Home, Dashboard, Solutions, Design packages, Foundations, Settings, and the "Start an initiative" button.

## Remaining

| # | Change | Why |
|---|--------|-----|
| M1 | Rename "Solutions" to "Initiatives" | The page lists every initiative, grouped by its AI solution. Initiatives are the main thing people work on, and the word is nowhere in the menu except the button. |
| M2 | Remove "Home" from the menu | The logo already goes to the landing page. For someone returning to work, Dashboard is the real starting point. |
| M3 | Rename "Foundations" to "Guides" | The page holds the three core ideas, user types, personas and delivery standards. "Foundations" does not tell a newcomer that this is where to read how things work. |
| M4 | Add a visible "Help" link | Help has no menu entry; its address redirects into Foundations. A small "Help" next to Settings would open the studio guide directly. |
| M5 | Shorten "Design packages" to "Packages" | Everything in the tool is design, so the first word adds length without meaning. |

## Result

Dashboard, Initiatives, Packages, Guides on the left. Help, Settings and "Start an initiative" on the right.

## Left alone

- The virtual office stays out of the menu. It belongs to one initiative at a time.
- Settings keeps its name, although it mostly holds the capability framework.

## Risk

Renaming "Solutions" and "Foundations" changes words used in page titles, breadcrumbs and the tests. They change together with the menu.

# Dashboard

## Remaining

| # | Change | Why |
|---|--------|-----|
| D1 | Add a "needs attention" row at the top | The page has no overall picture. Four counts would give it: initiatives in progress, open blockers, items needing review, designs waiting for approval. Each count filters the list below. |
| D2 | Make blockers clickable | In the top card the blockers are plain text, and in the table "2 to resolve" goes nowhere. Each should open the step where the blocker is fixed. |
| D3 | Stop showing the same initiative twice | The "Continue where you left off" card and the first table row repeat each other. Keep the card; drop that initiative from the table or mark it "shown above". |
| D4 | Show when each initiative was last changed | Nothing tells a fresh design from a stale one. The "continue" card shows the first initiative in the list; check that this is the one edited most recently, and make it so. |
| D5 | Remove the second "Start an initiative" button | The same button is in the menu bar and again in the page header. |
| D6 | Add shortcuts on each row | Links to the initiative's journey, its virtual office and its package, next to the existing link to the next step. |
| D7 | Add a second view, "Capability across solutions" | Owner decision: the view across all solutions lives in the dashboard, not on a page of its own. A switch at the top moves between "Work in progress" (today's dashboard) and this view. One row per solution, one column per capability domain; each cell shows the largest gap any role has, and Unknown is shown as unknown, never as zero. Selecting a cell opens the roles behind it. Solutions with no design yet show as such. It shows gaps between target and recorded evidence in the designs and never says anyone is ready. Built with the guided demo, whose finish ends on it. |

## To decide with these

The Dashboard and the Solutions page both list initiatives grouped by solution. With the changes above the Dashboard becomes "what needs my attention", and the Solutions page (to be renamed "Initiatives", see M1) stays the full list where initiatives are added, copied and deleted.

## Left alone

The layout of the "continue" card, the progress ring and the stage bar.

# Solutions page

## Remaining

| # | Change | Why |
|---|--------|-----|
| S1 | Give each initiative row a proper set of actions | The only action on a row is "Delete". Show "Open" plus a small menu holding Copy, Export and Delete. |
| S2 | Show the solution's key facts without a click | Owner, rollout date and expected users are hidden inside "Solution profile". Add a one-line summary under the name; the full profile stays expandable. |
| S3 | Make the warning tags lead somewhere | "Status unknown" and "Wording to be confirmed" are not clickable. Each should open the edit form at the field that needs attention. |
| S4 | Allow a solution to be archived | A solution can be added and edited but not retired. Archiving hides it from the list and from "Start an initiative" and keeps its initiatives. Check first whether a way to remove a solution already exists elsewhere. |
| S5 | Shorten the dates and add the time | "Sunday, 13 December 2026" is wide, and two rows changed on the same day look identical. Use "Today, 14:05" or "13 Dec, 14:05". |
| S6 | Move the sign-in sentence out of the page description | The sentence about no sign-in is a warning buried in the subtitle. Put it in a small notice. |

## Folded into the above

- Sorting by "last changed", once S5 is in. The search box only appears with more than one solution or more than three initiatives.
- "Recently deleted" collapsed by default.

## Left alone

The card layout, the progress bars and the "Start an initiative" button on each solution.

# Design packages page

## Remaining

| # | Change | Why |
|---|--------|-----|
| P1 | Add actions on each row: download the package (JSON) and open the design document | The row only links to the initiative's Handoff tab, so the page lists packages but you cannot get one from it. |
| P2 | Show whether each package is current or out of date | A package is a snapshot. If the design changed after it was generated, nothing on this page says so, and someone could hand over an old one. |
| P3 | Show the caveats themselves, not only a count | "3" tells the reader nothing. Expand the row, or show the first caveat with "+2 more". |
| P4 | Group by initiative, with the latest version on top and older versions folded away | A flat newest-first list mixes versions of different initiatives. People look for "the latest package for X". |
| P5 | Make the empty state list every initiative with how far it is from a package | The single button opens the first initiative only, which is arbitrary once there are several. Each line says "ready to generate" or what is still missing, with a link. |
| P6 | Use shorter dates with the time, and show the solution name under the initiative | Same date format as S5. Two packages generated on the same day are otherwise indistinguishable. |

## Order

P2 first: handing over an out-of-date package is the only real risk on this page.

## Left alone

- The page stays a read-only register. Generating a package stays in the Handoff tab, after review.
- "Not recorded" for a missing recipient.
- The page title "Design packages" (the menu label becomes "Packages", see M5).

# Foundations page

## Remaining

| # | Change | Why |
|---|--------|-----|
| F1 | Add an "on this page" list to the long tabs | Adoption personas is about eight screens long and How the studio works about four and a half, with no way to jump to a section. |
| F2 | Give the Overview a card for all five topics | It shows three cards. Delivery standards is only a link in a sentence, and How the studio works is not mentioned. |
| F3 | Make the chips on the Overview cards clickable | "Skeptics", "Approver" and "3. Mastery" look like buttons but do nothing. Each should open that item on its tab. |
| F4 | Show the same status line on every tab | The framework shows its version and "Working definitions", and the standards show their own status. User types show neither. |
| F5 | Make the tab label and the page title agree, and use one "Edit in Settings" button | The tab says "Adoption personas" but the page is titled "Four ways people meet a new AI solution". The framework has only a link inside a notice. |
| F6 | Show on a phone that the tab bar scrolls | The bar is cut off after the second tab, with no fade or arrow to say there are four more. |
| F7 | Optional: draw "How they fit together in a design" as a small diagram | Role → target, evidence → gap, gap → journey, persona → support. Not yet confirmed by the owner. |

## Order

F1 first: the personas tab is the hardest page in the tool to read.

## Left alone

The six tabs and their order, the read-only rule (everything is edited in Settings), the framework grid and the stair icons. The rename and the Help link are M3 and M4.

# Capability framework: seven domains

The owner supplied the full list of seven competencies. The studio has five. The mapping below is agreed.

| # | New domain | From | Change |
|---|------------|------|--------|
| 1 | Foundational AI Literacy | AI Fundamentals | Rename. Description widens to AI, generative AI and large language models, their capabilities, limits and uses. |
| 2 | Prompting & AI Interaction | AI-Assisted Workflow | Rename. Day-to-day use of the tool; levels already set keep their meaning. |
| 3 | Data Judgement | AI Output Verification | Rename. |
| 4 | Responsible & Ethical AI | Responsible AI | Rename. |
| 5 | Workflow Redesign | — | New. Finding where AI fits and redesigning tasks and processes. |
| 6 | AI-Assisted Decision-Making | — | New. Using AI insights to decide while keeping human oversight. |
| 7 | AI Leadership | AI Leadership | Unchanged. |

The four levels (Awareness, Application, Mastery, Advocacy) stay.

## Work

| # | Step | Note |
|---|------|------|
| C1 | Make the change as a new framework version | Renamed domains keep their ids so existing targets and evidence hold. Designs on the earlier version are marked for review by the existing mechanism. Decide how the live database picks up the new version. |
| C2 | Write behaviours for all 28 cells | Draft the two new domains and adjust the widened ones. They stay marked as working definitions. |
| C3 | Set each user type's expected level on seven domains | Proposal to confirm, for example "Not required" for End User on Workflow Redesign and AI Leadership. |
| C4 | Extend the demo initiative | Permit & Licensing needs targets for the two new domains. |
| C5 | Check the wide tables | The user-type table and the capability architecture grid go from five columns to seven. |
| C6 | Update imports, exports and tests that name the domains | |

## Open

Is the list the ministry's or a proposal? If it is the ministry's, the page names it as the source instead of calling the domain names proposed wording.

# Settings page

The page is one scroll of about eight and a half screens with 141 fields.

## Remaining

| # | Change | Why |
|---|--------|-----|
| T1 | Split the page into tabs that mirror Foundations | Foundations shows the same five topics as tabs; Settings stacks them all. Use Framework, User types, Delivery standards, Adoption personas and Installation, so "Edit in Settings" lands on the matching tab. |
| T2 | Keep the unsaved-changes bar in view | A level is edited near the top and the save bar is about two and a half screens further down. It sticks to the bottom of the window while there are changes, and the page warns before leaving with unsaved work. |
| T3 | Make saving work the same way in every section | There are four separate save buttons. The framework and personas save a new version with a note; user types and delivery standards just save, with no version or history. |
| T4 | Move "This installation" out of the middle | Storage, AI drafting and sign-in status sit between the framework and user types. It gets its own tab. |
| T5 | Use one word: "framework", not "taxonomy" | Settings says "Taxonomy version 2" and "Initiatives and the taxonomy". The rest of the tool says "Capability framework". |
| T6 | Rewrite the page description and add a link back to Foundations | The description mentions only the framework and the installation, though the page also edits user types, standards and personas. Each tab links to how it reads in Foundations. |

## Order

T1 first; T2 and T4 mostly fall out of it. Do T1 before or with the seven-domain change (C1–C6), which makes this page longer.

## Left alone

Versioning with a required note, the "In use" tags and Retire in place of Delete, the "Working definitions" notice, and keys not being entered or shown here.

# Initiative design steps

Covers the step screens (steps 1 to 10, 12 and 13). The journey builder, learner preview, design review and handoff are separate screens, not yet reviewed.

## Remaining

| # | Change | Why |
|---|--------|-----|
| I1 | Shorten the top of every step | Breadcrumb, group bar, step tabs, "Learning design · 3 of 3", title, status tag, "Output:" line and a banner all come before the content. On a phone the first real content is below the first screen. |
| I2 | Remove the green "This step is complete" banner | It repeats the "Complete" tag two lines above it, and "Its gate passes with the data recorded so far" is internal wording. Keep the tag. |
| I3 | Make "Still needed" name the items and offer the fix | It says "2 high-priority barriers are not addressed" but not which two, and gives no button. Each line names the barrier and offers "Add an action" or "Record an exception". |
| I4 | Fix the step counts | Learning journey says "1 of 2" and "2 of 2" while showing three tabs (Journey builder, Adoption reinforcement, Guidance readiness). |
| I5 | Let item titles wrap, and label the row action | Titles are cut with "…" while half the row is empty. The only cue that a row opens is a small pencil icon. |
| I6 | Add previous and next arrows inside the edit panel, and say when changes are saved | The panel has only "Done", so going through ten items means close, click, close, click. No "Saved" confirmation was seen in it. |
| I7 | Bring step 1 in line with the others | "AI solution" is a three-and-a-half-screen form with 34 fields, while every other step is a short list with a side panel. It also edits the shared solution profile from inside one initiative, which the page should say clearly. |

## Order

I3 first: it is the only place where the page says something is wrong without helping to fix it. I1 and I2 together are the biggest visual gain.

## Left alone

The six-group bar with progress and the step tabs under it, the capability architecture grid and the gap summary repeated on later steps, the Back/Next buttons that name their step, the tags on each item, and opening an initiative at its first unfinished step.

# Journey builder

## Remaining

| # | Change | Why |
|---|--------|-----|
| J1 | Add a compact view, and show that more milestones lie to the right | The demo journey has five milestones. The fourth is cut off at the screen edge and the fifth is out of sight, with nothing saying so. Fifteen items take two screens, so the journey is never seen as a whole. |
| J2 | Give the canvas the screen | The title, four buttons and three full-width bars (checks, coverage, support tracks) come first. The canvas starts more than halfway down. Fold the three bars into one status row. |
| J3 | Fix the mixed message between "checks pass" and coverage | A green bar says "Journey checks pass", and the plain bar under it says only 3 of 5 required domains reach their target. The gap should name the missing domains without a click. |
| J4 | Draw the links between items | A prerequisite is only the text "Opens after: …", and the fast-track branch is only a tag. Selecting an item draws lines to what it opens after and what it unlocks. |
| J5 | Allow dragging between modules and milestones, and add undo | Dragging works inside one module only; moving further means pressing the arrows repeatedly. There is no undo in the toolbar. |
| J6 | Tidy the item cards and show time per milestone | In the narrow columns the "Answers a high-severity change" tag and the "Opens after" line are clipped at the card edge. Time is shown only as a journey total. |
| J7 | Stop the Rafeeq button covering the canvas | It sits on top of the fourth column and hides the tags of the first item there. Reserve space for it or dock it in the toolbar. It affects other pages too, but is worst here. |

## Order

J1 and J2 first: the landing page promises an interactive journey canvas, and the builder shows about a third of it at a time.

## Left alone

The milestone pictures and numbered headers, the colour bar plus type label on each item, the "Blocked by DAP" card that names its alternative, the up and down arrows (the keyboard route for reordering), and "Preview as learner" as the main button.

# Learner preview

The best-looking screen in the tool. The changes make it more convincing; they do not fix it.

## Remaining

| # | Change | Why |
|---|--------|-----|
| V1 | Add a full-screen "present" mode | The preview sits inside the studio's menu, notice bar and footer. For showing a journey to a sponsor it fills the screen, with one small "simulated preview" label and an exit button. |
| V2 | Add a phone and desktop switch | Learners will often open this on a phone. The designer should see both without resizing the browser. |
| V3 | Separate designer notes from what a learner would read | The learner view shows "pass mark [to be set with MoMAH]" and "Pass threshold [to be set with MoMAH]". Open decisions appear as a marked designer note, not as learner text. |
| V4 | Show the whole path in the side panel | The panel stops partway through milestone 2, and milestone 3 is cut in half at the bottom edge with no sign it scrolls. Collapse finished milestones or scroll visibly. |
| V5 | Flag a mandatory item that waits on an optional one | "Responsible use scenario" is mandatory but opens only after two optional items, so a learner cannot skip the optional ones. The journey checks say "pass". Add it to the checks and show a note in the preview. |
| V6 | Make "Opens after: …" a link, and show a sample of the item | A locked item names what unlocks it but cannot be clicked through. An item page shows what it builds and how it is assessed, but nothing of the activity itself, even where a practice scenario has been written for it. |

## Order

V5 first: it is a design fault the tool lets through. V1 gives the biggest gain for a demo.

## Not tested

The Arabic view and the end-of-journey screen.

## Left alone

The dark theme, the pictures and the welcome screen, the "Learner preview… simulated" bar (kept in some form in every mode), "Simulate a pass" and "Simulate not yet passed", the fast-track tick box and persona selector, and the collapsed "Your path" bar on the phone.

# Design review

## Remaining

| # | Change | Why |
|---|--------|-----|
| R1 | Keep the decision panel in view while scrolling | The page is about two screens long. The panel scrolls away while the findings it depends on are read. |
| R2 | Say what is being decided, and link to it | The page says "a decision applies to one version of the record" but does not show which version. Show the version and date, and add "Read the design document". |
| R3 | Give every finding a link to where it is fixed | Incomplete steps are links. The "second reading" findings are not: the "Journey builder" tag goes nowhere. The "Needs review" item has only "Still correct", with no way to open it. |
| R4 | State all the reasons a button is off at once | The hint first says "Enter the reviewer name"; once a name is typed it changes to "Approval is unavailable until the open points are resolved", and the other two buttons still wait for a note. Show each button's reason beside it from the start. |
| R5 | Make "Needs review" explain the change | "Changed since it was confirmed: Licensing officers, pilot group" does not say what changed, from what to what. |
| R6 | Match the page header to the other steps | The title sits above the group bar and the breadcrumb says "Review". On other steps the title sits below the bar and the breadcrumb names the group and step. |

## Order

R3 first: a reviewer who finds a problem should be one click from fixing it.

## Seen here, already planned

The Rafeeq button sits on top of "Approve this design" (J7). The journey checks say "pass" while a mandatory item waits on optional ones (V5).

## Left alone

The three decisions and the rule that a return or exception needs a note, "Advice only: it never blocks approval" with Add to note and Dismiss, the separation of the studio's rules from Rafeeq, the typed reviewer name with its explanation (until sign-in exists), and the decision log.

# Handoff page

Everything a delivery team needs is here, spread over nine cards.

## Remaining

| # | Change | Why |
|---|--------|-----|
| H1 | Say on the button that the package is a draft | The demo design is unapproved with two incomplete steps, yet the main button reads "Generate and download the package" in full green. Label it "Generate a draft package" until the design is approved, and stamp the file as a draft. |
| H2 | Put every download in one place | There are nine download controls in five cards: the package, the design document, the architecture as "Spreadsheet", "Data" and "Page for PDF", "Rule and survey", another "Page for PDF", and two manifests. One "Downloads" card lists each file with its type. |
| H3 | Shorten "Delivery standards that apply" | Eleven collapsed rows take the most room on the page. The one with an exception is marked only by small grey text. Show a one-line summary, list exceptions first, and fold the rest. |
| H4 | Make "What the package contains" clickable and flag the empty parts | The fifteen tiles are counts only. "Readiness evidence design 0" and "Decision log 0" look the same as the full ones. Each tile opens its step, and a zero is marked. |
| H5 | Move "Packages generated" next to the generate button | It is the last card in the side column, so the result appears far from the click. Show it under the button with a link to the Design packages page. |
| H6 | Move the long placement rule out of the narrow column | Six paragraphs of rule text run down a 300-pixel column. Show a two-line summary with "Read the full rule", and keep the downloads. |

## Order

H2 first: a delivery team comes to this page to collect files.

## Seen here, already planned

The header differs from the other steps (R6). The Rafeeq button covers the side column (J7).

## Left alone

The caveats worked out from the design that cannot be removed by hand, allowing a draft package to be generated, the "Concept preview · not functional" label on the authoring engine, and recording why a design cannot follow a standard.

# Rafeeq panel

Reviewed with AI drafting off. The panel is a list of things to look at, each with a reason and a link.

## Remaining

| # | Change | Why |
|---|--------|-----|
| K1 | Put what concerns the current page first | The panel shows the same initiative-wide points on every page. On step 12 the first one ends with "Go to step 12", a link to the page already open. |
| K2 | List what Rafeeq can do, with links | Its tools are spread over other pages: draft a journey, write narration, write practice scenarios, draft Arabic, give a second reading, draft the leadership summary, draft support messages. The panel mentions only two, and only when no initiative is open. |
| K3 | Let a point be marked "Noted" | The orange count stays on every page, including for things already handled, such as the blocked item with an alternative in place. Once noted, the count shows only what is new. |
| K4 | Offer a docked side panel | The panel floats over the page at 380 by 560 pixels and covers the content it is talking about. Docked, it sits beside the page. This also settles J7. |
| K5 | Rewrite the reasons in plain words | "The first step whose gate does not pass" and "blocked by a DAP dependency" are internal terms. Match I2, which removes "gate" from the step pages. |
| K6 | Make the panel useful outside an initiative | On the dashboard it says only "Open an initiative". It names the initiatives that need attention and why, matching D1. |

## Folded into the above

The "AI drafting off" explanation and the keyboard hint take permanent space at the top and bottom. Shrink both to a tag and a tooltip.

## Order

K1 and K2 first: together they turn the panel from a warning list into a guide.

## To decide

The panel has no box for typing a question. "Ask about this design" would be a new feature, not a fix, and is not in the six.

## Left alone

"Suggests, never decides" and "Why I say this" on every point, the AI on or off tag and working with AI off, hiding Rafeeq in the learner preview and the design document, and the draggable robot with its keyboard alternative and "Put it back".

# Initiative summary

The right content, but it repeats itself and almost nothing on it can be clicked.

## Remaining

| # | Change | Why |
|---|--------|-----|
| U1 | Remove the repeated progress | Progress appears three times: the group bar, six large group cards that say the same thing, and the "Where this stands" bar. Drop the six cards, or keep them and drop the other two. |
| U2 | Make everything that names a place a link | The page has only six controls. The five number tiles, the group cards, the blockers and the "Needs review" item are plain text. |
| U3 | Move "Summary for leadership" up and format it | The most useful thing to show a sponsor is at the bottom, below a full screen of progress. It is seven plain paragraphs whose lead words ("Purpose.", "What changes.") are not bold. |
| U4 | Say when the leadership summary is out of date | It says "If the design has changed, draft it again", but the studio knows whether the design changed after the summary was drafted. Show it when it has. |
| U5 | Sort the side column properly | "Blockers" lists an item needing review, repeated in the "Needs review" card below. The two things that block completion (the unaddressed barriers and the missing readiness evidence) sit under "Next action" instead. |
| U6 | Show the facts about the initiative, and explain "Version 22" | There is no owner, start date or last-changed date. "Version 22" is the number of saves, which reads as 22 designs. Show "Last changed: today, 14:05" and keep the version in a tooltip. |

## Order

U2 first: small, and it makes the page useful straight away. U1 and U3 together change how the page looks.

## Left alone

"Continue: …" as the main button, "Start a new design from this one", the "Confirmed by a person" tag and the line saying how the summary was drafted, Edit, Draft it again, Download and Remove on the summary, and the closing sentence that the design does not report that anyone is ready.

# Start an initiative page

The owner has said that more AI solutions will be added later. The items below assume a growing list of solutions.

## Remaining

| # | Change | Why |
|---|--------|-----|
| N1 | Merge "Start from" and the capability architecture tick box into one choice | The list says "An empty design", but the box below it is ticked by default and copies roles and target levels, so "empty" is not empty. Offer three options: empty, the solution's approved architecture, or a copy of an existing design. |
| N2 | Let the designer see and choose where the architecture comes from | The box copies from one initiative the tool picked, and calls it "approved". Locally it picked a leftover test initiative that was never approved. Show the source's status and let the designer change it. |
| N3 | Add "My solution is not listed" | The page lists existing solutions only, with no link to add one. With solutions added regularly, a missing one is normal. |
| N4 | Stop two initiatives getting the same name | The suggested name equals the existing initiative's name. Add a suffix only when the solution already has an initiative. |
| N5 | Ask for the owner here | The owner is asked later, inside step 1. The dashboard and solutions page want to show it first. |
| N6 | Say what a copy brings, and what happens next | Show a short list of what is copied and what starts empty, and one line on what comes next: the steps, starting at "Business process and value". |
| N7 | Make the solution chooser scale | Every solution is a full-width radio card in one list. Add a search box, group by sector, show a status tag on each, hide archived ones (S4), and preselect the solution when arriving from its own "Start an initiative" button. |

## Order

N1 and N2 first: they are where a designer could start from the wrong base without noticing.

## Effects of a growing list of solutions elsewhere

- Solutions page: search and sorting were folded in as minor; treat them as real items. Archiving (S4) becomes necessary.
- Dashboard: the grouped list gets long, so the "needs attention" row (D1) carries the page.
- Menu (M1): look again at renaming "Solutions" to "Initiatives". If the list of solutions becomes something people browse, "Solutions" may be the better name.

## Open

How many solutions are expected: a handful (grouping by sector is enough) or dozens (search and filters become the main way in)?

## Left alone

The short single-column form, the sentence that nothing is assumed about people, leaving the name empty to accept the suggestion, and landing on the first step that needs work after creating.

# Manifest page

Decision by the owner: demote the page. The manifest file stays essential; it is what carries a journey out of the studio. The page is needed only by a developer or platform specialist who wants to inspect the file.

## Remaining

| # | Change | Why |
|---|--------|-----|
| X1 | Take "Manifest" out of the journey builder's toolbar | A designer or sponsor never needs it, and it sits next to "Preview as learner". |
| X2 | Keep the download on the handoff page, with a small "View the file" link | The handoff page already has a download for each journey's manifest. The link is the way to the page for technical readers. Fits the single "Downloads" card in H2. |
| X3 | Small fixes on the page itself | Show that the journey is a draft (the word appears only inside the JSON). Fix the notice that reads "Design only" as a title and then starts "Design only." again. Add a link back to the builder. |

## Dropped with this decision

A readable view beside the JSON, search and folding in the JSON, untangling the figures, and a field guide for recipients. Reconsider the field guide if a platform team asks for it.

## Left alone

The manifest file and its contents, "Download JSON" with "Copy" beside it, and the design-only notice, which is also written into the file.

# Guidance readiness page

A register of which tasks have a walkthrough overlay and what learners get meanwhile.

## Remaining

| # | Change | Why |
|---|--------|-----|
| G1 | Fix the step tabs showing two pages as selected | On this page both "Journey builder" and "Guidance readiness" are highlighted as the current tab. |
| G2 | Show only the fields that fit the state | A "Planned" record still asks for validation evidence, validation date, launch address and revalidation date. Nine fields are shown at once, six squeezed into one row. Reveal each group as the state moves forward. |
| G3 | Turn "Not delivery-ready" into a checklist | It says "A DAP overlay is planned, but not implemented". List what is still needed: implemented, validated with evidence, launch address recorded, access approved. Tick each as it is met. |
| G4 | Drop the row of five state chips at the top, or make it a filter | The same five states appear again inside every record as the chooser. The top row looks clickable but does nothing. With many records it is useful as a filter with counts. |
| G5 | Say which tasks need a record | "Add a coverage record" offers all remaining tasks, but only a task with a guided walkthrough in a journey needs one. Mark those as needed and the rest as optional. |
| G6 | Allow a record to be removed, and tidy the state chooser | No way to remove a record added by mistake was seen. The state buttons inside the record are small and touch each other. |

## Order

G1 first: it is a visible bug. G2 and G3 together make the page much easier to fill in.

## Seen here, already planned

The header sits above the group bar, unlike the step pages (R6).

## Left alone

"Only the last state, with a launch address and approved access, is delivery-ready", "This tool never opens it" on the launch address, the "Depends on this record" list with its link to the journey item, the alternative and risk fields, and hiding this page until a design uses a guided walkthrough.

# Authoring engine concept

Decision by the owner: the simulated floor is the main thing on this page. Today the page is about nine screens long and mixes a real work plan with a concept simulation. The target is about two screens: the floor, then tabs for the work plan and the rules.

## Remaining

| # | Change | Why |
|---|--------|-----|
| E1 | Open the page on the floor | The floor sits full width directly under a one-line header. The six "How it would work" steps shrink to a thin strip above it. The work plan moves to a second tab, "Work plan · 27 assets". |
| E2 | Move the download into the page header | "Download production brief" is the only thing a team can use today and sits at the very bottom. As a header button it is on the first screen without pushing the floor down. |
| E3 | Shorten the work plan table and link it to the floor | The table runs to about four screens for 27 rows because every row repeats the full journey name. Group by journey and milestone. Selecting an asset in "What just happened" opens its row in the work plan. |
| E4 | Show the six agents only on the floor | They appear three times: on the floor, in a status table, and as photo cards in "Meet the team". Selecting an agent opens a side panel with the portrait, what they do, their queue and "Talk to". The grid goes; the status table becomes a narrow strip beside the floor. |
| E5 | Label the team clearly as AI agents | Human names, realistic portraits and "Talk to Noura" could be taken for ministry staff. An "AI agent" tag on every portrait and in the chat panel. Required with this change, not polish. |
| E6 | One fixed label on the floor in place of six notices | "Simulation · the engine is not connected", always visible on the floor. The other notices go. Required with this change, not polish. |
| E7 | Give the floor the screen, and add a full-screen mode | It fills the first screen with the counters and controls laid over it, and has a present mode like V1 in the learner preview. |
| E8 | Move the rules into the floor's side panel | "Sign-off desk", "What stays with people" and "What the engine would ask" are the rules of the simulation. As separate sections they make the page long again. |

## Risk

The floor simulates something that does not exist yet. Putting it first makes it easier for a visitor to believe the engine is running. E5 and E6 carry that weight.

## Links to other parts

Landing page item 2 (show the virtual office) can link straight to this floor.

## Left alone

The simulation itself with play, speed and credits, the disabled "Send to authoring engine" button with its reason, and the filters by role and journey on the work plan.

# Design document

Read on screen and printed to PDF (13 pages for the demo design). Complete and honest, but not yet a document a ministry would circulate.

## Remaining

| # | Change | Why |
|---|--------|-----|
| Y1 | Add a cover page, a contents list and page footers | The PDF starts straight into the title with no cover, logo, contents or page numbers. The footer carries the initiative name, the version, "Draft" where it applies, and "page 3 of 13". Use the existing logo file; it is not redrawn. |
| Y2 | Fix the page breaks | Page 3 holds one two-row table and is otherwise blank; page 4 is half empty. Let tables continue across pages with their header row repeated. |
| Y3 | Move the delivery standards to an appendix | Their full text takes almost a quarter of the document, between the activity catalogue and the journeys. Keep one line per standard in the body, with exceptions shown. |
| Y4 | Clean up empty and repeated content | Empty fields print as bare labels ("AI:", "Exceptions:"). One table repeats the same rationale sentence in all ten rows. Show "Not recorded" and state a shared rationale once above the table. |
| Y5 | Number the sections consistently and format the leadership summary | Headings run "5", "5–6", "7", "7a", "8–9", then several with no number. The leadership summary has no space between paragraphs and no bold lead words (same as U3). |
| Y6 | Draw each journey, and use one date format | Journeys appear only as tables; the document has two pictures, both capability charts. Add a simple path of milestones and items per journey. Dates mix "Sunday, 13 December 2026" with "2026-12-01". |

## Order

Y1 and Y2 first: they are what a reader notices before reading a word.

## Seen here, already planned

"taxonomy version" should read "framework version" (T5). "DAP" should be said in plain words (K5).

## Left alone

"Read this first" with the caveats at the top, the two capability charts with their legend, the source column on every table, the sentence that the JSON package is the authoritative version, and printing through the browser.

# Guided demo

A complete, end-to-end example inside the tool, built on synthetic data, for presenting the studio to a client. It is two things over the same records: a finished initiative that can be opened and edited like any other, and a guided walk that takes a presenter through it in the tool's own order. There is no video and there are no static pictures: every screen in the walk is the live screen.

Owner decisions: the storyline follows the order a user works through the tool; a short cold open keeps the hook; the demo follows the tool's own structure (five user types, seven capability domains), not the team's earlier table.

## The scenario

All of it is synthetic and labelled so. People are roles; no personal names are invented.

- Solution: Permit & Licensing Agent, Municipalities. Pilot in three municipalities, 174 people. Illustrative value: a permit review goes from 9 to 4 working days.
- Six changed tasks and six change impacts, each rated.
- Five roles, one per user type:

| Role | User type | People |
|------|-----------|--------|
| Licensing Officer | End User | 120 |
| Senior Licensing Reviewer | Approver | 25 |
| Licensing Section Head | People Manager | 18 |
| Permit System Administrator | Administrator | 6 |
| Director of Licensing Services | Executive Leader | 5 |

- Target levels on the seven domains (Aw Awareness, Ap Application, Ma Mastery, Ad Advocacy, – not required), in the order Literacy, Prompting, Data judgement, Responsible AI, Workflow redesign, Decision-making, Leadership:

| Role | Levels |
|------|--------|
| Licensing Officer | Ap, Ap, Ap, Ap, Aw, Ap, – |
| Senior Licensing Reviewer | Ap, Aw, Ma, Ma, Aw, Ma, Aw |
| Licensing Section Head | Ap, Aw, Ap, Ma, Ap, Ma, Ap |
| Permit System Administrator | Ma, Ma, Ap, Ap, Ma, Aw, – |
| Director of Licensing Services | Aw, –, Aw, Ap, Ap, Ap, Ad |

- Current levels come from evidence only. Some cells stay Unknown and lead to a diagnostic.
- Persona mix per group, from the pulse survey (Skeptics / Learners / Practitioners / Role models): Officers in the pilot, 34 of 40 answered, 30/45/20/5; other officers not assessed; Senior Reviewers, 21 of 25, 50/30/20/0; Section Heads, 15 of 18, 20/40/30/10; Administrators not reported because the group is too small; Directors not surveyed.
- 19 objectives and 36 activities, with foundation activities shared between roles (every gap has an objective).
- Five complete journeys: Officer about 3.5 hours, Senior Reviewer about 3, Section Head about 2, Administrator about 4, Director about 1. They include a fast track, support tracks, and one guided walkthrough that is blocked with a lab as its alternative.
- Reinforcement, and the readiness evidence design.
- Design review: "Returned for changes", then "Approved". Package version 1 generated, then one change made so it shows as out of date.
- The thread: one item, the Sandbox review lab in the Officer's journey, with a clean trail back to one objective ("Verify the agent's output before approving a permit"), one gap (Data judgement) and one change ("Officers move from checking documents by hand to verifying AI output").
- Portfolio: five synthetic solutions at different stages. Permit & licensing agent complete; Citizen enquiry assistant midway; Inspection triage model just started; Land & asset data copilot and Housing programme analytics with a profile only.

## The storyline

About 12 minutes. One lesson is questioned at the start and answered at stage 5.

| # | Where | What the presenter shows and does | The point | Time |
|---|-------|-----------------------------------|-----------|------|
| Open | Learner preview | The Licensing Officer's finished journey, full screen. Open the Sandbox review lab. | "Why is this lesson here, for this person, at this point?" Left unanswered. | 30 s |
| 1 | Solution and business | What the agent does, the pilot, the 174 people, the 9-to-4-day target. | The design starts from the solution, not from a course list. | 1 min |
| 2 | Change impact | The six changes, each rated. Pause on the change behind the thread. | First part of the answer. | 1 min |
| 3 | People and capability | Roles and target levels, current levels with Unknown cells, the survey mix per group. | Unknown is not zero. Support follows the survey, not the job title. Second part of the answer. | 2.5 min |
| 4 | Learning design | Objectives and activities, each tied to a change. Open the thread's objective. | Nothing is taught without a reason. Third part of the answer. | 1 min |
| 5 | Learning journey | Ask Rafeeq for a draft, live; accept or edit it. Open the Officer's journey and the Sandbox review lab: it names the change, the gap and the objective. Then the phone and Arabic view. | Rafeeq drafts, a person decides. The opening question is answered. | 2.5 min |
| 6 | Readiness and handoff | Readiness evidence and the design review. Go back, change one rating to High, return: the review flags it. Then the handoff package and the design document. | The design reacts. The studio says how readiness will be assessed and never claims it is achieved. | 2 min |
| 7 | Authoring engine | Press "Play the day" on the floor. | From design to production, labelled as a simulation. | 1 min |
| Finish | Solutions, then the dashboard | Five solutions at different stages. Start a second initiative from the approved architecture. Close on the dashboard's "Capability across solutions" view (D7). | The second solution is faster. | 1 min |

Stage 6 holds the only backward step, and it is deliberate.

## Remaining

| # | Change | Why |
|---|--------|-----|
| DM1 | Enter the scenario as a normal, complete initiative | Every step filled from stage 1 to the handoff, all five journeys built, on the seven domains (needs C1–C6). It replaces today's two-role demo and opens from Solutions like any other initiative. |
| DM2 | Tag it "Demo", next to "Synthetic data" | The tag shows on the solution, the initiative and its packages. A "Hide demo" switch takes demo records out of the lists. |
| DM3 | "Load demo data" and "Reset demo data" | On the Settings Installation tab (T4) and on the Demo page. They touch only records tagged Demo, so a presenter can change things live and put them back. |
| DM4 | Add the four other synthetic solutions | The portfolio at different stages, for the finish and for the Solutions and Dashboard pages. Tagged Demo. |
| DM5 | A Demo page | A menu item and a "Take the guided demo" button on the landing page. The page gives the story in one sentence, a picture of the finished journey, the stages with a "Show me" link each, and "Start the demo". |
| DM6 | The guide strip | A bar at the bottom of the live screen during the walk: the stage, what to notice, progress, Back and Next. It starts with "Before we start" for the cold open, marks the three parts of the answer, and can be left and resumed at the same step. Keyboard reachable, announced to screen readers, and closable. |
| DM7 | Write the Arabic text for the Officer's journey | Stage 5 shows the Arabic view; today 1 of 44 lines is filled. |
| DM8 | Update the automated checks | The end-to-end checks are tied to today's two-role demo data. This is the largest part of the work in DM1. |

## Order

1. C1–C6, DM1, DM2, DM3, DM8: the seven domains and the finished initiative.
2. DM4, DM5, DM6, the authoring floor as the main thing (E1–E8), and the dashboard's "Capability across solutions" view (D7).
3. DM7 and the polish the stages rely on: V1 (full-screen preview), V5, N1–N2, Y1–Y2, G1.

## Depends on

- Stage 5 needs the AI key set on the server. Without it Rafeeq cannot draft live and the presenter shows a draft made earlier.
- The opening and stage 5 use the full-screen preview (V1). Stage 7 uses the floor as the main thing (E1, E7).

## To decide

- Whether the "what to notice" notes on the strip show to the room or only to the presenter.
- Whether to add finished sample assets (a storyboard, a scenario assessment with its rubric, a job aid, narration in English and Arabic), labelled as synthetic samples, so a signed-off asset can be opened.

## Rules that stay

Demo data is synthetic and labelled. Simulated progress is labelled. Persona mix comes from the survey per group and never from a job title. The floor is a simulation of an engine that is not connected. Nothing is published, enrolled or tracked.
