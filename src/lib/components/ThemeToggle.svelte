<script lang="ts">
	import { onMount } from 'svelte';
	import {
		getResolvedTheme,
		onThemeChange,
		setThemePreference,
		type ResolvedTheme,
	} from '#lib/client/theme.js';

	// SSR renders the light icon; corrected on mount (the theme itself is already applied
	// by the inline script in app.html, so only the icon can be briefly wrong).
	let theme = $state<ResolvedTheme>('light');

	onMount(() => {
		theme = getResolvedTheme();
		return onThemeChange((t) => (theme = t));
	});

	const label = $derived(
		theme === 'dark' ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'
	);

	function toggle() {
		setThemePreference(theme === 'dark' ? 'light' : 'dark');
	}
</script>

<button type="button" class="theme-toggle" onclick={toggle} aria-label={label} title={label}>
	{#if theme === 'dark'}
		<!-- Sun: switch to light -->
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
			<circle cx="12" cy="12" r="4.5" />
			<path
				d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"
			/>
		</svg>
	{:else}
		<!-- Moon: switch to dark -->
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
			<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
		</svg>
	{/if}
</button>

<style>
	.theme-toggle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		background: none;
		border: none;
		border-radius: 8px;
		color: var(--color-text-muted);
		cursor: pointer;
		transition:
			background-color 0.15s ease,
			color 0.15s ease;
	}

	.theme-toggle:hover {
		background-color: var(--color-hover);
		color: var(--color-text);
	}

	.theme-toggle:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}

	svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
