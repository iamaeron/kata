import { createAuthClient } from 'better-auth/svelte';

// Use same-origin HTTP-only session cookies. No credentials go in browser storage.
export const authClient = createAuthClient();
