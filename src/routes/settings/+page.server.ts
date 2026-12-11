// src/routes/settings/+page.server.ts

import { fail, redirect } from '@sveltejs/kit';
import { getUserById, updateUserPassword } from '#lib/server/db/queries/users.js';
import { deleteUserSessions } from '#lib/server/db/queries/sessions.js';
import { hashPassword, verifyPassword, validatePassword } from '#lib/server/password.js';
import type { Actions, PageServerLoad } from './$types.js';

export const load: PageServerLoad = async ({ locals }) => {
	const session = locals.user;
	if (!session) redirect(302, '/login');

	return { username: session.username };
};

export const actions: Actions = {
	/**
	 * Changes the password of the currently logged-in user.
	 *
	 * Requires the current password — this prevents someone with access to an
	 * unlocked, already-logged-in device from silently taking over the account.
	 */
	changePassword: async ({ request, locals }) => {
		const session = locals.user;
		if (!session) redirect(302, '/login');

		const data = await request.formData();
		const currentPassword = (data.get('currentPassword') as string | null) ?? '';
		const newPassword = (data.get('newPassword') as string | null) ?? '';
		const confirmPassword = (data.get('confirmPassword') as string | null) ?? '';

		if (!currentPassword) {
			return fail(400, { error: 'Bitte aktuelles Passwort eingeben' });
		}

		// Validate the new password against the policy
		const policyError = validatePassword(newPassword);
		if (policyError) {
			return fail(400, { error: policyError });
		}

		if (newPassword !== confirmPassword) {
			return fail(400, { error: 'Die neuen Passwörter stimmen nicht überein' });
		}

		if (newPassword === currentPassword) {
			return fail(400, { error: 'Das neue Passwort muss sich vom aktuellen unterscheiden' });
		}

		const user = getUserById(session.userId);
		if (!user) {
			return fail(400, { error: 'Benutzer nicht gefunden' });
		}

		// Verify the current password before allowing the change
		const currentValid = await verifyPassword(user.passwordHash, currentPassword);
		if (!currentValid) {
			return fail(400, { error: 'Aktuelles Passwort ist falsch' });
		}

		try {
			const newHash = await hashPassword(newPassword);
			updateUserPassword(session.userId, newHash);
			// Log out every other device: a session that was stolen or left open
			// elsewhere must not survive a password change. This device stays logged in.
			deleteUserSessions(session.userId, session.sessionId);
		} catch (err) {
			console.error('[settings] Failed to change password:', err);
			return fail(500, { error: 'Passwort konnte nicht geändert werden' });
		}

		return { success: true };
	},
};
