import { isHttpError } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createMcpServer } from '@/server/mcp/server';
import { projectMcpStore } from '@/server/mcp/project-store';
import { principal, readProject } from '@/server/projects';

const fail = (status: number, message: string, headers: Record<string, string> = {}) =>
	Response.json(
		{ jsonrpc: '2.0', id: null, error: { code: -32000, message } },
		{ status, headers: { 'cache-control': 'no-store', ...headers } }
	);

function trustedOrigins(): Set<string> {
	const origins = new Set<string>();
	for (const value of [process.env.BETTER_AUTH_URL, process.env.ORIGIN]) {
		if (!value) continue;
		try {
			const url = new URL(value);
			origins.add(url.origin);
			if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
				for (const host of ['localhost', '127.0.0.1', '[::1]'])
					origins.add(`${url.protocol}//${host}${url.port ? `:${url.port}` : ''}`);
			}
		} catch {
			/* Invalid configuration must not trust a caller-supplied host. */
		}
	}
	for (const host of [
		process.env.VERCEL_URL,
		process.env.VERCEL_PROJECT_PRODUCTION_URL,
		process.env.VERCEL_BRANCH_URL
	])
		if (host) {
			try {
				origins.add(new URL(`https://${host}`).origin);
			} catch {
				/* Ignore invalid host configuration. */
			}
		}
	return origins;
}
const handler: RequestHandler = async (event) => {
	const trusted = trustedOrigins();
	if (!trusted.has(event.url.origin)) return fail(403, 'Untrusted MCP host.');
	const host = event.request.headers.get('host');
	if (host && ![...trusted].some((origin) => new URL(origin).host === host.toLowerCase()))
		return fail(403, 'Untrusted MCP host.');
	const origin = event.request.headers.get('origin');
	if (origin && !trusted.has(origin)) return fail(403, 'Untrusted request origin.');
	if (!event.request.headers.get('authorization')?.startsWith('Bearer kata_'))
		return fail(401, 'A project access key is required.', {
			'www-authenticate': 'Bearer realm="Kata MCP"'
		});
	try {
		const actor = await principal(event);
		if (!actor.keyId) return fail(401, 'A project access key is required.');
		await readProject(event.params.projectId, actor, true);
		if (event.request.method !== 'POST')
			return fail(405, 'Use MCP Streamable HTTP POST requests.', { allow: 'POST' });
		const server = createMcpServer(projectMcpStore(event.params.projectId, actor.keyId));
		const transport = new WebStandardStreamableHTTPServerTransport({
			sessionIdGenerator: undefined,
			enableJsonResponse: true,
			maxRequestBodySize: 2_000_000
		});
		try {
			await server.connect(transport);
			return await transport.handleRequest(event.request);
		} finally {
			await server.close();
		}
	} catch (error) {
		if (isHttpError(error))
			return fail(
				error.status,
				error.body.message,
				error.status === 401 ? { 'www-authenticate': 'Bearer realm="Kata MCP"' } : {}
			);
		return fail(500, 'Could not complete the MCP request. Please retry.');
	}
};
export const POST = handler;
export const GET = handler;
export const DELETE = handler;
