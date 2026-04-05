import "dotenv/config";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import express from "express";
import cors from "cors";
class OpenRouterLLM {
    client;
    openRouterUrl = "https://openrouter.ai/api/v1/chat/completions";
    modelName = process.env.MODEL_NAME || "openai/gpt-4o-mini";
    apiKey = process.env.OPENROUTER_API_KEY || "";
    messages = [];
    constructor(client) {
        this.client = client;
        if (!this.apiKey || this.apiKey === "your_openrouter_api_key_here") {
            console.warn("⚠️ WARNING: OPENROUTER_API_KEY is missing or invalid in .env");
        }
    }
    async processHostInput(userInput) {
        console.log(`\n[LLM] User input: "${userInput}"`);
        this.messages.push({ role: "user", content: userInput });
        try {
            const tools = await this.getMCPToolsAsOpenAIFormat();
            let responseMessage = await this.callOpenRouter(this.messages, tools);
            this.messages.push(responseMessage);
            if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
                for (const toolCall of responseMessage.tool_calls) {
                    const toolName = toolCall.function.name;
                    const toolArgs = JSON.parse(toolCall.function.arguments || "{}"); // OpenAI format stringifies args
                    console.log(`[LLM] Decided to call tool "${toolName}" with args:`, toolArgs);
                    let toolResultContent;
                    try {
                        const mcpResult = await this.client.callTool({
                            name: toolName,
                            arguments: toolArgs
                        });
                        toolResultContent = mcpResult.content[0].text || JSON.stringify(mcpResult.content);
                        console.log(`[LLM] Result received from tool:\n`, toolResultContent.substring(0, 500) + '...');
                    }
                    catch (e) {
                        console.error(`[LLM] Tool execution failed: ${e.message}`);
                        toolResultContent = `Error: ${e.message}`;
                    }
                    this.messages.push({
                        role: "tool",
                        content: toolResultContent,
                        tool_call_id: toolCall.id,
                        name: toolName
                    });
                }
                console.log(`[LLM] Synthesizing final answer from tool results...`);
                responseMessage = await this.callOpenRouter(this.messages, tools);
                this.messages.push(responseMessage);
            }
            console.log(`\n[LLM] Final Answer: ${responseMessage.content}`);
            return responseMessage.content || "";
        }
        catch (e) {
            console.error("\n[Error communicating with OpenRouter]:", e.message);
            // Remove the last user message if there was an error so they can retry
            this.messages.pop();
            throw e;
        }
    }
    async callOpenRouter(messages, tools) {
        if (!this.apiKey) {
            throw new Error("Missing OPENROUTER_API_KEY in .env");
        }
        const body = {
            model: this.modelName,
            messages: messages,
            tools: tools.length > 0 ? tools : undefined,
            stream: false
        };
        const res = await fetch(this.openRouterUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${this.apiKey}`,
                "HTTP-Referer": "http://localhost:3001", // Required by OpenRouter rank
                "X-Title": "MCP Learning Project" // Required by OpenRouter rank
            },
            body: JSON.stringify(body)
        });
        if (!res.ok) {
            throw new Error(`OpenRouter HTTP error ${res.status}: ${await res.text()}`);
        }
        const data = await res.json();
        if (!data.choices || data.choices.length === 0) {
            throw new Error(`Unexpected OpenRouter response format: ${JSON.stringify(data)}`);
        }
        return data.choices[0].message;
    }
    async getMCPToolsAsOpenAIFormat() {
        const mcpTools = await this.client.listTools();
        const openAiTools = mcpTools.tools.map(tool => ({
            type: "function",
            function: {
                name: tool.name,
                description: tool.description || "",
                parameters: tool.inputSchema
            }
        }));
        return openAiTools;
    }
}
async function main() {
    console.log("Starting MCP Host as API Server...");
    const serverPath = new URL("../../mcp-server/dist/index.js", import.meta.url).pathname;
    const transport = new StdioClientTransport({
        command: "node",
        args: [serverPath],
    });
    const client = new Client({
        name: "mcp-learning-host",
        version: "1.0.0",
    }, {
        capabilities: {},
    });
    await client.connect(transport);
    console.log("Host connected to MCP Server.");
    const llm = new OpenRouterLLM(client);
    const app = express();
    app.use(cors());
    app.use(express.json());
    app.post("/api/chat", async (req, res) => {
        try {
            const { prompt } = req.body;
            if (!prompt) {
                return res.status(400).json({ error: "Prompt is required" });
            }
            const reply = await llm.processHostInput(prompt);
            res.json({ reply });
        }
        catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    const PORT = 3001;
    app.listen(PORT, () => {
        console.log(`\n🚀 MCP Host API Server running on http://localhost:${PORT}`);
        console.log(`   It expects POST requests at http://localhost:${PORT}/api/chat`);
    });
}
main().catch((error) => {
    console.error("Host error:", error);
    process.exit(1);
});
