// node build.mjs  -> writes index.html, llms.txt, .well-known/tools.json from tools.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const reg = JSON.parse(readFileSync('tools.json', 'utf8'));
const live = reg.tools.filter(t => t.status === 'live');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const css = readFileSync('theme.css', 'utf8');
const cards = live.map(t => `<a class="tool" href="${esc(t.human_url)}" data-q="${esc((t.name + ' ' + t.summary + ' ' + t.tags.join(' ')).toLowerCase())}">
  <div class="tool-top"><span class="tool-name">${esc(t.name)}</span>${t.agent ? '<span class="chip live">agent tool</span>' : ''}</div>
  <p>${esc(t.summary)}</p>
  <div class="tags">${t.tags.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>
</a>`).join('\n');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(reg.name)}: free tools for people and AI agents</title>
<meta name="description" content="${esc(reg.tagline)}">
<link rel="alternate" type="text/plain" href="llms.txt"><link rel="alternate" type="application/json" href=".well-known/tools.json">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%235a4bdb'/%3E%3Cpath d='M9 17l5 5 9-12' stroke='white' stroke-width='3' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
<style>${css}</style></head><body>
<nav><div class="wrap"><a class="logo" href="https://kumar-miskin.github.io/" title="Kumar Miskin">KM</a><a class="brand" href="./">tools</a><span class="spacer"></span>
<a class="pill hide" href="#agents">For agents</a><a class="pill accent" href="https://github.com/kumar-miskin/tools">GitHub</a><button class="pill icon" id="theme" aria-label="Toggle theme">&#9680;</button></div></nav>
<main class="wrap">
<header class="hero"><div class="eyebrow">Free &middot; No signup &middot; Built for people and agents</div>
<h1>Small tools that <em>just work.</em></h1>
<p class="sub">${esc(reg.tagline)}</p>
<div class="search"><input id="q" type="search" placeholder="Search tools" aria-label="Search tools" autocomplete="off"><span class="hint"><span id="count">${live.length}</span> tool${live.length === 1 ? '' : 's'}</span></div></header>
<div class="grid" id="grid">
${cards}
</div>
<p class="hint" id="none" hidden>No tool matches that. New tools are added only after people actually use them.</p>
<section id="agents"><div class="eyebrow">For agents</div><h2>One server, every tool</h2>
<p class="sub" style="font-size:16px">One MCP server exposes every live tool. Discovery files are generated from the same registry as this page, so they never drift.</p>
<pre>git clone https://github.com/kumar-miskin/tools
# MCP client config
{ "mcpServers": { "kumar-tools": { "command": "node", "args": ["/path/to/tools/mcp.mjs"] } } }</pre>
<ul class="links"><li><a href="llms.txt">llms.txt</a>, plain-text index</li><li><a href=".well-known/tools.json">/.well-known/tools.json</a>, machine-readable registry (ids, URLs, MCP tool names, status)</li></ul>
<p class="hint">Tools listed here: ${live.map(t => t.agent ? `<code>${esc(t.agent.mcp_tool)}</code>` : '').filter(Boolean).join(', ')}. A hosted endpoint is not available yet, so the server runs from a clone.</p></section>
</main>
<footer><div class="wrap"><span>By <a href="https://kumar-miskin.github.io/">Kumar Miskin</a>, built with an AI coding agent. MIT licensed.</span><span>Privacy-friendly page view counter (GoatCounter), no cookies. Tools run in your browser.</span></div></footer>
<script>
const $=id=>document.getElementById(id);
$('q').addEventListener('input',e=>{const v=e.target.value.toLowerCase().trim();let n=0;document.querySelectorAll('.tool').forEach(a=>{const m=!v||a.dataset.q.includes(v);a.hidden=!m;if(m)n++});$('count').textContent=n;$('none').hidden=n>0});
$('theme').onclick=()=>{const c=document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');document.documentElement.dataset.theme=c==='dark'?'light':'dark'};
</script>
<script data-goatcounter="https://miskinkp.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>`;
writeFileSync('index.html', html);
const base = reg.site;
writeFileSync('llms.txt', `# ${reg.name}\n> ${reg.tagline}\n\nBy ${reg.author}. Registry: ${base}.well-known/tools.json\nMCP: run mcp.mjs from https://github.com/kumar-miskin/tools (stdio, no dependencies).\n\n## Tools\n` +
  live.map(t => `- [${t.name}](${t.human_url}): ${t.summary}${t.agent ? ` MCP tool: ${t.agent.mcp_tool}.` : ''} Source: ${t.source}`).join('\n') + '\n');
mkdirSync('.well-known', { recursive: true });
writeFileSync('.well-known/tools.json', JSON.stringify({ site: reg.site, name: reg.name, updated: new Date().toISOString().slice(0, 10),
  tools: live.map(({ id, name, summary, tags, human_url, source, agent }) => ({ id, name, summary, tags, human_url, source, mcp_tool: agent?.mcp_tool || null })) }, null, 1) + '\n');
console.log('built', live.length, 'live tool(s)');
