import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { readProject } from '@/server/projects';

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.emailVerified) redirect(303, '/verify-email');
	const snapshot = await readProject(params.projectId, { userId: locals.user.id });
	if (!('icons' in snapshot)) error(500, 'Could not load this project.');
	return { snapshot };
};
