# MCP Learning Project

This repository demonstrates the Model Context Protocol (MCP) using a monorepo setup. It contains three packages representing the distinct architectural layers of an MCP ecosystem:
- **Server**: Exposes tools and resources (`packages/mcp-server`).
- **Client**: Connects to the server to list and execute capabilities (`packages/mcp-client`).
- **Host**: Simulates an LLM router orchestration loop that manages user requests, dynamically deciding which client capabilities to call (`packages/mcp-host`).

## How to Run

1. **Install Dependencies** (from the root directory):
```bash
npm install
```

2. **Build All Packages**:
```bash
npm run build --workspaces
```

3. **Run the Client** (connects to the server, tests tools/resources, and exits):
```bash
npm start --workspace=mcp-client
```

4. **Run the Host** (interactive terminal replicating an LLM loop):
```bash
npm start --workspace=mcp-host
```
