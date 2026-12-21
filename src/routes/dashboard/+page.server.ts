import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { listProjects } from '@/server/projects';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.emailVerified) redirect(303, '/verify-email');
	try {
		return {
			projects: await listProjects(locals.user.id),
			loadError: '',
			projectsFetchedAt: Date.now()
		};
	} catch {
		return {
			projects: [],
			projectsFetchedAt: 0,
			loadError: 'Your projects couldn’t be loaded. Please try again.'
		};
	}
};
