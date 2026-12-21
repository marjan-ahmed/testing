import {serveStdio} from '@modelcontextprotocol/server/stdio';
import {createServer} from './tools.js';
import {portfolioConfig} from './config.generated.js';

void serveStdio(createServer);
console.error(portfolioConfig.brand+' MCP server ready over stdio (GitHub approval-gated)');
