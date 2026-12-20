import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { auth, authConfigured } from '@/server/auth';
import { svelteKitHandler } from 'better-auth/svelte-kit';

export const handle: Handle = async ({ event, resolve }) => {
	// The former global SQLite API must never expose a shared library.
	if (event.url.pathname === '/api/icons')
		return Response.json({ error: 'Use an authenticated project endpoint.' }, { status: 410 });
	if (!authConfigured) {
		if (
			event.url.pathname.startsWith('/api/auth/') ||
			event.url.pathname.startsWith('/api/projects') ||
			event.url.pathname.startsWith('/api/mcp')
		)
			return Response.json({ error: 'Cloud authentication is not configured.' }, { status: 503 });
		return resolve(event);
	}
	// Bearer keys are verified by the project service, not accepted as browser sessions.
	if (!event.url.pathname.startsWith('/api/mcp/') && event.request.headers.has('cookie')) {
		const session = await auth.api.getSession({ headers: event.request.headers });
		if (session) {
			event.locals.user = session.user;
			event.locals.session = session.session;
		}
	}
	if (
		event.url.pathname.startsWith('/api/projects') &&
		!['GET', 'HEAD', 'OPTIONS'].includes(event.request.method) &&
		!event.request.headers.get('authorization')?.startsWith('Bearer ')
	) {
		if (event.request.headers.get('origin') !== event.url.origin)
			return Response.json({ error: 'Invalid request origin.' }, { status: 403 });
	}
	const response = await svelteKitHandler({ event, resolve, auth, building });
	if (event.url.pathname.startsWith('/api/')) response.headers.set('Cache-Control', 'no-store');
	return response;
};
