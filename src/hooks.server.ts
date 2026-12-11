// src/hooks.server.ts
//
// Runs before every server request: API handlers, form actions and load functions.
// (Static files and the service worker are served by adapter-node before this hook.)
//
// 1. Reads the session cookie once and sets `event.locals.user` (or null), so every
//    load, action and API handler can rely on it.
// 2. Rejects unauthenticated requests:
//    - JSON API (`/api/...`) → 401 `{ message }`
//    - everything else except /login and /logout → redirect to /login. This also covers
//      form actions, which run before any `load` and so are not protected by the root
//      layout guard. src/routes/+layout.server.ts still refreshes the rolling cookie.

import { json, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { getSessionUser } from '#lib/server/auth.js';

function isPublicPath(pathname: string): boolean {
	return pathname === '/login' || pathname.startsWith('/login/') || pathname === '/logout';
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = await getSessionUser(event.cookies);

	if (!event.locals.user) {
		const { pathname } = event.url;
		if (pathname === '/api' || pathname.startsWith('/api/')) {
			return json({ message: 'Not authenticated' }, { status: 401 });
		}
		if (!isPublicPath(pathname)) {
			redirect(303, '/login');
		}
	}

	return resolve(event);
};
