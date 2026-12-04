import { lint } from './core.js';
export const inputSchema = { type: 'object', properties: { config: { type: 'string', description: 'The MCP client config as a JSON string (mcpServers, servers or context_servers). Secrets are never echoed back in full.' } }, required: ['config'] };
export async function run(args) { return lint(String(args?.config ?? '')); }
