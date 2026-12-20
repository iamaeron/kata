export type McpClient = 'opencode-v1' | 'opencode-v2' | 'standard' | 'codex';
export function projectMcpUrl(origin: string, projectId: string): string {
	return `${origin.replace(/\/$/, '')}/api/mcp/${encodeURIComponent(projectId)}`;
}
export function buildMcpConfig(input: {
	client: McpClient;
	origin: string;
	projectId: string;
	key: string;
}): string {
	const name = `kata-${input.projectId}`;
	const url = projectMcpUrl(input.origin, input.projectId);
	const headers = { Authorization: `Bearer ${input.key}` };
	if (input.client === 'codex')
		return `[mcp_servers.${JSON.stringify(name)}]\nurl = ${JSON.stringify(url)}\nhttp_headers = { Authorization = ${JSON.stringify(headers.Authorization)} }\n`;
	if (input.client === 'standard')
		return JSON.stringify({ mcpServers: { [name]: { url, headers } } }, null, 2);
	const server = { type: 'remote', url, oauth: false, headers };
	return JSON.stringify(
		{
			$schema: 'https://opencode.ai/config.json',
			mcp: input.client === 'opencode-v2' ? { servers: { [name]: server } } : { [name]: server }
		},
		null,
		2
	);
}
