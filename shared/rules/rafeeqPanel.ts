// What the Rafeeq panel shows, worked out without the screen: which points concern the page that
// is open, which a person has marked "Noted", what Rafeeq can draft and where each tool lives, and
// which initiatives need attention when none is open. Nothing here calls a model.
import { stepPath, type Initiative } from '../model.ts';
import type { Observation } from '../rafeeq.ts';
import type { Progress } from './gates.ts';
import type { Attention } from './attention.ts';

const pathOf = (to: string) => to.split(/[?#]/)[0];

// ---------- The page that is open ----------
// A point concerns a page when its link leads there, or when it names the page among its own.
export const concerns = (o: Observation, pathname: string): boolean => pathOf(o.to) === pathname || (o.pages ?? []).includes(pathname);

// True when following the link would change nothing: same page, and the same query if the link has one.
export function isHere(to: string, pathname: string, search = ''): boolean {
  const [path, query = ''] = to.split('#')[0].split('?');
  return path === pathname && (!query || `?${query}` === search);
}

// On the page of a step that is still open, and is not the "next" step already pointed out, say so.
export function pagePoints(initiativeId: string, p: Progress, pathname: string): Observation[] {
  const s = p.steps.find(x => stepPath(initiativeId, x.step.n) === pathname);
  if (!s || s.state === 'complete' || s.step.n === p.current?.step.n) return [];
  return [{ id: `step:${s.step.n}`, tone: 'info', text: `Step ${s.step.n}, ${s.step.title}, is still open. ${s.missing[0]}`, why: 'This step has something left before it is complete.', to: pathname, action: `Go to step ${s.step.n}` }];
}

// ---------- Noted ----------
// A point is remembered by its id and its words, so a point whose facts change comes back.
export const pointKey = (o: Observation): string => `${o.id}|${o.text}`;
export const notedStore = (initiativeId: string): string => `momah.rafeeq.noted.${initiativeId}`;
export function parseNoted(raw: string | null | undefined): string[] {
  try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; }
}
export function markNoted(list: string[], key: string, on: boolean): string[] {
  const rest = list.filter(k => k !== key);
  return on ? [...rest, key].slice(-200) : rest;
}

export interface Arranged {
  here: Observation[];       // about the page that is open, not noted
  elsewhere: Observation[];  // the rest of the initiative, not noted
  noted: Observation[];
  clear: Observation | null; // the "nothing needs attention" line, when that is all there is
  count: number;             // what the number on the robot shows
}
export function arrange(points: Observation[], pathname: string, noted: string[]): Arranged {
  const marked = new Set(noted);
  const real = points.filter(o => o.tone !== 'ok');
  const open = real.filter(o => !marked.has(pointKey(o)));
  return {
    here: open.filter(o => concerns(o, pathname)),
    elsewhere: open.filter(o => !concerns(o, pathname)),
    noted: real.filter(o => marked.has(pointKey(o))),
    clear: real.length ? null : points.find(o => o.tone === 'ok') ?? null,
    count: open.length
  };
}

// ---------- What Rafeeq can do ----------
export interface Tool {
  id: 'journey' | 'narration' | 'scenario' | 'arabic' | 'reading' | 'summary' | 'messages';
  title: string;
  // Where the tool is, in words, and the address of that screen.
  where: string;
  to: string;
  // What works with AI drafting off, and what AI drafting adds.
  withoutAi: string;
  withAi: string;
}
// Three of the tools sit inside a journey's builder. From the builder they point at the journey
// that is open, from anywhere else at the first journey, and with no journey at the list of journeys.
export function tools(init: Initiative, pathname: string): Tool[] {
  const base = `/i/${init.id}`;
  const openId = new RegExp(`^${base}/journeys/([^/]+)`).exec(pathname)?.[1];
  const journey = init.journeys.find(j => j.id === openId) ?? init.journeys[0];
  const builder = journey ? `${base}/journeys/${journey.id}` : `${base}/journeys`;
  const inBuilder = (place: string) => journey ? `In the builder of “${journey.title}”: ${place}.` : `Needs a journey first. Then, in its builder: ${place}.`;
  return [
    { id: 'journey', title: 'Draft a journey', where: 'On the Journeys page.', to: `${base}/journeys?draft=1`,
      withoutAi: 'Arranges a role’s catalogue activities into five stages by type of activity.', withAi: 'Orders them around the role’s gaps and objectives.' },
    { id: 'narration', title: 'Write a narration script', where: inBuilder('Journey settings, or any milestone'), to: builder,
      withoutAi: 'Writes a plain script from the outcome and the items.', withAi: 'Writes it for the role and says what it emphasised.' },
    { id: 'scenario', title: 'Write a practice scenario', where: 'In Objectives: open an objective.', to: `${base}/steps/8`,
      withoutAi: 'Builds a standard scenario and questions from what the task records.', withAi: 'Writes a fuller case for the role.' },
    { id: 'arabic', title: 'Draft Arabic for learner text', where: inBuilder('the Arabic button'), to: builder,
      withoutAi: 'Arabic can be typed in and confirmed line by line.', withAi: 'Drafts every line. A person still confirms each one.' },
    { id: 'reading', title: 'Give the design a second reading', where: 'On the Design review page.', to: `${base}/review`,
      withoutAi: 'The studio’s rules list where a complete design is still thin.', withAi: 'Rafeeq reads the whole design and adds notes of its own.' },
    { id: 'summary', title: 'Draft the leadership summary', where: 'On the Summary page.', to: `${base}/summary`,
      withoutAi: 'Assembles one page from the facts the design holds.', withAi: 'Writes the page from the same facts.' },
    { id: 'messages', title: 'Draft support messages', where: inBuilder('Support tracks, on a support'), to: builder,
      withoutAi: 'Writes a plain notice for a support, for a persona the change team has recorded.', withAi: 'Words it for that persona.' }
  ];
}

// ---------- Outside an initiative ----------
export interface AttentionRow { id: string; name: string; attention: Attention; taxonomyPending: boolean; next: { n: number; title: string } | null }
export interface AttentionItem { id: string; name: string; reasons: string[]; to: string; action: string }
// The initiatives that need someone, most pressing first, each with its reasons in words and a
// link to where the first reason is dealt with. An approved, complete design is left out.
export function attentionList(rows: AttentionRow[]): AttentionItem[] {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return rows.map((r, order) => {
    const a = r.attention, base = `/i/${r.id}`;
    const all: { rank: number; text: string; to: string; action: string }[] = [];
    if (a.blockers) all.push({ rank: 0, text: n(a.blockers, 'open blocker', 'open blockers'), to: `${base}/summary`, action: 'Open the summary' });
    if (a.review) all.push({ rank: 1, text: n(a.review, 'item needs review', 'items need review'), to: `${base}/review`, action: 'Open the review' });
    if (r.taxonomyPending) all.push({ rank: 1, text: 'The capability taxonomy changed and no decision is recorded', to: `${base}/summary`, action: 'Open the summary' });
    if (a.awaitingApproval) all.push({ rank: 2, text: 'Ready for a decision, not yet approved', to: `${base}/review`, action: 'Open the review' });
    else if (a.inProgress && r.next) all.push({ rank: 3, text: `Next: step ${r.next.n}, ${r.next.title}`, to: stepPath(r.id, r.next.n), action: `Go to step ${r.next.n}` });
    return { r, all, order };
  }).filter(x => x.all.length > 0)
    .sort((x, y) => x.all[0].rank - y.all[0].rank || x.order - y.order)
    .map(({ r, all }) => ({ id: r.id, name: r.name, reasons: all.map(x => x.text), to: all[0].to, action: all[0].action }));
}
