// src/routes/+layout.server.ts

import { redirect } from '@sveltejs/kit';
import { signJWT, setSessionCookie } from '#lib/server/auth.js';
import type { LayoutServerLoad } from './$types.js';

// ─── Auth Guard ───────────────────────────────────────────────────────────────

/**
 * Root layout load function — runs before every page's own load function.
 *
 * For every request:
 * 1. Skip the guard for /login (unauthenticated access is required there)
 * 2. Read and verify the session cookie
 * 3. If no valid session: redirect to /login
 * 4. If valid session: refresh the cookie (rolling 30-day expiry) and set locals.user
 * 5. Return { user } so child layouts and pages can access it via `data.user`
 */
export const load: LayoutServerLoad = async ({ cookies, url, locals }) => {
	// Allow unauthenticated access to /login (and any /login/* sub-paths).
	// Also skip the guard for /logout — it handles its own cookie clearing.
	if (
		url.pathname === '/login' ||
		url.pathname.startsWith('/login/') ||
		url.pathname === '/logout'
	) {
		return {};
	}

	// The session was already verified (JWT + server-side session row) by
	// src/hooks.server.ts, which also redirects unauthenticated requests.
	const user = locals.user;

	// No valid session — redirect to login
	if (!user) {
		redirect(302, '/login');
	}

	// Valid session — refresh the cookie for rolling 30-day expiry.
	// As long as Manuel uses the app at least once every 30 days,
	// he will never be logged out involuntarily.
	// The session id stays the same, so logout/password change can still revoke it.
	const freshToken = await signJWT({
		sub: user.userId.toString(),
		sid: user.sessionId,
		username: user.username,
	});
	setSessionCookie(cookies, freshToken);

	// Only expose what the UI needs; the session id stays server-side.
	return { user: { userId: user.userId, username: user.username } };
};
