// Light/dark theme handling.
//
// The colour tokens live in src/app.html (`:root` = light "Wabe", `[data-theme='dark']` =
// dark "Waldhonig"). An inline script there applies the saved choice before first paint,
// so there is no flash of the wrong theme. This module is the runtime side: reading and
// changing the choice, and letting canvas charts (which can't use CSS variables) redraw.

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** localStorage key — must match the inline script in src/app.html. */
export const THEME_STORAGE_KEY = 'theme';
/** Fired on window whenever the resolved theme may have changed. */
export const THEME_CHANGE_EVENT = 'themechange';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export function getThemePreference(): ThemePreference {
	try {
		const v = localStorage.getItem(THEME_STORAGE_KEY);
		if (v === 'light' || v === 'dark') return v;
	} catch {
		// storage unavailable (private mode) — fall through to system
	}
	return 'system';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
	if (pref === 'system') return darkQuery().matches ? 'dark' : 'light';
	return pref;
}

export function getResolvedTheme(): ResolvedTheme {
	return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Applies the resolved theme to <html> and the browser chrome, then notifies listeners. */
function applyTheme(theme: ResolvedTheme): void {
	const root = document.documentElement;
	root.dataset.theme = theme;
	const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
	if (meta)
		meta.content = readCssVar('--color-titlebar-bg', theme === 'dark' ? '#0f0c08' : '#3b2a14');
	window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: theme }));
}

export function setThemePreference(pref: ThemePreference): void {
	try {
		if (pref === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
		else localStorage.setItem(THEME_STORAGE_KEY, pref);
	} catch {
		// storage unavailable — the choice still applies for this page view
	}
	applyTheme(resolveTheme(pref));
}

/**
 * Keeps the "system" preference in step with the OS setting. Call once on app mount;
 * returns a cleanup function.
 */
export function watchSystemTheme(): () => void {
	const mq = darkQuery();
	const onChange = () => {
		if (getThemePreference() === 'system') applyTheme(resolveTheme('system'));
	};
	mq.addEventListener('change', onChange);
	return () => mq.removeEventListener('change', onChange);
}

/** Subscribes to theme changes; returns an unsubscribe function. */
export function onThemeChange(cb: (theme: ResolvedTheme) => void): () => void {
	const handler = (e: Event) => cb((e as CustomEvent<ResolvedTheme>).detail);
	window.addEventListener(THEME_CHANGE_EVENT, handler);
	return () => window.removeEventListener(THEME_CHANGE_EVENT, handler);
}

/** Reads a CSS custom property from <html> (Chart.js can't consume `var(...)` directly). */
export function readCssVar(name: string, fallback: string): string {
	const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
	return v || fallback;
}

/** Colours shared by all Chart.js charts, read from the current theme. */
export function chartColors() {
	return {
		accent: readCssVar('--color-accent', '#d9860b'),
		accentHover: readCssVar('--color-accent-hover', '#b86e05'),
		accentSoft: readCssVar('--color-accent-ring', 'rgba(217, 134, 11, 0.2)'),
		text: readCssVar('--color-text-muted', '#7a6446'),
		grid: readCssVar('--color-chart-grid', 'rgba(59, 42, 20, 0.08)'),
		rain: readCssVar('--color-chart-rain', 'rgba(37, 99, 235, 0.55)'),
		good: readCssVar('--color-good', '#4d7c2a'),
		warn: readCssVar('--color-warn', '#c47a0a'),
		bad: readCssVar('--color-bad', '#b4372a'),
		surface: readCssVar('--color-surface', '#fffaf0'),
	};
}
