import type { LayoutServerLoad } from './$types';
import { authConfigured, githubEnabled } from '@/server/auth';

export const load: LayoutServerLoad = ({ locals, setHeaders, depends }) => {
	depends('kata:session');
	setHeaders({ 'cache-control': 'private, no-store' });
	return {
		user: locals.user
			? {
					id: locals.user.id,
					name: locals.user.name,
					email: locals.user.email,
					emailVerified: locals.user.emailVerified
				}
			: null,
		authAvailable: authConfigured,
		githubAvailable: authConfigured && githubEnabled,
		developmentMail:
			process.env.NODE_ENV !== 'production' && !(process.env.SMTP_URL && process.env.MAIL_FROM)
	};
};
