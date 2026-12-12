// Display names for the fixed vocabularies.
import type { Modality, NodeKind, Priority, Severity, JourneyStatus } from './model.ts';

export const MODALITY_NAMES: Record<Modality, string> = {
  elearning: 'E-learning', microlearning: 'Microlearning', video: 'Video', workshop: 'Workshop', lab: 'Lab',
  simulation: 'Simulation', scenarioAssessment: 'Scenario assessment', coaching: 'Coaching', peerLearning: 'Peer learning',
  jobAid: 'Job aid', guidedWalkthrough: 'Guided walkthrough', inWorkflowPractice: 'In-workflow practice'
};
export const NODE_KIND_NAMES: Record<NodeKind, string> = { activity: 'Learning activity', assessment: 'Assessment', practice: 'Practice', support: 'Support' };
export const PRIORITY_NAMES: Record<Priority, string> = { critical: 'Critical', high: 'High', standard: 'Standard' };
export const SEVERITY_NAMES: Record<Severity, string> = { low: 'Low', medium: 'Medium', high: 'High' };
export const JOURNEY_STATUS_NAMES: Record<JourneyStatus, string> = { draft: 'Draft', inReview: 'In review', approved: 'Approved' };
export const minutes = (m: number) => m <= 0 ? 'No set time' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
