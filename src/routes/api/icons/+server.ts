import { json } from '@sveltejs/kit';
import { RevisionConflictError, loadStore, replaceStore } from '@/server/icons-store';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	try {
		const data = await loadStore();
		return json(data);
	} catch (err) {
		return json({ error: (err as Error).message }, { status: 500 });
	}
};

export const PUT: RequestHandler = async ({ request }) => {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Request body must be JSON.' }, { status: 400 });
	}
	if (typeof body !== 'object' || body === null || Array.isArray(body)) {
		return json({ error: 'Expected an object with icons.' }, { status: 400 });
	}
	const { icons, baseRevision } = body as { icons?: unknown; baseRevision?: unknown };
	if (typeof baseRevision !== 'string') {
		return json({ error: 'baseRevision must be a string.' }, { status: 400 });
	}
	try {
		const data = await replaceStore(icons, baseRevision);
		return json(data);
	} catch (err) {
		if (err instanceof RevisionConflictError) {
			return json({ error: 'conflict', ...err.current }, { status: 409 });
		}
		return json({ error: (err as Error).message }, { status: 400 });
	}
};
