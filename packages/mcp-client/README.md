# MCP Client

This package implements an MCP Client using the `@modelcontextprotocol/sdk`.

It spawns the MCP Server as a subprocess and connects via `StdioClientTransport`.
It lists the available tools and resources from the server, reads a resource, and executes the tools.

## How to build and run
Make sure the server is built first.
```bash
npm run build
npm start
```
