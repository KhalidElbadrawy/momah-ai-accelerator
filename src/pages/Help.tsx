// Help: how the studio works, in the order a designer meets it.
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { STAGES, STEPS } from '../../shared/model.ts';
import { GuideHead, OnThisPage, useHashTarget, type PageItem } from '../components/GuideParts.tsx';

const IDEAS: { short: string; icon: IconName; title: string; text: string }[] = [
  { short: 'Three separate things', icon: 'grid', title: 'Role, proficiency and adoption are three separate things', text: 'The role and its tasks set the capability target. Evidence of current level sets the gap; when there is no evidence the level stays Unknown and a diagnostic is recommended. Adoption evidence about a cohort shapes coaching and reinforcement, and never changes a capability target.' },
  { short: 'The journey is the product', icon: 'route', title: 'The journey is the product', text: 'The Journey Builder arranges catalogue activities into milestones and modules with prerequisites, branches and assessment gates. The learner preview walks it with simulated progress. The manifest is the same journey as versioned JSON. The printable document is secondary.' },
  { short: 'On-screen guidance', icon: 'shield', title: 'On-screen guidance appears only when you use it', text: 'Nothing about on-screen guidance is shown until a design chooses a guided walkthrough. From then on, a guided walkthrough is delivery-ready only when its overlay is validated for the exact task, with an approved launch address and access. Until then it shows as blocked, with the reason and a different activity as its alternative.' },
  { short: 'Framework and architecture', icon: 'layers', title: 'A framework, then an architecture', text: 'The capability framework says what each level looks like in each domain, as behaviours you could observe at work. A solution\'s capability architecture places every role on that grid: a level, or a decision that the domain is not required, each with its reason. User types, such as End User or People Manager, are one list for the whole ministry; each solution ticks the ones that apply and sets its own levels, which give a role its starting levels and journey outline; the role\'s own tasks still decide, and a person confirms every level. A current level with no evidence stays Unknown and is never drawn or counted as zero.' },
  { short: 'Personas and support', icon: 'people', title: 'Personas shape support, never the path', text: 'A role decides which journey a person follows. An adoption persona (Skeptic, Learner, Practitioner or Role model) decides which support track they get inside it. The change team records the mix of personas for each cohort, with its evidence. The studio never places a named person: the handoff states the rule the learning platform follows at launch, using the pulse survey in the Adoption personas guide. Someone with no persona gets the core journey with standard support.' },
  { short: 'Needs review', icon: 'warn', title: 'Needs review', text: 'Each item remembers what it was built on. When an earlier decision changes, everything built on it is flagged with the reason and keeps its values. Confirm it is still correct, or edit it. A design cannot be approved while flags are open.' },
  { short: 'Import instead of typing', icon: 'download', title: 'Import instead of typing', text: 'Tasks, change impacts, roles, current capability, adoption cohorts, activities and a solution profile can be imported. A CSV or Excel file is read on your device and works with AI off. A PDF, Word, PowerPoint or picture file is sent to the AI model so Rafeeq can read it. Either way you see a list first: accept, edit or dismiss each item, and rows that do not fit are listed with the reason. A level is never taken without its evidence. The change team\'s assessment comes in as a file with a version and a date: a snapshot, not a live connection.' },
  { short: 'Start from a copy', icon: 'copy', title: 'Start from a design you already have', text: 'A new initiative can begin as a copy of another. The tasks, roles, objectives, activities and journeys come across; target levels arrive to confirm and journeys arrive as drafts. What was found out about people stays behind: current capability levels, persona mixes, on-screen guidance validation and approvals all start empty. Each list can also be exported as a spreadsheet, edited, and imported back: a row that names an item already here updates it, and every update is shown first.' },
  { short: 'What an approval covers', icon: 'flag', title: 'An approval covers the design as it was', text: 'When a design is approved the studio keeps a record of it. After that, the Design review page lists what was added, changed or removed since, the summary shows the count, and the handoff page and package carry a warning. Approve again to cover the changes.' },
  { short: 'Rafeeq suggests', icon: 'sparkle', title: 'Rafeeq suggests, you decide', text: 'Rafeeq points out what needs attention, drafts journeys and writes narration. Every suggestion shows where it came from, why, and what it assumed, and nothing changes until you accept it. With AI switched off, suggestions come from the studio\'s rules.' },
  { short: 'High-severity changes', icon: 'flag', title: 'A high-severity change should be practised', text: 'When the change assessment rates a change high for a role, the journey builder checks that the role\'s journey has a practice or assessment item on that task. If not, it says so, offers the hands-on activities the catalogue has for the task, and lets you record why reinforcement is enough. The rules decide this, not AI, and it never blocks approval. Items that answer a high-severity change are tagged, and the manifest records how each one is answered.' },
  { short: 'More drafts from Rafeeq', icon: 'sparkle', title: 'Five more drafts from Rafeeq', text: 'On an objective, Rafeeq drafts a practice scenario and questions from the task: where the AI acts, where a person checks, and the exception. On the Design review page it gives a second reading of the design, with the reason for each note; the notes are advice and never block approval. In the journey builder it drafts Arabic beside the English for the text a learner reads; a person confirms each line, and only confirmed lines reach the manifest and the preview. In a support track it drafts the wording of a support, only for a persona the change team has recorded for the role, and the wording never tells a learner which group they were placed in. On the summary page it drafts one page for leadership from what the design holds. With AI off, all of these except Arabic come from the studio\'s rules, and Arabic can be typed in.' },
  { short: 'Delivery standards', icon: 'book', title: 'Delivery standards travel with the design', text: 'The ministry keeps one set of standards for how each learning mode and each persona\'s support must be developed, implemented and accepted. The handoff package carries the standards for the modes and tracks a design uses. Where a design cannot follow one, it records the exception and the reason.' },
  { short: 'The authoring engine', icon: 'sparkle', title: 'The authoring engine is a concept', text: 'From the Handoff page you can open a preview of how a team of agents would build a design\'s learning assets. No agent runs and nothing is produced. The work plan on that page is real: every asset the design calls for, who would build it and the standard it must meet, and it downloads as a production brief. The team sits at desks: open a desk to ask that agent what it would do with your design. The suggested questions are answered from the studio\'s rules; typing your own question needs Rafeeq\'s AI. The characters are illustrations and the agents explain, they do not build. The floor above the desks plays a simulated day: who would work on what, who hands over to whom, and who ends up in the break area when the work or the credits run out. It is a simulation worked out from your plan by fixed rules; credits are illustrative and you can change them to see where the plan stalls. Majed can send work back to its builder, and finished assets wait at the sign-off desk, where you stand in for the people who decide: sign an asset off or send it back once. Signing off there approves nothing real. The wall board says no engine is connected; the panel under the floor shows the status message a connected engine would send.' },
  { short: 'Design, not delivery', icon: 'file', title: 'Design, not delivery', text: 'The studio defines how readiness will be assessed. It never reports that readiness has been achieved. It does not publish to a learning platform, enrol learners, track real progress or launch guidance.' }
];
const KEYS: [string, string][] = [
  ['Tab and Shift + Tab', 'Move between controls. The focused control has a green outline.'],
  ['Enter or Space', 'Open a card, press a button, tick a box.'],
  ['Escape', 'Close a side panel or Rafeeq.'],
  ['Move earlier / Move later buttons', 'Reorder journey items and milestones without dragging.'],
  ['Shift + arrow keys on Rafeeq', 'Move the robot out of the way.']
];

const PAGE: PageItem[] = [
  { id: 'h-ideas', label: 'The ideas the studio is built on' },
  ...IDEAS.map((x, i) => ({ id: `idea-${i + 1}`, label: x.short, sub: true })),
  { id: 'h-steps', label: 'The flow' },
  { id: 'h-keys', label: 'Using the keyboard' },
  { id: 'h-try', label: 'Start with an AI solution' }
];

export function HelpPage() {
  useHashTarget();
  return (
    <div className="wrap page help">
      <GuideHead title="How the studio works" lead="The ideas the design studio is built on, what each step is for, and how to use it with a keyboard."
        status={<p className="guide-status"><span className="tag neutral"><Icon name="help" /> A guide to this build</span><span className="caption faint">Nothing on this tab is edited in Settings</span></p>} />
      <div className="guide-cols">
        <OnThisPage items={PAGE} className="side" />
        <div className="guide-main">
          <section aria-labelledby="h-ideas">
            <h2 className="heading-md guide-target" id="h-ideas">The ideas the studio is built on</h2>
            <div className="help-grid">
              {IDEAS.map((x, i) => <article className="card guide-target" id={`idea-${i + 1}`} key={x.title} data-reveal style={{ '--i': i % 3 } as React.CSSProperties}><span className="help-icon"><Icon name={x.icon} /></span><h3 className="heading-xs">{x.title}</h3><p className="body-sm muted">{x.text}</p></article>)}
            </div>
          </section>
          <section aria-labelledby="h-steps">
            <h2 className="heading-md guide-target" id="h-steps">The flow</h2>
            <p className="muted">An initiative is one flow in six groups, from the AI solution to the handoff. Opening an initiative takes you to the step that needs attention next. Each step has a gate: what must be true before later steps can rely on it.</p>
            <ol className="help-groups">
              {STAGES.map((g, i) => (
                <li key={g}><span className="level-n" aria-hidden="true">{i + 1}</span>
                  <div><b>{g}</b><ul>{STEPS.filter(s => s.stage === g).map(s => <li key={s.n}><b>{s.title}</b><span className="body-sm muted"> · produces: {s.output}</span></li>)}</ul></div>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="h-keys">
            <h2 className="heading-md guide-target" id="h-keys">Using the keyboard</h2>
            <dl className="kv keys">{KEYS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p className="body-sm muted">Status is always written in words beside its colour. Animations are reduced when your device asks for reduced motion.</p>
          </section>
          <section className="card help-cta" aria-labelledby="h-try">
            <div><h2 className="heading-sm guide-target" id="h-try">Start with an AI solution</h2><p className="body-sm muted">Choose a solution and start an initiative for it. The flow takes it from there.</p></div>
            <Link className="btn btn-primary" to="/solutions">Open Initiatives <Icon name="arrow" flip /></Link>
          </section>
          <p className="body-sm muted">New to the studio? <Link to="/demo">Watch the guided demo</Link>: one finished design, walked from start to handoff in about 12 minutes, on synthetic data.</p>
        </div>
      </div>
    </div>
  );
}
