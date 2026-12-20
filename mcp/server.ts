#!/usr/bin/env tsx
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { ProjectIconStore, readProjectConfig } from './project-store.ts';
import { createMcpServer } from '../src/lib/server/mcp/server.ts';

try {
	const store = new ProjectIconStore(readProjectConfig(process.env));
	const server = createMcpServer({
		endpoint: store.endpoint,
		load: () => store.load(),
		update: (fn, activity) => store.update(fn, activity),
		writeExport: async (path, content) => {
			const outputPath = isAbsolute(path)
				? path
				: resolve(process.env.KATA_WORKSPACE || process.cwd(), path);
			await mkdir(dirname(outputPath), { recursive: true });
			await writeFile(outputPath, content, 'utf8');
			return outputPath;
		}
	});
	await server.connect(new StdioServerTransport());
} catch (error) {
	process.stderr.write(
		`Kata MCP: ${error instanceof Error ? error.message : 'Could not start.'}\n`
	);
	process.exitCode = 1;
}
