# MCP Server

This package implements an MCP Server using the `@modelcontextprotocol/sdk`.

It exposes two dummy tools (`get_weather` and `calculate`) and one resource (`file:///config.json`).
It connects to a host via `StdioServerTransport`, which means it listens for JSON-RPC messages on `stdin` and writes them to `stdout`.

## How to build
```bash
npm run build
```
