import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
async function main() {
    console.log("Starting MCP Client...");
    // Create transport. Note: in a real client talking to a local server, 
    // you'd spawn the process. This client expects the server script path as an argument,
    // or we'll hardcode the path for learning.
    // Since we run in monorepo, the server is at ../../mcp-server/dist/index.js relative to our execution
    const serverPath = new URL("../../mcp-server/dist/index.js", import.meta.url).pathname;
    const transport = new StdioClientTransport({
        command: "node",
        args: [serverPath],
    });
    const client = new Client({
        name: "mcp-learning-client",
        version: "1.0.0",
    }, {
        capabilities: {},
    });
    await client.connect(transport);
    console.log("Connected to MCP Server!");
    console.log("\n--- Listing Resources ---");
    const resources = await client.listResources();
    console.log(JSON.stringify(resources, null, 2));
    console.log("\n--- Reading Resource ---");
    if (resources.resources.length > 0) {
        const resourceContent = await client.readResource({ uri: resources.resources[0].uri });
        console.log(JSON.stringify(resourceContent, null, 2));
    }
    console.log("\n--- Listing Tools ---");
    const tools = await client.listTools();
    console.log(JSON.stringify(tools, null, 2));
    console.log("\n--- Calling Tool: get_weather ---");
    const weatherResult = await client.callTool({
        name: "get_weather",
        arguments: {
            location: "Seattle, WA"
        }
    });
    console.log(JSON.stringify(weatherResult, null, 2));
    console.log("\n--- Calling Tool: calculate ---");
    const calcResult = await client.callTool({
        name: "calculate",
        arguments: {
            operation: "multiply",
            a: 12,
            b: 4
        }
    });
    console.log(JSON.stringify(calcResult, null, 2));
    // Allow close if necessary.
    process.exit(0);
}
main().catch((error) => {
    console.error("Client error:", error);
    process.exit(1);
});
