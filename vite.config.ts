import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA, type VitePWAOptions } from 'vite-plugin-pwa';
import { API_HIVES_CACHE, APP_ASSETS_CACHE, PAGES_CACHE } from './src/lib/pwaCacheNames.js';

/**
 * vite-plugin-pwa decides whether it is in the client build by reading the global
 * `build.ssr` flag. Vite 8 / SvelteKit 3 build the client and server environments in
 * one pass where that flag is never set, so the service worker was generated during the
 * server build — before any client files existed — and precached nothing.
 * Restricting the plugin's build step to the client environment restores the old
 * behaviour (sw.js generated once, after the client bundle is written).
 */
function clientOnlyPWA(options: Partial<VitePWAOptions>): Plugin[] {
	return VitePWA(options).map((plugin) =>
		plugin.name === 'vite-plugin-pwa:build'
			? { ...plugin, applyToEnvironment: (environment) => environment.name === 'client' }
			: plugin
	);
}

export default defineConfig(({ mode }) => {
	// Inject .env.local vars into process.env so server-side code (e.g. db/index.ts)
	// can access them via process.env at SSR runtime in dev mode.
	const env = loadEnv(mode, process.cwd(), '');
	Object.assign(process.env, env);

	return {
		plugins: [
			// SvelteKit 3: configuration lives here (svelte.config.js is no longer supported).
			// The #lib import alias is declared in package.json "imports", not here.
			sveltekit({
				preprocess: vitePreprocess(),
				adapter: adapter({
					// Output directory for the Node.js build
					out: 'build',
					// Precompress static assets (gzip + brotli) for faster serving through Nginx
					precompress: true,
				}),
				// Runes mode for all app code; dependencies keep their own setting.
				// Passed through to vite-plugin-svelte.
				dynamicCompileOptions: ({ filename }) =>
					filename.includes('node_modules') ? undefined : { runes: true },
			}),
			clientOnlyPWA({
				// Story 7.2: Service worker registers and updates automatically
				registerType: 'autoUpdate',

				// The plugin can only inject registerSW.js through transformIndexHtml, which
				// SvelteKit never runs. src/routes/+layout.svelte registers /sw.js instead.
				injectRegister: false,

				// The plugin reads the root build.outDir (./dist under Vite 8), not the client
				// environment's. Point it at SvelteKit's client output; adapter-node copies
				// that folder to build/client.
				outDir: '.svelte-kit/output/client',

				// Point to the manifest we manage manually in static/
				manifest: false,

				// Story 7.2 AC3: precache the full app shell
				workbox: {
					// A new deploy's worker activates immediately and takes over open pages.
					// The plugin only sets these itself when it injects its own registration
					// script (injectRegister 'auto'); with injectRegister: false they must be
					// explicit, or a new worker waits until every tab and the installed app are
					// closed — on a phone that can be days, serving outdated offline files.
					skipWaiting: true,
					clientsClaim: true,

					// Activating removes the previous build's files from the precache, while
					// cached pages and open tabs may still need them. This script copies them
					// into APP_ASSETS_CACHE on install (served by the CacheFirst rule below).
					importScripts: ['sw-keep-assets.js'],

					// Glob patterns matched against the Vite build output
					globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],

					// Story 7.2 AC5: NetworkFirst for API data endpoints (5s timeout, 24h cache)
					runtimeCaching: [
						// Story 7.2 AC4: pages are server-rendered, so there is no static HTML shell
						// to precache. Instead keep the last HTML of each page visited online: an
						// offline reload then shows that page with the data it had at the time and
						// hydrates from the precached JS. Pages never opened online fail offline as
						// usual. Redirects (e.g. to /login) are opaque to the worker and not cached.
						{
							urlPattern: ({ request }) => request.mode === 'navigate',
							handler: 'NetworkFirst',
							options: {
								cacheName: PAGES_CACHE,
								networkTimeoutSeconds: 5,
								expiration: {
									maxEntries: 30,
									maxAgeSeconds: 60 * 60 * 24 * 7, // 7 days
								},
								cacheableResponse: {
									statuses: [200],
								},
							},
						},
						{
							urlPattern: /^https?:\/\/.*\/api\/hives(\/.*\/inspections)?$/,
							handler: 'NetworkFirst',
							options: {
								cacheName: API_HIVES_CACHE,
								networkTimeoutSeconds: 5,
								expiration: {
									maxEntries: 50,
									maxAgeSeconds: 60 * 60 * 24, // 24 hours
								},
								cacheableResponse: {
									statuses: [0, 200],
								},
							},
						},
						// App files of earlier builds (see static/sw-keep-assets.js). Files of the
						// current build are answered by the precache before this rule is reached.
						{
							urlPattern: ({ url, sameOrigin }) =>
								sameOrigin && url.pathname.startsWith('/_app/immutable/'),
							handler: 'CacheFirst',
							options: {
								cacheName: APP_ASSETS_CACHE,
							},
						},
						// Story 7.2 AC6: Open-Meteo is NetworkOnly — weather must be fresh
						{
							urlPattern: /^https:\/\/api\.open-meteo\.com\//,
							handler: 'NetworkOnly',
						},
					],

					// No SPA fallback: adapter-node emits no index.html to fall back to, and
					// serving one HTML for every URL would break SSR. Navigations are handled by
					// the 'pages-cache' rule above instead.
					navigateFallback: null,
				},

				devOptions: {
					// Enable in dev so SW is exercised during development testing
					enabled: false,
					type: 'module',
				},
			}),
		],
	};
});
