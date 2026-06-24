import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { BrowserManager } from "./BrowserManager.js";
import { InteractionRequest } from "./types.js";

export class McpBrowserServer {
  private server: Server;
  private browserManager: BrowserManager;

  constructor() {
    this.browserManager = new BrowserManager();
    this.server = new Server(
      {
        name: "mcp-browser-automation",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupHandlers();
  }

  private setupHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: "navigate",
            description: "Navigate to a URL in the browser",
            inputSchema: {
              type: "object",
              properties: {
                url: { type: "string", description: "The URL to navigate to" },
                viewport: { 
                  type: "object", 
                  properties: { 
                    width: { type: "number" }, 
                    height: { type: "number" } 
                  } 
                },
                isMobile: { type: "boolean" }
              },
              required: ["url"],
            },
          },
          {
            name: "capture_screenshot",
            description: "Take a screenshot of the current page",
            inputSchema: {
              type: "object",
              properties: {
                name: { type: "string", description: "Optional name for the screenshot file" },
              },
            },
          },
          {
            name: "get_console_logs",
            description: "Get browser console logs",
            inputSchema: {
              type: "object",
              properties: {
                clear: { type: "boolean", description: "Clear logs after retrieving" },
              },
            },
          },
          {
            name: "get_network_traffic",
            description: "Get network requests and responses",
            inputSchema: {
              type: "object",
              properties: {
                clear: { type: "boolean", description: "Clear traffic after retrieving" },
              },
            },
          },
          {
            name: "execute_js",
            description: "Execute arbitrary JavaScript in the browser context",
            inputSchema: {
              type: "object",
              properties: {
                script: { type: "string", description: "The JS code to execute" },
              },
              required: ["script"],
            },
          },
          {
            name: "interact",
            description: "Interact with a page element",
            inputSchema: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["click", "type", "fill", "select"], description: "Type of interaction" },
                selector: { type: "string", description: "CSS selector of the element" },
                value: { type: "string", description: "Value to type or select" },
              },
              required: ["type", "selector"],
            },
          },
          {
            name: "inspect_element",
            description: "Get details of a specific element",
            inputSchema: {
              type: "object",
              properties: {
                selector: { type: "string", description: "CSS selector of the element" },
              },
              required: ["selector"],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        await this.browserManager.init();

        switch (name) {
          case "navigate":
            return { content: [{ type: "text", text: await this.browserManager.navigate(args?.url as string, args as any) }] };
          case "capture_screenshot":
            const screenshot = await this.browserManager.captureScreenshot(args?.name as string);
            return { content: [{ type: "text", text: screenshot.message }, { type: "text", text: `Path: ${screenshot.path}` }] };
          case "get_console_logs":
            return { content: [{ type: "text", text: await this.browserManager.getLogs(args?.clear as boolean) }] };
          case "get_network_traffic":
            return { content: [{ type: "text", text: await this.browserManager.getNetworkTraffic(args?.clear as boolean) }] };
          case "execute_js":
            return { content: [{ type: "text", text: await this.browserManager.executeJS(args?.script as string) }] };
          case "interact":
            return { content: [{ type: "text", text: await this.browserManager.interact(args?.type as any, args?.selector as string, args?.value as string) }] };
          case "inspect_element":
            return { content: [{ type: "text", text: await this.browserManager.inspectElement(args?.selector as string) }] };
          default:
            throw new Error(`Tool not found: ${name}`);
        }
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error executing tool ${name}: ${error.message}` }],
          isError: true,
        };
      }
    });
  }

  async connect() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("mcp-browser-automation server running on stdio");
  }
}
