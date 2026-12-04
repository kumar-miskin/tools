// pkgcheck core: runs in browser and node 18+. No server, no upload.
const semverParts = v => (String(v).match(/\d+/g) || []).slice(0, 3).map(Number);
export function majorsBehind(cur, latest) {
  const a = semverParts(cur), b = semverParts(latest);
  if (!a.length || !b.length) return null;
  return b[0] - a[0];
}
export function parseManifest(text) {
  const out = [];
  const t = text.trim();
  if (t.startsWith('{')) {
    const j = JSON.parse(t);
    for (const k of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'])
      for (const [name, spec] of Object.entries(j[k] || {})) out.push({ eco: 'npm', name, spec });
    return out;
  }
  for (let line of t.split(/\r?\n/)) {
    line = line.split('#')[0].trim();
    if (!line || line.startsWith('-')) continue;
    const m = line.match(/^([A-Za-z0-9_.\-]+)(\[[^\]]*\])?\s*(.*)$/);
    if (m) out.push({ eco: 'pypi', name: m[1], spec: m[3].split(';')[0].trim() });
  }
  return out;
}
function pinned(spec) {
  // Only real pins/caps count. Open ranges (>=, >, <) accept newer versions, so "behind" is meaningless.
  if (/^\s*[<>]/.test(spec) || /,/.test(spec) || /\*|\bx\b|\|\|/.test(spec)) return null;
  const m = String(spec).match(/^\s*(?:===?|=|\^|~=|~)?\s*v?(\d+(?:\.\d+){0,2}[^\s,]*)\s*$/);
  return m ? m[1] : null;
}
async function getJson(url, f) {
  const r = await f(url);
  if (r.status === 404) return { notFound: true };
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  return r.json();
}
export async function checkOne(dep, f = fetch) {
  const res = { ...dep, flags: [] };
  const ver = pinned(dep.spec);
  res.current = ver;
  try {
    if (dep.eco === 'npm') {
      const enc = dep.name.replace('/', '%2f');
      const latest = await getJson(`https://registry.npmjs.org/${enc}/latest`, f);
      if (latest.notFound) { res.flags.push('NOT FOUND on npm (typo or slopsquatting risk)'); return res; }
      res.latest = latest.version;
      if (latest.deprecated) res.flags.push('LATEST IS DEPRECATED: ' + latest.deprecated);
      if (ver && /^\d+\.\d+\.\d+$/.test(ver)) {
        const cur = await getJson(`https://registry.npmjs.org/${enc}/${ver}`, f);
        if (!cur.notFound && cur.deprecated) res.flags.push('your version is deprecated: ' + cur.deprecated);
      }
    } else {
      const j = await getJson(`https://pypi.org/pypi/${dep.name}/json`, f);
      if (j.notFound) { res.flags.push('NOT FOUND on PyPI (typo or slopsquatting risk)'); return res; }
      res.latest = j.info.version;
      if ((j.info.classifiers || []).some(c => c.includes('7 - Inactive'))) res.flags.push('marked Inactive');
      if (j.info.yanked) res.flags.push('latest yanked: ' + (j.info.yanked_reason || ''));
      if (ver && j.releases && j.releases[ver] && j.releases[ver].some(x => x.yanked)) res.flags.push('your version is yanked');
    }
    const mb = ver ? majorsBehind(ver, res.latest) : null;
    res.majorsBehind = mb;
    if (mb > 0) res.flags.push(`${mb} major version${mb > 1 ? 's' : ''} behind (APIs your AI learned may be renamed or removed)`);
  } catch (e) { res.error = String(e.message || e); }
  return res;
}
export async function checkAll(deps, f = fetch, conc = 8) {
  const out = new Array(deps.length); let i = 0;
  await Promise.all(Array.from({ length: conc }, async () => {
    while (i < deps.length) { const k = i++; out[k] = await checkOne(deps[k], f); }
  }));
  return out;
}
