// DAP-01 to DAP-03: a guided walkthrough or in-workflow practice may be proposed at any time, but
// it is delivery-ready only when the overlay is implemented and validated for the exact task, and
// its launch address and access have been approved.
import { DAP_MODALITIES, type DapCoverage, type DapState, type Initiative } from '../model.ts';

// On-screen guidance stays out of sight until a design asks for it: a guided walkthrough or
// in-workflow practice chosen as a learning mode, added to the catalogue, or placed in a journey.
export const usesDap = (i: Initiative): boolean =>
  i.interventions.some(x => DAP_MODALITIES.includes(x.modality)) || i.activities.some(a => DAP_MODALITIES.includes(a.type)) || i.journeys.some(j => j.nodes.some(n => !!n.dapCoverageId));

export const DAP_STATE_NAMES: Record<DapState, string> = {
  notAssessed: 'Not assessed',
  unavailable: 'Unavailable',
  planned: 'Planned',
  unvalidated: 'Implemented, not validated',
  validated: 'Implemented and validated'
};

export interface DapReadiness {
  deliveryReady: boolean;
  // How the activity is shown while it is not ready.
  display: 'proposed' | 'blocked' | 'planned' | 'ready';
  reason: string;
}

export function dapReadiness(c: DapCoverage | undefined): DapReadiness {
  if (!c) return { deliveryReady: false, display: 'proposed', reason: 'No DAP coverage record exists for this task.' };
  switch (c.state) {
    case 'notAssessed':
      return { deliveryReady: false, display: 'proposed', reason: 'DAP coverage for this task has not been assessed.' };
    case 'unavailable':
      return { deliveryReady: false, display: 'blocked', reason: 'No DAP overlay is available for this task.' };
    case 'planned':
      return { deliveryReady: false, display: 'planned', reason: `A DAP overlay is planned${c.plannedDate ? ` for ${c.plannedDate}` : ''}${c.owner ? `, owned by ${c.owner}` : ''}, but not implemented.` };
    case 'unvalidated':
      return { deliveryReady: false, display: 'blocked', reason: 'The DAP overlay is implemented but has not been validated for this task.' };
    case 'validated': {
      const missing = [!c.launchUrl && 'a launch address', !c.accessApproved && 'approved access'].filter(Boolean);
      if (missing.length) return { deliveryReady: false, display: 'blocked', reason: `The DAP overlay is validated, but ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} still missing.` };
      return { deliveryReady: true, display: 'ready', reason: 'The DAP overlay is validated for this task, with launch address and access approved.' };
    }
  }
}
