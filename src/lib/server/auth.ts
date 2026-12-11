// src/lib/server/auth.ts
//
// Central auth utility module for beehiveJournal.
// All JWT operations and cookie management go through this file.
// Never set or clear the session cookie directly in page/layout files.

import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { building, dev } from '$app/env';
import type { Cookies } from '@sveltejs/kit';
import { getSessionWithUser } from '#lib/server/db/queries/sessions.js';

// ─── Constants ───────────────────────────────────────────────────────────────

const COOKIE_NAME = 'session';
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 days

// ─── JWT Secret ──────────────────────────────────────────────────────────────

/** HS256 keys shorter than this can be brute-forced offline from a single cookie. */
const MIN_SECRET_LENGTH = 32;

/** Placeholder values from .env.example / docs that must never be used as the real secret. */
const PLACEHOLDER_SECRETS = new Set([
	'replace-this-with-a-real-secret-minimum-32-chars',
	'dev-only-not-secure-change-in-production',
]);

/**
 * Reads and validates the JWT_SECRET environment variable.
 *
 * Throws if the secret is missing, shorter than 32 characters, or a known placeholder —
 * the server must never run with a guessable signing key.
 * NEVER use a hardcoded fallback value here.
 */
export function getJwtSecret(): Uint8Array {
	const secret = process.env.JWT_SECRET;
	const hint = 'Generate one with: openssl rand -base64 32';
	if (!secret) {
		throw new Error(`JWT_SECRET environment variable is not set.\n${hint}`);
	}
	if (secret.length < MIN_SECRET_LENGTH) {
		throw new Error(
			`JWT_SECRET is too short (${secret.length} characters, minimum ${MIN_SECRET_LENGTH}).\n${hint}`
		);
	}
	if (PLACEHOLDER_SECRETS.has(secret)) {
		throw new Error(`JWT_SECRET is still set to a placeholder value.\n${hint}`);
	}
	return new TextEncoder().encode(secret);
}

// Fail fast at server startup, like DATABASE_PATH in db/index.ts. Skipped during
// `vite build`, where SvelteKit imports server modules without runtime secrets.
if (!building) getJwtSecret();

// ─── JWT Payload Type ─────────────────────────────────────────────────────────

/**
 * The shape of the JWT payload stored in the session cookie.
 * `sub` holds the user ID as a string (standard JWT claim).
 * `sid` is the id of the server-side session row; the session is only valid while
 * that row exists (see db/queries/sessions.ts).
 * `username` is kept for backwards compatibility; the current name comes from the DB.
 * `iat` and `exp` are added automatically by `jose`.
 */
export interface SessionPayload extends JWTPayload {
	sub: string;
	sid: string;
	username: string;
}

/** The authenticated user as seen by loads, actions, API handlers and `locals.user`. */
export interface SessionUser {
	userId: number;
	username: string;
	/** Server-side session id — needed to log out or to keep this session on password change. */
	sessionId: string;
}

// ─── Sign JWT ─────────────────────────────────────────────────────────────────

/**
 * Signs a new HS256 JWT with a 30-day expiry.
 *
 * @param payload.sub      - The user's ID as a string
 * @param payload.sid      - The server-side session id (from createSession)
 * @param payload.username - The user's username
 * @returns Signed JWT string
 */
export async function signJWT(payload: {
	sub: string;
	sid: string;
	username: string;
}): Promise<string> {
	const secret = getJwtSecret();
	return new SignJWT({ sid: payload.sid, username: payload.username })
		.setProtectedHeader({ alg: 'HS256' })
		.setSubject(payload.sub)
		.setIssuedAt()
		.setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
		.sign(secret);
}

// ─── Verify JWT ───────────────────────────────────────────────────────────────

/**
 * Verifies a JWT string and returns the typed payload, or null on any failure.
 *
 * Never throws. Returns null for: expired tokens, invalid signatures,
 * malformed token strings, or any other verification error.
 */
export async function verifyJWT(token: string): Promise<SessionPayload | null> {
	try {
		const secret = getJwtSecret();
		const { payload } = await jwtVerify(token, secret, {
			algorithms: ['HS256'],
		});
		return payload as SessionPayload;
	} catch {
		return null;
	}
}

// ─── Cookie Management ────────────────────────────────────────────────────────

/**
 * Sets the `session` httpOnly cookie with the provided JWT token.
 *
 * Settings:
 *   httpOnly: true     — inaccessible to JavaScript (XSS protection)
 *   sameSite: 'lax'    — sent on top-level navigations; blocks cross-site CSRF
 *   path: '/'          — valid for all routes
 *   maxAge: 30 days    — rolling window; refreshed on every authenticated load
 *   secure: !dev       — HTTPS-only in production; HTTP allowed on localhost
 */
export function setSessionCookie(cookies: Cookies, token: string): void {
	cookies.set(COOKIE_NAME, token, {
		httpOnly: true,
		sameSite: 'lax',
		path: '/',
		maxAge: SESSION_DURATION_SECONDS,
		secure: !dev,
	});
}

/**
 * Clears the `session` cookie by setting maxAge to 0.
 * The browser removes the cookie immediately upon receiving this response.
 */
export function clearSessionCookie(cookies: Cookies): void {
	cookies.set(COOKIE_NAME, '', {
		httpOnly: true,
		sameSite: 'lax',
		path: '/',
		maxAge: 0,
		secure: !dev,
	});
}

// ─── Get Session User ─────────────────────────────────────────────────────────

/**
 * Reads the session cookie, verifies the JWT, and checks that its server-side session
 * still exists. Returns the authenticated user, or null.
 *
 * Called once per request by src/hooks.server.ts, which stores the result in
 * `locals.user` — use that instead of calling this again.
 */
export async function getSessionUser(cookies: Cookies): Promise<SessionUser | null> {
	const token = cookies.get(COOKIE_NAME);
	if (!token) return null;

	const payload = await verifyJWT(token);
	// Tokens issued before server-side sessions existed have no `sid` and are rejected.
	if (!payload || !payload.sub || typeof payload.sid !== 'string') return null;

	const userId = parseInt(payload.sub, 10);
	if (isNaN(userId)) return null;

	const user = getSessionWithUser(payload.sid, userId);
	if (!user) return null;

	return { userId: user.userId, username: user.username, sessionId: payload.sid };
}
