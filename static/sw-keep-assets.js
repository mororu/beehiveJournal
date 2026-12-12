// static/sw-keep-assets.js
//
// Loaded into the generated service worker (vite.config.ts → workbox.importScripts).
//
// Problem: the precache only holds the current build's hashed app files
// (/_app/immutable/...). When a new worker activates, Workbox deletes the previous
// build's files. But pages-cache can still hold HTML from that build (up to 7 days),
// and an already open page may still import its route chunks. Offline, those files
// would be missing and the page would render without JavaScript (no offline outbox).
//
// Fix: on every install, before the old files are removed (that happens on
// activate), copy the precached /_app/immutable/ files into KEEP_CACHE, stamped with
// the time. A CacheFirst route in vite.config.ts serves files that are no longer in
// the precache from KEEP_CACHE. Entries not refreshed for 7 days are deleted, because
// no cached page can reference them any more.
//
// Plain service-worker script (no build step, no imports). The cache name and the
// 7 days must match APP_ASSETS_CACHE and the pages-cache maxAgeSeconds.

const KEEP_CACHE = 'app-assets-kept';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const IMMUTABLE_PATH = '/_app/immutable/';
const KEPT_AT_HEADER = 'x-kept-at';

async function keepPrecachedAssets() {
	const keep = await caches.open(KEEP_CACHE);
	const now = Date.now();

	for (const name of await caches.keys()) {
		if (!name.startsWith('workbox-precache')) continue;
		const precache = await caches.open(name);
		for (const request of await precache.keys()) {
			const url = new URL(request.url);
			if (!url.pathname.startsWith(IMMUTABLE_PATH)) continue;
			const response = await precache.match(request);
			if (!response || !response.ok) continue;
			// Precache keys carry a __WB_REVISION__ query; pages request the bare URL.
			url.search = '';
			const headers = new Headers(response.headers);
			headers.set(KEPT_AT_HEADER, String(now));
			await keep.put(
				url.href,
				new Response(await response.blob(), {
					status: response.status,
					statusText: response.statusText,
					headers,
				})
			);
		}
	}

	// Entries without a stamp were added by the CacheFirst route's network fallback.
	for (const request of await keep.keys()) {
		const response = await keep.match(request);
		const keptAt = Number(response?.headers.get(KEPT_AT_HEADER));
		if (!keptAt || now - keptAt > MAX_AGE_MS) await keep.delete(request);
	}
}

self.addEventListener('install', (event) => {
	event.waitUntil(
		keepPrecachedAssets().catch((err) => {
			// Never block an update: worst case, old cached pages lose their JS offline.
			console.error('Keeping previous app files failed:', err);
		})
	);
});
