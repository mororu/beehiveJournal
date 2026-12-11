// src/routes/logout/+page.server.ts
//
// Logout action. Clears the session cookie and redirects to /login.
// The nav bar submits a POST form to /logout to trigger this action.
// Using a dedicated route (rather than ?/logout on the root layout) because
// SvelteKit only allows `actions` exports in +page.server.ts, not +layout.server.ts.

import { redirect } from '@sveltejs/kit';
import { clearSessionCookie } from '#lib/server/auth.js';
import { deleteSession } from '#lib/server/db/queries/sessions.js';
import type { Actions } from './$types.js';

export const actions: Actions = {
	default: async ({ cookies, locals }) => {
		// Delete the server-side session so a copy of this cookie stops working too.
		if (locals.user) deleteSession(locals.user.sessionId);
		clearSessionCookie(cookies);
		redirect(302, '/login');
	},
};
