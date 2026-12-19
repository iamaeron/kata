import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	if (locals.user?.emailVerified && ['/login', '/signup', '/verify-email'].includes(url.pathname))
		redirect(303, '/dashboard');
};
