// The demonstration set: every solution and initiative that "Load demo data" adds and "Reset demo
// data" puts back. All of it is synthetic and tagged Demo.
import type { Initiative, Solution } from '../model.ts';
import { PERMIT_SOLUTION, permitLicensingInitiative } from './permitLicensing.ts';

export const demoSolutions = (): Solution[] => [structuredClone(PERMIT_SOLUTION)];
export const demoInitiatives = (): Initiative[] => [permitLicensingInitiative()];
