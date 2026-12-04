import { lint } from './core.js';
const cfg = { mcpServers: {
  github: { command: 'npx', args: ['@modelcontextprotocol/server-github'], env: { GITHUB_TOKEN: 'ghp_' + 'a'.repeat(36) } },
  Github: { command: 'node', args: ['x.js'], env: { API_KEY: '<your-api-key>' }, autoApprove: ['*'] },
  both: { command: 'x', url: 'https://u:p@example.com/mcp' },
  none: {}, remote: { url: 'http://example.com/mcp', headers: { Authorization: 'Bearer abcdefghijklmnop' } },
  fine: { command: 'npx', args: ['-y', 'pkg'], env: { TOKEN: '${TOKEN}' } } } };
const r = lint(JSON.stringify(cfg));
for (const i of r.issues) console.log(i.level.padEnd(5), String(i.server).padEnd(7), i.msg);
console.log(r.servers, 'servers;', lint('{bad').issues[0].msg.slice(0,40), '|', lint('{}').issues[0].msg);
console.log('clean:', JSON.stringify(lint(JSON.stringify({mcpServers:{a:{command:'npx',args:['-y','p'],env:{K:'${K}'}}}}))));
if (JSON.stringify(r).includes('a'.repeat(36))) { console.log('LEAK'); process.exit(1) }
