#!/usr/bin/env node
// One MCP server (stdio, zero dependencies) exposing every live tool in tools.json.
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
const root = dirname(fileURLToPath(import.meta.url));
const reg = JSON.parse(readFileSync(join(root, 'tools.json'), 'utf8'));
const live = [];
for (const t of reg.tools.filter(t => t.status === 'live' && t.agent)) {
  const mod = await import(pathToFileURL(join(root, t.agent.handler)).href);
  live.push({ name: t.agent.mcp_tool, description: t.agent.description, inputSchema: mod.inputSchema, run: mod.run });
}
const send = o => process.stdout.write(JSON.stringify(o) + '\n');
createInterface({ input: process.stdin }).on('line', async line => {
  let m; try { m = JSON.parse(line); } catch { return; }
  const ok = r => send({ jsonrpc: '2.0', id: m.id, result: r });
  if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'kumar-tools', version: '0.1.0' } });
  if (m.method === 'tools/list') return ok({ tools: live.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
  if (m.method === 'tools/call') {
    const t = live.find(x => x.name === m.params?.name);
    if (!t) return send({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'unknown tool' } });
    try { return ok({ content: [{ type: 'text', text: JSON.stringify(await t.run(m.params.arguments), null, 1) }] }); }
    catch (e) { return ok({ isError: true, content: [{ type: 'text', text: String(e.message) }] }); }
  }
  if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'unsupported' } });
});
