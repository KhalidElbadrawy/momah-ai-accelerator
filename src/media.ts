// The media library: pictures and a short film that ship with the application.
// They were generated for this tool and are illustrative. A key such as "apply" names a library
// item; "media:<id>" names something uploaded or generated and stored by the server (an id
// starting with v is a clip).
import type { Modality } from '../shared/model.ts';

const pick = (found: Record<string, unknown>) => Object.fromEntries(Object.entries(found).map(([p, url]) => [p.split('/').pop()!.replace(/\.\w+$/, ''), url as string]));
const images = pick(import.meta.glob('./assets/media/*.webp', { eager: true, query: '?url', import: 'default' }));
const video = pick(import.meta.glob('./assets/media/*.mp4', { eager: true, query: '?url', import: 'default' }));

export const COVERS: { key: string; label: string }[] = [
  { key: 'cover-officer', label: 'Permit desk' }, { key: 'cover-manager', label: 'Oversight dashboards' },
  { key: 'understand', label: 'Ideas and basics' }, { key: 'prepare', label: 'Checklist and workflow' },
  { key: 'apply', label: 'Hands-on practice' }, { key: 'demonstrate', label: 'Scorecard and target' },
  { key: 'reinforce', label: 'Peers around a table' }, { key: 'microlearning', label: 'Short lesson' },
  { key: 'video', label: 'Video lesson' }, { key: 'workshop', label: 'Workshop room' },
  { key: 'simulation', label: 'Branching scenario' }, { key: 'coaching', label: 'Coaching conversation' },
  { key: 'walkthrough', label: 'On-screen guidance' }, { key: 'verify', label: 'Checking documents' }
];
const MODALITY_COVER: Record<Modality, string> = {
  elearning: 'understand', microlearning: 'microlearning', video: 'video', workshop: 'workshop', lab: 'apply', simulation: 'simulation',
  scenarioAssessment: 'demonstrate', coaching: 'coaching', peerLearning: 'reinforce', jobAid: 'prepare', guidedWalkthrough: 'walkthrough', inWorkflowPractice: 'walkthrough'
};

const stored = (key: string) => key.startsWith('media:') ? `/api/media/${key.slice(6)}` : null;
export const imageUrl = (key: string | undefined | null): string | null => !key ? null : stored(key) ?? images[key] ?? null;
export const modalityCover = (m: Modality | undefined): string => images[MODALITY_COVER[m ?? 'elearning']];
export const rafeeqImage = images['rafeeq'];
export const pathFilm = { src: video['path'], poster: images['path-poster'] };
export const isClip = (key: string | undefined | null): boolean => !!key && key.startsWith('media:v');
// The authoring engine team: one illustrated character per agent, each at a desk.
export const teamImage = (agent: string): string => images[`team-${agent}`];
export const teamFloor: string = images['team-floor'];
export const teamBody = (agent: string): string => images[`team-body-${agent}`];
export const teamSeat = (agent: string): string => images[`team-seat-${agent}`];
