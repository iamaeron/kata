export type McpClient = 'opencode-v1' | 'opencode-v2' | 'standard' | 'codex';
export function buildMcpConfig(input: {
	client: McpClient;
	origin: string;
	projectId: string;
	key: string;
	folder: string;
}): string {
	const name = `kata-${input.projectId}`;
	const command = [
		'pnpm',
		'--silent',
		'--dir',
		input.folder.trim() || '/absolute/path/to/kata',
		'mcp'
	];
	const env = {
		KATA_API_URL: input.origin,
		KATA_PROJECT_ID: input.projectId,
		KATA_PROJECT_KEY: input.key
	};
	if (input.client === 'codex') {
		const table = `mcp_servers.${JSON.stringify(name)}`;
		return `[${table}]\ncommand = "pnpm"\nargs = ${JSON.stringify(command.slice(1))}\n\n[${table}.env]\n${Object.entries(
			env
		)
			.map(([key, value]) => `${key} = ${JSON.stringify(value)}`)
			.join('\n')}\n`;
	}
	if (input.client === 'standard')
		return JSON.stringify(
			{ mcpServers: { [name]: { command: command[0], args: command.slice(1), env } } },
			null,
			2
		);
	const server = { type: 'local', command, environment: env };
	return JSON.stringify(
		{
			$schema: 'https://opencode.ai/config.json',
			mcp: input.client === 'opencode-v2' ? { servers: { [name]: server } } : { [name]: server }
		},
		null,
		2
	);
}
