import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListResourcesRequestSchema, ListToolsRequestSchema, ReadResourceRequestSchema } from "@modelcontextprotocol/sdk/types.js";
const server = new Server({
    name: "mcp-learning-server",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
        resources: {},
    },
});
// Tools implementation
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "get_weather",
                description: "Get the current weather in a given location",
                inputSchema: {
                    type: "object",
                    properties: {
                        location: {
                            type: "string",
                            description: "The city and state, e.g. San Francisco, CA",
                        },
                    },
                    required: ["location"],
                },
            },
            {
                name: "calculate",
                description: "evaluate a math expression",
                inputSchema: {
                    type: "object",
                    properties: {
                        operation: {
                            type: "string",
                            enum: ["add", "subtract", "multiply", "divide"],
                            description: "The operation to perform",
                        },
                        a: { type: "number" },
                        b: { type: "number" },
                    },
                    required: ["operation", "a", "b"],
                },
            },
            {
                name: "get_figma_components",
                description: "Fetch all components (and optionally their detailed properties) from a Figma URL using the Figma REST API.",
                inputSchema: {
                    type: "object",
                    properties: {
                        url: { type: "string", description: "The Figma file or page URL" },
                        access_token: { type: "string", description: "Figma Personal Access Token" },
                        include_properties: {
                            type: "boolean",
                            description: "When true, returns detailed properties for each component: dimensions, variant properties, component property definitions, fills, strokes, effects, font styles for text nodes, and interactions. Defaults to false for a lightweight list."
                        },
                        types: {
                            type: "array",
                            items: { type: "string", enum: ["COMPONENT", "COMPONENT_SET", "INSTANCE", "FRAME", "GROUP", "TEXT"] },
                            description: "Filter node types to return. Defaults to [\"COMPONENT\", \"COMPONENT_SET\", \"INSTANCE\"]"
                        }
                    },
                    required: ["url", "access_token"],
                },
            },
            {
                name: "get_figma_root_component_set_id",
                description: "Given a Figma instance URL, find the ID of the Component Set (the variant group) it belongs to.",
                inputSchema: {
                    type: "object",
                    properties: {
                        url: { type: "string", description: "The Figma instance URL" },
                        access_token: { type: "string", description: "Figma Personal Access Token" },
                    },
                    required: ["url", "access_token"],
                },
            },
        ],
    };
});
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "get_weather") {
        const location = request.params.arguments?.location;
        // Dummy implementation
        return {
            content: [
                {
                    type: "text",
                    text: `The weather in ${location} is 72 degrees and sunny.`,
                },
            ],
        };
    }
    if (request.params.name === "calculate") {
        const { operation, a, b } = request.params.arguments;
        let result = 0;
        switch (operation) {
            case "add":
                result = a + b;
                break;
            case "subtract":
                result = a - b;
                break;
            case "multiply":
                result = a * b;
                break;
            case "divide":
                result = a / b;
                break;
            default:
                throw new Error("Unknown operation");
        }
        return {
            content: [
                {
                    type: "text",
                    text: `The result of ${a} ${operation} ${b} is ${result}`,
                },
            ],
        };
    }
    if (request.params.name === "get_figma_components") {
        const args = request.params.arguments;
        const { url, access_token } = args;
        const includeProperties = args.include_properties ?? false;
        const targetTypes = args.types ?? ["COMPONENT", "COMPONENT_SET", "INSTANCE"];
        // Parse the URL
        const match = url.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
        if (!match) {
            throw new Error("Invalid Figma URL. Could not extract file key.");
        }
        const key = match[1];
        // Attempt to parse node-id if present
        let nodeId = null;
        try {
            const urlObj = new URL(url);
            nodeId = urlObj.searchParams.get("node-id");
        }
        catch (e) {
            // ignore
        }
        const endpoint = nodeId
            ? `https://api.figma.com/v1/files/${key}/nodes?ids=${nodeId}`
            : `https://api.figma.com/v1/files/${key}`;
        try {
            const res = await fetch(endpoint, {
                headers: { "X-Figma-Token": access_token }
            });
            if (!res.ok) {
                throw new Error(`Figma API returned ${res.status}: ${res.statusText}`);
            }
            const json = await res.json();
            const components = [];
            const extractProperties = (node) => {
                const props = {
                    id: node.id,
                    name: node.name,
                    type: node.type,
                };
                if (!includeProperties)
                    return props;
                // --- Description ---
                if (node.description)
                    props.description = node.description;
                // --- Dimensions & Position ---
                if (node.absoluteBoundingBox) {
                    props.dimensions = {
                        x: node.absoluteBoundingBox.x,
                        y: node.absoluteBoundingBox.y,
                        width: node.absoluteBoundingBox.width,
                        height: node.absoluteBoundingBox.height,
                    };
                }
                // --- Component Property Definitions (only on COMPONENT / COMPONENT_SET) ---
                // e.g. Boolean toggles, Text overrides, Instance Swap slots
                if (node.componentPropertyDefinitions) {
                    props.componentPropertyDefinitions = Object.entries(node.componentPropertyDefinitions)
                        .map(([propName, def]) => ({
                        name: propName,
                        type: def.type, // BOOLEAN | TEXT | INSTANCE_SWAP | VARIANT
                        defaultValue: def.defaultValue,
                        variantOptions: def.variantOptions, // for VARIANT type
                    }));
                }
                // --- Variant Properties (only on INSTANCE of a variant component) ---
                if (node.componentProperties) {
                    props.componentProperties = Object.entries(node.componentProperties)
                        .map(([propName, val]) => ({
                        name: propName,
                        type: val.type,
                        value: val.value,
                    }));
                }
                // --- Variant name breakdown (COMPONENT inside a COMPONENT_SET) ---
                if (node.variantProperties) {
                    props.variantProperties = node.variantProperties;
                }
                // --- Visual Styles ---
                if (node.fills?.length)
                    props.fills = node.fills;
                if (node.strokes?.length)
                    props.strokes = node.strokes;
                if (node.strokeWeight)
                    props.strokeWeight = node.strokeWeight;
                if (node.cornerRadius)
                    props.cornerRadius = node.cornerRadius;
                if (node.effects?.length)
                    props.effects = node.effects;
                if (node.opacity !== undefined && node.opacity !== 1)
                    props.opacity = node.opacity;
                if (node.blendMode && node.blendMode !== "NORMAL")
                    props.blendMode = node.blendMode;
                // --- Constraints & Layout ---
                if (node.constraints)
                    props.constraints = node.constraints;
                if (node.layoutMode)
                    props.layoutMode = node.layoutMode; // HORIZONTAL | VERTICAL
                if (node.primaryAxisAlignItems)
                    props.primaryAxisAlignItems = node.primaryAxisAlignItems;
                if (node.counterAxisAlignItems)
                    props.counterAxisAlignItems = node.counterAxisAlignItems;
                if (node.itemSpacing)
                    props.itemSpacing = node.itemSpacing;
                if (node.paddingTop !== undefined)
                    props.padding = { top: node.paddingTop, bottom: node.paddingBottom, left: node.paddingLeft, right: node.paddingRight };
                // --- Typography (TEXT nodes only) ---
                if (node.type === "TEXT" && node.style) {
                    props.textStyle = {
                        fontFamily: node.style.fontFamily,
                        fontWeight: node.style.fontWeight,
                        fontSize: node.style.fontSize,
                        lineHeight: node.style.lineHeightPx,
                        letterSpacing: node.style.letterSpacing,
                        textAlignH: node.style.textAlignHorizontal,
                        textAlignV: node.style.textAlignVertical,
                    };
                    if (node.characters)
                        props.characters = node.characters;
                }
                // --- Interactions / Prototyping ---
                if (node.reactions?.length) {
                    props.interactions = node.reactions.map((r) => ({
                        trigger: r.trigger?.type,
                        action: r.action?.type,
                        destinationId: r.action?.destinationId,
                        transition: r.action?.transition?.type,
                    }));
                }
                // --- Export Settings ---
                if (node.exportSettings?.length) {
                    props.exportSettings = node.exportSettings.map((s) => ({
                        format: s.format,
                        suffix: s.suffix,
                        constraint: s.constraint,
                    }));
                }
                return props;
            };
            const traverse = (node) => {
                if (!node)
                    return;
                if (targetTypes.includes(node.type)) {
                    components.push(extractProperties(node));
                }
                if (node.children) {
                    node.children.forEach(traverse);
                }
                else if (node.document?.children) {
                    node.document.children.forEach(traverse);
                }
                else if (node.nodes) {
                    Object.values(node.nodes).forEach((n) => traverse(n.document));
                }
            };
            traverse(json);
            const summary = includeProperties
                ? `Found ${components.length} node(s) (types: ${targetTypes.join(", ")}) with full properties.`
                : `Found ${components.length} node(s) (types: ${targetTypes.join(", ")}). Pass \`include_properties: true\` to get detailed properties.`;
            return {
                content: [
                    {
                        type: "text",
                        text: `${summary}\n\n${JSON.stringify(components, null, 2)}`,
                    },
                ],
            };
        }
        catch (e) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Failed to fetch Figma components: ${e.message}`,
                    },
                ],
                isError: true,
            };
        }
    }
    if (request.params.name === "get_figma_root_component_set_id") {
        const { url, access_token } = request.params.arguments;
        // 1. Parse URL
        const match = url.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
        if (!match)
            throw new Error("Invalid Figma URL. Could not extract file key.");
        const key = match[1];
        let nodeId = null;
        try {
            const urlObj = new URL(url);
            nodeId = urlObj.searchParams.get("node-id");
        }
        catch (e) {
            // ignore
        }
        if (!nodeId) {
            throw new Error("URL must contain a node-id parameter for the instance.");
        }
        try {
            // 2. Fetch Instance to get componentId
            const nodeRes = await fetch(`https://api.figma.com/v1/files/${key}/nodes?ids=${nodeId}`, {
                headers: { "X-Figma-Token": access_token }
            });
            if (!nodeRes.ok)
                throw new Error(`Figma Node API returned ${nodeRes.status}`);
            const nodeJson = await nodeRes.json();
            const nodeData = nodeJson.nodes[nodeId]?.document;
            if (!nodeData)
                throw new Error("Node not found in Figma response.");
            if (nodeData.type !== "INSTANCE") {
                throw new Error(`Node is a ${nodeData.type}, but expected an INSTANCE.`);
            }
            const componentId = nodeData.componentId;
            if (!componentId)
                throw new Error("Instance does not have a componentId.");
            // 3. Fetch File Components metadata to find the set ID
            const compRes = await fetch(`https://api.figma.com/v1/files/${key}/components`, {
                headers: { "X-Figma-Token": access_token }
            });
            if (!compRes.ok)
                throw new Error(`Figma Components API returned ${compRes.status}`);
            const compJson = await compRes.json();
            // components metadata is usually in meta.components
            const components = compJson.meta?.components || [];
            const componentMeta = components.find((c) => c.node_id === componentId);
            if (!componentMeta) {
                return {
                    content: [
                        {
                            type: "text",
                            text: `Metadata not found for master component ID: ${componentId}. It might be in a different file or inaccessible.`,
                        }
                    ]
                };
            }
            const rootSetId = componentMeta.component_set_id || componentId;
            const result = {
                instanceId: nodeId,
                masterComponentId: componentId,
                rootComponentSetId: rootSetId,
                isPartOfComponentSet: !!componentMeta.component_set_id,
                componentName: componentMeta.name,
                description: componentMeta.description
            };
            return {
                content: [
                    {
                        type: "text",
                        text: `Successfully resolved root component/set:\n\n${JSON.stringify(result, null, 2)}`,
                    },
                ],
            };
        }
        catch (e) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error resolving component set: ${e.message}`,
                    },
                ],
                isError: true,
            };
        }
    }
    throw new Error("Tool not found");
});
// Resources implementation
const STATIC_RESOURCE = "file:///config.json";
server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
        resources: [
            {
                uri: STATIC_RESOURCE,
                name: "Static Configuration",
                mimeType: "application/json",
                description: "A static dummy configuration file resource",
            },
        ],
    };
});
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri === STATIC_RESOURCE) {
        return {
            contents: [
                {
                    uri: STATIC_RESOURCE,
                    mimeType: "application/json",
                    text: JSON.stringify({ environment: "development", maxWorkers: 4, debug: true }),
                },
            ],
        };
    }
    throw new Error("Resource not found");
});
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("MCP Server is running on stdio"); // Logging to stderr so it doesn't interfere with stdio transport
}
main().catch((error) => {
    console.error("Server error:", error);
    process.exit(1);
});
