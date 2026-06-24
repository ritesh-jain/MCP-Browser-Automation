#!/usr/bin/env node
import { McpBrowserServer } from './src/McpServer.js';

const server = new McpBrowserServer();

server.connect().catch((error) => {
  console.error("Fatal error in MCP server:", error);
  process.exit(1);
});
