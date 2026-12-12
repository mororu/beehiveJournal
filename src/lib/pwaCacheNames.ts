// src/lib/pwaCacheNames.ts
//
// Names of the service worker's runtime caches. Shared by vite.config.ts (which
// defines the caching rules) and the client code that clears them on logout, so
// the two can't drift apart. Plain constants only: vite.config.ts imports this
// file, so it must not import $app/* or anything browser-specific.

/** Last HTML of each page visited online (offline reloads). Contains private data. */
export const PAGES_CACHE = 'pages-cache';

/** Responses of /api/hives and /api/hives/:id/inspections. Contains private data. */
export const API_HIVES_CACHE = 'api-hives-cache';

/**
 * Hashed app files (/_app/immutable/) of earlier builds, kept so cached pages from
 * before a deploy still load their JavaScript offline. Filled by
 * static/sw-keep-assets.js (which repeats this name). Static code, no private data.
 */
export const APP_ASSETS_CACHE = 'app-assets-kept';

/** Runtime caches that hold the user's data and must be cleared on logout. */
export const PRIVATE_CACHES = [PAGES_CACHE, API_HIVES_CACHE] as const;
