<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import type { Chart as ChartType } from 'chart.js';
	import { chartColors, onThemeChange } from '#lib/client/theme.js';
	import type { WeatherHistoryDay } from '#lib/server/weather.js';

	interface Props {
		history: WeatherHistoryDay[];
	}

	let { history }: Props = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let chartInstance: ChartType | null = null;

	function formatLabel(iso: string): string {
		// "YYYY-MM-DD" → "dd.MM"
		const parts = iso.split('-');
		if (parts.length !== 3) return iso;
		return `${parts[2]}.${parts[1]}`;
	}

	async function initChart() {
		if (!canvas) return;

		const {
			Chart,
			LineElement,
			BarElement,
			PointElement,
			LinearScale,
			CategoryScale,
			Tooltip,
			Filler,
			BarController,
			LineController,
		} = await import('chart.js');

		Chart.register(
			LineElement,
			BarElement,
			PointElement,
			LinearScale,
			CategoryScale,
			Tooltip,
			Filler,
			BarController,
			LineController
		);

		// Chart.js can't consume CSS variables — read the theme's colours at init time;
		// the chart is rebuilt on theme change (see onMount).
		const c = chartColors();
		Chart.defaults.color = c.text;
		Chart.defaults.borderColor = c.grid;

		const accent = c.accent;
		const muted = c.text;

		const labels = history.map((h) => formatLabel(h.date));
		const tMax = history.map((h) => h.tMax);
		const tMin = history.map((h) => h.tMin);
		const precip = history.map((h) => h.precip);

		chartInstance = new Chart(canvas, {
			data: {
				labels,
				datasets: [
					{
						type: 'line',
						label: 'Max °C',
						data: tMax,
						borderColor: accent,
						backgroundColor: c.accentSoft,
						borderWidth: 2,
						pointRadius: 0,
						tension: 0.25,
						fill: '+1',
						yAxisID: 'y',
					},
					{
						type: 'line',
						label: 'Min °C',
						data: tMin,
						borderColor: muted,
						borderWidth: 2,
						pointRadius: 0,
						tension: 0.25,
						fill: false,
						yAxisID: 'y',
					},
					{
						type: 'bar',
						label: 'Regen (mm)',
						data: precip,
						backgroundColor: c.rain,
						borderWidth: 0,
						yAxisID: 'precip',
					},
				],
			},
			options: {
				responsive: true,
				maintainAspectRatio: true,
				aspectRatio: 2.2,
				interaction: { mode: 'index', intersect: false },
				scales: {
					y: {
						position: 'left',
						title: { display: true, text: '°C', font: { size: 10 } },
						ticks: { font: { size: 10 } },
						grid: { color: c.grid },
					},
					precip: {
						position: 'right',
						min: 0,
						title: { display: true, text: 'mm', font: { size: 10 } },
						ticks: { font: { size: 10 } },
						grid: { display: false },
					},
					x: {
						ticks: { font: { size: 10 }, maxRotation: 45, maxTicksLimit: 10 },
						grid: { display: false },
					},
				},
				plugins: {
					legend: {
						display: true,
						labels: { font: { size: 11 }, boxWidth: 12 },
					},
					tooltip: {
						callbacks: {
							title: (items: { dataIndex: number }[]) => {
								const idx = items[0]?.dataIndex ?? 0;
								return history[idx]?.date ?? '';
							},
						},
					},
				},
			},
		});
	}

	function destroyChart() {
		if (chartInstance) {
			chartInstance.destroy();
			chartInstance = null;
		}
	}

	onMount(() => {
		initChart();
		// Rebuild with the new theme's colours when the user switches light/dark
		return onThemeChange(() => {
			chartInstance?.destroy();
			chartInstance = null;
			initChart();
		});
	});

	onDestroy(() => {
		destroyChart();
	});
</script>

<div class="chart-wrap">
	{#if history.length < 2}
		<div class="chart-placeholder">
			<p>Wetterverlauf nicht verfügbar.</p>
		</div>
	{:else}
		<canvas bind:this={canvas} aria-label="Wetterverlauf der letzten 30 Tage"></canvas>
	{/if}
</div>

<style>
	.chart-wrap {
		width: 100%;
		position: relative;
	}

	canvas {
		width: 100% !important;
	}

	.chart-placeholder {
		padding: 1.5rem 1rem;
		text-align: center;
		border: 1.5px dashed var(--color-border, #e5e7eb);
		border-radius: 10px;
		color: var(--color-text-muted, #6b7280);
		font-size: 0.875rem;
	}

	.chart-placeholder p {
		margin: 0;
	}
</style>
