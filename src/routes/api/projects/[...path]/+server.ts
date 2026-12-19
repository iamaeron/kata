import { error, json, isHttpError } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import * as service from '@/server/projects';

const handler: RequestHandler = async (event) => {
	try {
		const parts = (event.params.path || '').split('/').filter(Boolean);
		const method = event.request.method;
		let body: Record<string, unknown> = {};
		if (['POST', 'PUT'].includes(method)) {
			const text = await event.request.text();
			if (text.length > 2_000_000) error(413, 'Request is too large.');
			try {
				body = JSON.parse(text);
			} catch {
				error(400, 'Expected JSON.');
			}
			if (!body || typeof body !== 'object' || Array.isArray(body))
				error(400, 'Expected an object.');
		}
		if (!parts.length) {
			const owner = service.signedIn(event);
			if (method === 'GET') return json({ projects: await service.listProjects(owner) });
			if (method === 'POST')
				return json({ project: await service.createProject(owner, body.name) }, { status: 201 });
		}
		if (parts.length === 1 && parts[0] === 'import' && method === 'POST')
			return json(await service.importIcons(service.signedIn(event), body));
		const [projectId, action, keyId] = parts;
		if (parts.length === 1 && method === 'DELETE') {
			await service.deleteProject(projectId, service.signedIn(event));
			return json({ ok: true });
		}
		if (action === 'keys') {
			const owner = service.signedIn(event);
			if (parts.length === 2 && method === 'GET')
				return json({ keys: await service.keysFor(projectId, owner) });
			if (parts.length === 2 && method === 'POST')
				return json(await service.createKey(projectId, owner, body.name));
			if (parts.length === 3 && method === 'DELETE') {
				await service.revokeKey(projectId, owner, keyId);
				return json({ ok: true });
			}
		}
		const actor = await service.principal(event);
		if (parts.length === 1 && method === 'GET')
			return json(await service.readProject(projectId, actor));
		if (parts.length === 1 && method === 'PUT')
			return json(await service.saveChanges(projectId, actor, body));
		if (parts.length === 2 && action === 'revision' && method === 'GET')
			return json(await service.readProject(projectId, actor, true));
		error(404, 'Endpoint not found.');
	} catch (e) {
		if (isHttpError(e)) return json({ error: e.body.message }, { status: e.status });
		console.error('Project request failed', (e as Error).name);
		return json({ error: 'Project request failed. Please retry.' }, { status: 500 });
	}
};
export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const DELETE = handler;
