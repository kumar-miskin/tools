// mcp-lint core: runs in browser and node 18+. No network, no upload.
const SECRET_PATTERNS = [
  [/sk-ant-[A-Za-z0-9_-]{16,}/, 'Anthropic key'], [/sk-(proj-)?[A-Za-z0-9_-]{24,}/, 'OpenAI-style key'],
  [/AKIA[0-9A-Z]{16}/, 'AWS access key id'], [/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/, 'GitHub token'],
  [/xox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack token'], [/AIza[0-9A-Za-z_-]{30,}/, 'Google API key'],
  [/hf_[A-Za-z0-9]{30,}/, 'Hugging Face token'], [/(sk|rk)_live_[A-Za-z0-9]{16,}/, 'Stripe live key'],
];
const PLACEHOLDER = /^(<[^>]+>|your[-_ ].*|.*(replace|changeme|change-me|todo|xxxx+|insert).*|\.\.\.)$/i;
const SECRETISH_KEY = /(key|token|secret|password|passwd|pat|authorization)$/i;
const KNOWN = new Set(['command', 'args', 'env', 'url', 'serverUrl', 'httpUrl', 'type', 'transport', 'headers', 'disabled', 'autoApprove', 'alwaysAllow', 'timeout', 'cwd', 'description', 'envFile', 'trust', 'includeTools', 'excludeTools', 'oauth', 'disabledTools', 'enabled', 'source']);
const isRef = v => /^\$\{.+\}$|^\$[A-Z_]+$|^\$\{input:.+\}$/.test(v);
const mask = v => v.length <= 8 ? '****' : v.slice(0, 4) + '...' + v.slice(-2);

export function lint(text) {
  const issues = []; // {level, server, msg}
  const add = (level, server, msg) => issues.push({ level, server, msg });
  let j;
  try { j = JSON.parse(text); } catch (e) { return { servers: 0, issues: [{ level: 'error', server: null, msg: 'Not valid JSON: ' + e.message + '. Comments and trailing commas are not allowed in most clients.' }] }; }
  const key = ['mcpServers', 'context_servers', 'servers'].find(k => j && typeof j[k] === 'object' && j[k]);
  if (!key) return { servers: 0, issues: [{ level: 'error', server: null, msg: 'No "mcpServers", "servers" or "context_servers" object found.' }] };
  const entries = Object.entries(j[key]);
  const seen = new Map();
  for (const [name, s] of entries) {
    const low = name.toLowerCase();
    if (seen.has(low)) add('warn', name, `Name matches "${seen.get(low)}" ignoring case. Some clients treat them as one server.`);
    else seen.set(low, name);
    if (!s || typeof s !== 'object' || Array.isArray(s)) { add('error', name, 'Entry must be an object.'); continue; }
    const url = s.url || s.serverUrl || s.httpUrl;
    if (!s.command && !url) add('error', name, 'Needs "command" (local server) or "url" (remote server). Neither is set.');
    if (s.command && url) add('error', name, 'Both "command" and a url are set. Pick one transport.');
    if (s.command && typeof s.command !== 'string') add('error', name, '"command" must be a string.');
    if (s.args !== undefined && (!Array.isArray(s.args) || s.args.some(a => typeof a !== 'string'))) add('error', name, '"args" must be an array of strings (numbers and booleans need quotes).');
    if (s.env !== undefined && (typeof s.env !== 'object' || Array.isArray(s.env) || Object.values(s.env).some(v => typeof v !== 'string'))) add('error', name, '"env" must be an object with string values.');
    if (s.command === 'npx' && Array.isArray(s.args) && !s.args.some(a => a === '-y' || a === '--yes')) add('warn', name, 'npx without -y can stop at an install prompt, and the client then shows the server as failed to start.');
    // secrets and placeholders in env, args, headers
    const vals = [];
    for (const [k, v] of Object.entries(s.env || {})) if (typeof v === 'string') vals.push(['env ' + k, k, v]);
    for (const [k, v] of Object.entries(s.headers || {})) if (typeof v === 'string') vals.push(['header ' + k, k, v]);
    (Array.isArray(s.args) ? s.args : []).forEach((a, i) => { if (typeof a === 'string') vals.push([`args[${i}]`, '', a]); });
    for (const [where, k, v] of vals) {
      if (isRef(v)) continue;
      const hit = SECRET_PATTERNS.find(([re]) => re.test(v));
      if (hit) { add('error', name, `${where} holds what looks like a ${hit[1]} (${mask(v)}). Use an environment reference or a secret manager, and rotate it if this file was ever shared or committed.`); continue; }
      if (PLACEHOLDER.test(v.trim())) { add('warn', name, `${where} still has a placeholder value.`); continue; }
      if (k && SECRETISH_KEY.test(k) && v.length >= 12 && !/^(true|false)$/i.test(v)) add('warn', name, `${where} looks like a secret written into the file (${mask(v)}).`);
    }
    if (url) {
      try {
        const u = new URL(url);
        if (u.username || u.password) add('error', name, 'URL contains a username or password.');
        if (u.protocol === 'http:' && !/^(localhost|127\.|\[::1\])/.test(u.hostname) && Object.keys(s.headers || {}).some(h => /authorization|api-key|token/i.test(h))) add('error', name, 'Auth header sent over plain http. Use https.');
        if (u.protocol === 'http:' && !/^(localhost|127\.|\[::1\])/.test(u.hostname)) add('warn', name, 'Remote server over plain http.');
      } catch { add('error', name, 'url is not a valid URL.'); }
    }
    for (const f of ['autoApprove', 'alwaysAllow']) if (Array.isArray(s[f]) && s[f].some(x => x === '*')) add('warn', name, `${f}: ["*"] approves every tool call without asking, including future tools.`);
    const odd = Object.keys(s).filter(k => !KNOWN.has(k));
    if (odd.length) add('info', name, 'Unusual field' + (odd.length > 1 ? 's' : '') + ': ' + odd.join(', ') + '. Some clients ignore unknown fields.');
  }
  return { servers: entries.length, issues };
}
