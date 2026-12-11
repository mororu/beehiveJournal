// src/lib/client/offline/caches.ts
//
// Service-worker cache helpers used by the client.

import { browser } from '$app/env';
import { PRIVATE_CACHES } from '#lib/pwaCacheNames.js';

/**
 * Deletes the runtime caches that hold the user's data (page HTML, API responses),
 * so pages visited while logged in can't be read offline after logout.
 *
 * Deliberately keeps the precache (static app files, no private data) and the
 * IndexedDB outbox: unsynced inspections and harvests must never be lost.
 * Never throws — clearing a cache must not block logout.
 */
export async function clearPrivateCaches(): Promise<void> {
	if (!browser || !('caches' in window)) return;
	try {
		await Promise.all(PRIVATE_CACHES.map((name) => caches.delete(name)));
	} catch (err) {
		console.error('Clearing private caches failed:', err);
	}
}
