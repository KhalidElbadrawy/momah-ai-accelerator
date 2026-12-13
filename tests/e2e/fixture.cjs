// The unfinished two-role design the browser run works on. It is built from the unit-test fixture
// (tests/fixtures/twoRoleDesign.ts) each time the run starts, so the two never drift apart, and is
// saved under its own ids so it sits beside the shipped demonstration without being part of it:
// it carries no Demo tag, so "Hide demo" and "Reset demo data" leave it alone.
// It stays on framework version 1 (five domains), the version the fixture was written against.
const path = require('path');

const SOLUTION_ID = 'e2e-sol';
const INITIATIVE_ID = 'e2e-two-role';
const SOLUTION_NAME = 'Two-Role Permit Agent';
const INITIATIVE_NAME = 'Two-Role Permit Agent: capability and adoption design';

// Bundles a TypeScript module of the project and returns what it exports.
function load(file) {
  const built = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, file)], bundle: true, format: 'cjs', write: false, platform: 'node' });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}

function twoRoleFixture() {
  const { TWO_ROLE_SOLUTION, twoRoleDesign } = load('../fixtures/twoRoleDesign.ts');
  const solution = { ...structuredClone(TWO_ROLE_SOLUTION), id: SOLUTION_ID, name: SOLUTION_NAME };
  const initiative = { ...twoRoleDesign(), id: INITIATIVE_ID, name: INITIATIVE_NAME, solutionId: SOLUTION_ID };
  delete solution.demo; delete initiative.demo;
  return { solution, initiative };
}

module.exports = { load, twoRoleFixture, SOLUTION_ID, INITIATIVE_ID, SOLUTION_NAME, INITIATIVE_NAME };
