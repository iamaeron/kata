import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { db } from './db';
import { sendAuthMail } from './mail';

export const authConfigured = Boolean(
	process.env.DATABASE_URL &&
	process.env.BETTER_AUTH_SECRET &&
	(process.env.BETTER_AUTH_URL || process.env.ORIGIN)
);
export const githubEnabled = Boolean(
	process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
);
export const auth = betterAuth({
	appName: 'Kata',
	baseURL: process.env.BETTER_AUTH_URL || process.env.ORIGIN || 'http://localhost:5173',
	// Unconfigured auth is blocked by hooks. An ephemeral secret permits guest-only builds.
	secret: process.env.BETTER_AUTH_SECRET || randomBytes(48).toString('base64url'),
	database: drizzleAdapter(db, { provider: 'pg' }),
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: true,
		revokeSessionsOnPasswordReset: true,
		sendResetPassword: async ({ user, url }) =>
			sendAuthMail(user.email, 'Reset your Kata password', url)
	},
	emailVerification: {
		sendOnSignUp: true,
		autoSignInAfterVerification: true,
		sendVerificationEmail: async ({ user, url }) =>
			sendAuthMail(user.email, 'Verify your Kata email', url)
	},
	socialProviders: githubEnabled
		? {
				github: {
					clientId: process.env.GITHUB_CLIENT_ID!,
					clientSecret: process.env.GITHUB_CLIENT_SECRET!
				}
			}
		: {},
	rateLimit: { enabled: true, storage: 'database' },
	session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
	plugins: [sveltekitCookies(getRequestEvent)]
});
