// The demonstration set: every solution and initiative that "Load demo data" adds and "Reset demo
// data" puts back. All of it is synthetic and tagged Demo. The finished Permit & Licensing design
// comes first; the others show a portfolio at different stages.
import type { Initiative, Solution } from '../model.ts';
import { PERMIT_SOLUTION, permitLicensingInitiative } from './permitLicensing.ts';
import { PORTFOLIO_SOLUTIONS, portfolioInitiatives } from './portfolio.ts';

export const demoSolutions = (): Solution[] => [PERMIT_SOLUTION, ...PORTFOLIO_SOLUTIONS].map(s => structuredClone(s));
export const demoInitiatives = (): Initiative[] => [permitLicensingInitiative(), ...portfolioInitiatives()];
