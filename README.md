# kumar-miskin/tools

Small free tools for people and AI agents. No signup. Built with an AI coding agent.

- Site: https://kumar-miskin.github.io/tools/
- Registry: `tools.json`. Run `node build.mjs` to regenerate `index.html`, `llms.txt` and `.well-known/tools.json`.
- MCP: `node mcp.mjs` (stdio, zero dependencies) exposes every live tool in the registry.
- A tool is listed as `live` only after people actually use it. New tools start as `lab`.
- Not hosted: there is no remote MCP endpoint yet, because GitHub Pages is static.

Note: `tools/pkgcheck/core.js` is a copy of the core from https://github.com/kumar-miskin/pkgcheck. Keep them in sync.

## Lab tools
`status: "lab"` tools are reachable by URL but not on the grid, in llms.txt, or in the MCP server. Promote by setting `"status": "live"` and running `node build.mjs`.
- mcp-lint: /tools/mcp-lint/
