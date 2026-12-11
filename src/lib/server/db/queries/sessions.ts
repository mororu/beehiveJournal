// src/lib/server/db/queries/sessions.ts
//
// All Drizzle queries for the sessions table (server-side session revocation).
// Route files and auth.ts import from here — never write Drizzle calls directly in routes.

import { randomBytes } from 'node:crypto';
import { and, eq, lt, ne } from 'drizzle-orm';
import { db } from '../index.js';
import { sessions, users } from '../schema.js';
import type { NewSession } from '../schema.js';

/** Sessions unused for longer than this are deleted (matches the cookie lifetime). */
const SESSION_IDLE_SECONDS = 60 * 60 * 24 * 30; // 30 days

/** lastSeenAt is only written when older than this, to avoid a write on every request. */
const TOUCH_INTERVAL_SECONDS = 60 * 60; // 1 hour

function now(): number {
	return Math.floor(Date.now() / 1000);
}

/**
 * Creates a new session for a user and returns its id (to be embedded in the JWT).
 * Also prunes sessions that have been idle longer than the cookie lifetime.
 */
export function createSession(userId: number): string {
	const ts = now();
	db.delete(sessions)
		.where(lt(sessions.lastSeenAt, ts - SESSION_IDLE_SECONDS))
		.run();

	const id = randomBytes(32).toString('base64url');
	db.insert(sessions)
		.values({ id, userId, createdAt: ts, lastSeenAt: ts } satisfies NewSession)
		.run();
	return id;
}

/**
 * Returns the session's user if the session exists, belongs to `userId`, and has not
 * been idle longer than the cookie lifetime. Returns null otherwise.
 * Refreshes lastSeenAt (at most hourly) as a side effect.
 */
export function getSessionWithUser(
	sessionId: string,
	userId: number
): { userId: number; username: string } | null {
	const row = db
		.select({
			userId: users.id,
			username: users.username,
			lastSeenAt: sessions.lastSeenAt,
		})
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
		.get();
	if (!row) return null;

	const ts = now();
	if (row.lastSeenAt < ts - SESSION_IDLE_SECONDS) {
		deleteSession(sessionId);
		return null;
	}
	if (row.lastSeenAt < ts - TOUCH_INTERVAL_SECONDS) {
		db.update(sessions).set({ lastSeenAt: ts }).where(eq(sessions.id, sessionId)).run();
	}
	return { userId: row.userId, username: row.username };
}

/** Deletes one session (logout). */
export function deleteSession(sessionId: string): void {
	db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

/**
 * Deletes all of a user's sessions, optionally keeping one (the device that made the
 * change). Used after a password change so stolen or forgotten sessions stop working.
 */
export function deleteUserSessions(userId: number, exceptSessionId?: string): void {
	db.delete(sessions)
		.where(
			exceptSessionId
				? and(eq(sessions.userId, userId), ne(sessions.id, exceptSessionId))
				: eq(sessions.userId, userId)
		)
		.run();
}
