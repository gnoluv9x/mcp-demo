# MCP Host

This package implements a simulated LLM Host using the `@modelcontextprotocol/sdk`.

In the MCP architecture, the Host is the AI application that interacts with the user and the LLM, maintaining the execution loop. It dynamically determines which tool to call based on user input. Here, it spins up the MCP Server as a subprocess through the client, takes terminal inputs, and uses a mock language model (simple keyword matching) to execute the MCP client methods.

## How to build and run
Make sure the server is built first.
```bash
npm run build
npm start
```
