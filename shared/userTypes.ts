// User types: the ministry-wide list of ways people use an AI solution (End User, Approver and so
// on). The name and meaning of a type are defined once here. Each solution chooses the types that
// apply to it and sets its own levels and journey outline for them.
import type { Id, LevelId, Solution, UserType } from './model.ts';
import { STARTER_USER_TYPES } from './rules/architecture.ts';

export const USER_TYPES_ID = 'user-types';
export interface StandardUserType { id: Id; name: string; description: string; defaults: Record<Id, LevelId | 'excluded'>; milestones: string[] }
export interface UserTypesRecord { id: typeof USER_TYPES_ID; name: string; types: StandardUserType[]; changedAt?: string }

const norm = (s: string) => s.trim().toLowerCase();
// Earlier names of the starting types, so a solution saved with one is still recognised.
const EARLIER = new Map(STARTER_USER_TYPES.map(u => [norm(u.was), u.id]));

export const startingUserTypes = (): UserTypesRecord => ({ id: USER_TYPES_ID, name: 'User types', types: STARTER_USER_TYPES.map(({ was: _was, ...u }) => structuredClone(u)) });

// The standard type a solution's type stands for: by its link, or by name for one made before the list was shared.
export function standardOf(u: Pick<UserType, 'name' | 'standardId'>, list: StandardUserType[]): StandardUserType | undefined {
  return list.find(s => s.id === u.standardId) ?? list.find(s => norm(s.name) === norm(u.name)) ?? list.find(s => s.id === EARLIER.get(norm(u.name)));
}

// A standard type as a solution starts with it: same meaning, the ministry's starting levels.
export const fromStandard = (s: StandardUserType, id: Id): UserType => ({ id, standardId: s.id, name: s.name, description: s.description, defaults: { ...s.defaults }, milestones: [...s.milestones] });

// The solution with each of its types carrying the current standard name and meaning. A type made
// before the list was shared is recognised by its name in the list as it was (`before`), so a
// rename reaches it too. Returns null when nothing differs.
export function alignSolution(sol: Solution, list: StandardUserType[], before: StandardUserType[] = list): Solution | null {
  let changed = false;
  const userTypes = (sol.userTypes ?? []).map(u => {
    const was = standardOf(u, before);
    const s = was ? list.find(x => x.id === was.id) : standardOf(u, list);
    if (!s || (u.standardId === s.id && u.name === s.name && u.description === s.description)) return u;
    changed = true;
    return { ...u, standardId: s.id, name: s.name, description: s.description };
  });
  return changed ? { ...sol, userTypes } : null;
}

export const solutionsUsing = (typeId: Id, list: StandardUserType[], solutions: Solution[]) =>
  solutions.filter(sol => (sol.userTypes ?? []).some(u => standardOf(u, list)?.id === typeId));

export function userTypesProblem(data: unknown): string | null {
  const types = (data as UserTypesRecord | null)?.types;
  if (!Array.isArray(types)) return 'The list of user types is missing.';
  if (types.length > 30) return 'At most 30 user types can be kept.';
  const names = new Set<string>(), ids = new Set<string>();
  for (const t of types) {
    if (!t || typeof t.id !== 'string' || !t.id || typeof t.name !== 'string' || typeof t.description !== 'string') return 'A user type is not in the expected form.';
    if (!t.name.trim()) return 'Every user type needs a name.';
    if (t.name.length > 80 || t.description.length > 600) return 'A user type name or description is too long.';
    if (names.has(norm(t.name))) return `Two user types are called “${t.name.trim()}”.`;
    if (ids.has(t.id)) return 'Two user types share an id.';
    names.add(norm(t.name)); ids.add(t.id);
    if (!t.defaults || typeof t.defaults !== 'object' || Array.isArray(t.defaults)) return 'A user type is not in the expected form.';
    if (!Array.isArray(t.milestones) || t.milestones.length > 12 || t.milestones.some(m => typeof m !== 'string' || m.length > 200)) return 'A journey outline is not in the expected form.';
  }
  return null;
}
