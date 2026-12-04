import { checkAll } from './core.js';
export const inputSchema = { type: 'object', properties: { packages: { type: 'array', items: { type: 'object', properties: {
  ecosystem: { type: 'string', enum: ['npm', 'pypi'] }, name: { type: 'string' },
  version: { type: 'string', description: 'optional version or spec, e.g. 1.2.3 or ^1.2' } }, required: ['ecosystem', 'name'] } } }, required: ['packages'] };
export async function run(args) {
  const deps = (args?.packages || []).slice(0, 50).map(p => ({ eco: p.ecosystem, name: p.name, spec: p.version || '' }));
  const res = await checkAll(deps);
  return res.map(({ eco, name, current, latest, majorsBehind, flags, error }) => ({ ecosystem: eco, name, current, latest, majorsBehind, flags, error }));
}
