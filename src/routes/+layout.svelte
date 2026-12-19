<script lang="ts">
	import { onMount } from 'svelte';
	import { browser, dev } from '$app/env';
	import { afterNavigate } from '$app/navigation';
	import { enhance, type SubmitFunction } from '$app/forms';
	import OfflineBanner from '#lib/components/OfflineBanner.svelte';
	import PendingSyncBadge from '#lib/components/PendingSyncBadge.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { watchSystemTheme } from '#lib/client/theme.js';
	import { registerSyncTriggers } from '#lib/client/offline/sync.js';
	import { clearPrivateCaches } from '#lib/client/offline/caches.js';
	import type { LayoutData } from './$types.js';

	let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();

	let menuOpen = $state(false);

	// F5: close menu on every client-side navigation
	afterNavigate(() => {
		menuOpen = false;
	});

	// F1 + F6: close on Escape key or click outside nav+panel
	$effect(() => {
		if (!menuOpen) return;
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				menuOpen = false;
				document.querySelector<HTMLButtonElement>('.hamburger-btn')?.focus();
			}
		};
		const handleClickOutside = (e: MouseEvent) => {
			const nav = document.querySelector('.app-nav');
			const panel = document.getElementById('mobile-menu-panel');
			const target = e.target as Node;
			if (nav && !nav.contains(target) && panel && !panel.contains(target)) {
				menuOpen = false;
			}
		};
		window.addEventListener('keydown', handleKey);
		document.addEventListener('click', handleClickOutside);
		return () => {
			window.removeEventListener('keydown', handleKey);
			document.removeEventListener('click', handleClickOutside);
		};
	});

	// Logout ends the session on the server, so it needs a connection. Offline it is
	// refused with a message (and the caches stay, so offline pages keep working).
	// Online, cached pages and API data are dropped first so they can't be read offline
	// afterwards. If the request still fails (server unreachable), the user is told
	// they are still logged in instead of being left on an error page.
	let logoutError = $state('');

	const handleLogout: SubmitFunction = async ({ cancel }) => {
		logoutError = '';
		if (!navigator.onLine) {
			logoutError =
				'Abmelden ist offline nicht möglich. Bitte versuchen Sie es erneut, sobald Sie wieder verbunden sind.';
			cancel();
			return;
		}
		await clearPrivateCaches();
		return async ({ result, update }) => {
			if (result.type === 'redirect') {
				await update(); // success: the action redirects to /login
				return;
			}
			logoutError = 'Abmelden fehlgeschlagen — Sie sind noch angemeldet. Bitte erneut versuchen.';
		};
	};

	// Story 7.5: register online + visibilitychange sync triggers once on mount
	onMount(() => {
		registerSyncTriggers();
	});

	// Follow OS light/dark changes while the theme preference is "System"
	onMount(() => watchSystemTheme());

	// Story 7.2: register the Workbox service worker built by vite-plugin-pwa.
	// The plugin cannot inject its own registerSW.js (SvelteKit never runs
	// transformIndexHtml), so it is registered here. sw.js only exists in production
	// builds (`npm run build` / `npm run preview`); in dev it is skipped.
	// vite.config.ts sets skipWaiting + clientsClaim, so a new deploy's worker takes over
	// without a prompt (the browser checks for an updated sw.js on navigation).
	onMount(() => {
		if (!browser || dev || !('serviceWorker' in navigator)) return;
		navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err: unknown) => {
			console.error('Service worker registration failed:', err);
		});
	});
</script>

<header class="title-bar">
	<span class="title-bar__domain">beeard.ch</span>
	<span class="title-bar__name">Bee Journal</span>
</header>

{#if data.user}
	<nav class="app-nav">
		<div class="nav-links">
			<a href="/hives" class="nav-link">Bienenstöcke</a>
			<a href="/stings" class="nav-link">Stiche</a>
			<a href="/todos" class="nav-link">Aufgaben</a>
			<a href="/honey" class="nav-link">Honig</a>
			<a href="/expenses" class="nav-link">Ausgaben</a>
			<a href="/diary" class="nav-link">Tagebuch</a>
			<a href="/stats" class="nav-link">Statistik</a>
			<!-- Story 7.4 AC6: shows count of pending offline entries -->
			<PendingSyncBadge />
		</div>
		<div class="nav-right">
			<ThemeToggle />
			<a href="/settings" class="nav-username" title="Einstellungen">{data.user.username}</a>
			<form method="POST" action="/logout" use:enhance={handleLogout}>
				<button class="logout-button" type="submit">Abmelden</button>
			</form>
		</div>
		<div class="nav-mobile-actions">
			<button
				class="hamburger-btn"
				onclick={() => (menuOpen = !menuOpen)}
				aria-label={menuOpen ? 'Menü schliessen' : 'Menü öffnen'}
				aria-expanded={menuOpen}
				aria-haspopup="menu"
				aria-controls="mobile-menu-panel"
			>
				{menuOpen ? '✕' : '☰'}
			</button>
			<ThemeToggle />
		</div>
	</nav>

	{#if menuOpen}
		<nav class="mobile-menu" id="mobile-menu-panel" aria-label="Mobile Navigation">
			<a href="/hives" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Bienenstöcke</a>
			<a href="/stings" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Stiche</a>
			<a href="/todos" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Aufgaben</a>
			<a href="/honey" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Honig</a>
			<a href="/expenses" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Ausgaben</a>
			<a href="/diary" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Tagebuch</a>
			<a href="/stats" class="mobile-nav-link" onclick={() => (menuOpen = false)}>Statistik</a>
			<a href="/settings" class="mobile-nav-link" onclick={() => (menuOpen = false)}>
				Einstellungen
			</a>
			<div class="mobile-menu-badge">
				<PendingSyncBadge />
			</div>
			<div class="mobile-menu-footer">
				<span class="mobile-username">{data.user.username}</span>
				<form method="POST" action="/logout" use:enhance={handleLogout}>
					<button class="logout-button" type="submit">Abmelden</button>
				</form>
			</div>
		</nav>
	{/if}
{/if}

{#if logoutError}
	<p class="logout-error" role="alert">{logoutError}</p>
{/if}

<!-- Story 7.3: sticky offline banner shown on all pages when no connectivity -->
<OfflineBanner />

<main>
	{@render children()}
</main>

<style>
	.title-bar {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		padding: 0.5rem 1.25rem;
		background-color: var(--color-titlebar-bg);
		border-bottom: 2px solid var(--color-titlebar-border);
	}

	.title-bar__domain {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--color-titlebar-fg);
		letter-spacing: -0.01em;
	}

	.title-bar__name {
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--color-titlebar-fg);
		opacity: 0.75;
	}

	.app-nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.625rem 1.25rem;
		background-color: var(--color-surface, #ffffff);
		border-bottom: 1px solid var(--color-border, #e5e7eb);
	}

	.nav-links {
		display: flex;
		gap: 0.25rem;
	}

	.nav-link {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text-muted, #6b7280);
		text-decoration: none;
		padding: 0.375rem 0.75rem;
		border-radius: 6px;
		transition:
			background-color 0.15s ease,
			color 0.15s ease;
	}

	.nav-link:hover {
		background-color: var(--color-hover, #f3f4f6);
		color: var(--color-text, #1a1a1a);
	}

	.nav-right {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.nav-username {
		font-size: 0.875rem;
		color: var(--color-text-muted, #6b7280);
		text-decoration: none;
	}

	.nav-username:hover {
		color: var(--color-text, #1a1a1a);
		text-decoration: underline;
	}

	.logout-button {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-text, #1a1a1a);
		background: none;
		border: 1px solid var(--color-border, #d1d5db);
		border-radius: 6px;
		padding: 0.375rem 0.75rem;
		cursor: pointer;
		transition: background-color 0.15s ease;
	}

	.logout-button:hover {
		background-color: var(--color-hover, #f3f4f6);
	}

	main {
		padding: 1.25rem;
	}

	.logout-error {
		margin: 0;
		padding: 0.75rem 1.25rem;
		font-size: 0.875rem;
		color: var(--color-error-text, #dc2626);
		background-color: var(--color-error-bg, #fef2f2);
		border-bottom: 1px solid var(--color-error-border, #fecaca);
	}

	.nav-mobile-actions {
		display: none;
		flex: 1;
		align-items: center;
		justify-content: space-between;
	}

	.hamburger-btn {
		display: flex;
		align-items: center;
		background: none;
		border: none;
		cursor: pointer;
		font-size: 1.5rem;
		color: var(--color-text, #1a1a1a);
		padding: 0.25rem 0.5rem;
		line-height: 1;
		min-height: 44px;
	}

	@media (max-width: 900px) {
		.nav-links,
		.nav-right {
			display: none;
		}
		.nav-mobile-actions {
			display: flex;
		}
	}

	.mobile-menu {
		background: var(--color-surface, #ffffff);
		border-bottom: 1px solid var(--color-border, #e5e7eb);
		padding: 0.25rem 0;
	}

	.mobile-nav-link {
		display: flex;
		align-items: center;
		padding: 0.75rem 1.25rem;
		font-size: 0.95rem;
		font-weight: 500;
		color: var(--color-text-muted, #6b7280);
		text-decoration: none;
		min-height: 44px;
	}

	.mobile-nav-link:hover {
		background-color: var(--color-hover, #f3f4f6);
		color: var(--color-text, #1a1a1a);
	}

	.mobile-menu-badge {
		padding: 0.5rem 1.25rem;
	}

	.mobile-menu-footer {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1.25rem;
		border-top: 1px solid var(--color-border, #e5e7eb);
		margin-top: 0.25rem;
	}

	.mobile-username {
		font-size: 0.875rem;
		color: var(--color-text-muted, #6b7280);
	}

	.hamburger-btn:focus-visible {
		outline: 2px solid var(--color-accent, #f59e0b);
		outline-offset: 2px;
		border-radius: 4px;
	}

	@media (min-width: 901px) {
		.mobile-menu {
			display: none;
		}
	}
</style>
