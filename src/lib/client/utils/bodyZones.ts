// src/lib/client/utils/bodyZones.ts
//
// Single source of truth for the body-map geometry. Consumed by the interactive
// BodyMap (sting entry) and the read-only StingBodyHeatmap (statistics).
//
// Two key spaces exist here: geometry is keyed by `id`, while
// sting_incidents.body_location joins on the German `label` string. Renaming a
// label silently breaks that join — treat the label strings as stored data.
//
// Left/right: the person's left side is drawn on the left in BOTH views (the
// front view works like a mirror). Stored data relies on this, do not flip it.

export interface BodyZone {
	id: string;
	label: string;
}

export interface BodyShape {
	/** Zone id. The same zone may be drawn in both views (e.g. the upper arms). */
	id: string;
	/** SVG path data */
	d: string;
}

export interface BodyView {
	id: 'front' | 'back';
	label: string;
	shapes: BodyShape[];
	/** Decorative, non-interactive anatomy lines */
	details: string[];
}

export const BODY_MAP_VIEWBOX = '6 2 188 396';

export const BODY_ZONES: BodyZone[] = [
	{ id: 'head', label: 'Kopf' },
	{ id: 'face', label: 'Gesicht' },
	{ id: 'back-of-head', label: 'Hinterkopf' },
	{ id: 'left-ear', label: 'Linkes Ohr' },
	{ id: 'right-ear', label: 'Rechtes Ohr' },
	{ id: 'neck', label: 'Hals' },
	{ id: 'nape', label: 'Nacken' },
	{ id: 'left-shoulder', label: 'Linke Schulter' },
	{ id: 'right-shoulder', label: 'Rechte Schulter' },
	{ id: 'chest', label: 'Brust' },
	{ id: 'abdomen', label: 'Bauch' },
	{ id: 'upper-back', label: 'Oberer Rücken' },
	{ id: 'lower-back', label: 'Unterer Rücken' },
	{ id: 'buttocks', label: 'Gesäss' },
	{ id: 'left-arm', label: 'Linker Arm' },
	{ id: 'right-arm', label: 'Rechter Arm' },
	{ id: 'left-elbow', label: 'Linker Ellbogen' },
	{ id: 'right-elbow', label: 'Rechter Ellbogen' },
	{ id: 'left-forearm', label: 'Linker Unterarm' },
	{ id: 'right-forearm', label: 'Rechter Unterarm' },
	{ id: 'left-hand', label: 'Linke Hand' },
	{ id: 'right-hand', label: 'Rechte Hand' },
	{ id: 'left-fingers', label: 'Linke Finger' },
	{ id: 'right-fingers', label: 'Rechte Finger' },
	{ id: 'left-thigh', label: 'Linker Oberschenkel' },
	{ id: 'right-thigh', label: 'Rechter Oberschenkel' },
	{ id: 'left-knee', label: 'Linkes Knie' },
	{ id: 'right-knee', label: 'Rechtes Knie' },
	{ id: 'left-knee-hollow', label: 'Linke Kniekehle' },
	{ id: 'right-knee-hollow', label: 'Rechte Kniekehle' },
	{ id: 'left-shin', label: 'Linkes Schienbein' },
	{ id: 'right-shin', label: 'Rechtes Schienbein' },
	{ id: 'left-calf', label: 'Linke Wade' },
	{ id: 'right-calf', label: 'Rechte Wade' },
	{ id: 'left-foot', label: 'Linker Fuss' },
	{ id: 'right-foot', label: 'Rechter Fuss' },
];

/** Mirrors a path at the body axis (x = 100). Absolute M/L/C/Z commands only. */
function mirror(d: string): string {
	return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${+(200 - Number(x)).toFixed(2)} ${y}`);
}

/** A left-side shape plus its mirrored right-side twin. */
function pair(part: string, d: string): BodyShape[] {
	return [
		{ id: `left-${part}`, d },
		{ id: `right-${part}`, d: mirror(d) },
	];
}

/** Decorative lines on the left side plus their mirrored twins. */
function mirrored(lines: string[]): string[] {
	return [...lines, ...lines.map(mirror)];
}

const TORSO =
	'M82 77 C92 82 108 82 118 77 C130 90 134 100 135 110 C135 122 133 132 131 142 C115 148 85 148 69 142 C67 132 65 122 65 110 C66 100 70 90 82 77 Z';
const KNEE =
	'M70 282 C77 279 86 279 93 282 C94 290 93 298 92 306 C86 310 77 310 71 306 C69 298 69 290 70 282 Z';
const LOWER_LEG =
	'M71 306 C77 310 86 310 92 306 C95 322 92 345 89 366 C85 368 80 368 76 366 C72 345 66 325 71 306 Z';

/** Drawn identically in both views */
const SHARED_SHAPES: BodyShape[] = [
	...pair('ear', 'M79 34 C74 30 71 34 72.5 40 C73.5 46 77 49 80.5 47 C79.5 43 79 39 79 34 Z'),
	...pair(
		'shoulder',
		'M82 77 C72 80 58 81 52 90 C48 96 47 102 47 108 C53 109 59 110 65 110 C66 100 70 90 82 77 Z'
	),
	...pair(
		'arm',
		'M47 108 C53 109 59 110 65 110 C64 125 61 138 57 150 C52 148 45 147 40 146 C42 133 45 120 47 108 Z'
	),
	...pair(
		'elbow',
		'M40 146 C45 147 52 148 57 150 C56 156 54 161 52 166 C47 165 41 163 36 162 C37 157 39 151 40 146 Z'
	),
	...pair(
		'forearm',
		'M36 162 C41 163 47 165 52 166 C49 180 45 193 40 205 C36 204 32 203 28 202 C29 189 32 175 36 162 Z'
	),
	...pair(
		'hand',
		'M28 202 C32 203 36 204 40 205 C41 210 44 213 47 218 C50 223 46 227 43 223 C41 221 40 220 39 219 C39 222 39 225 38 228 C33 226 26 225 21 225 C22 216 24 209 28 202 Z'
	),
	...pair(
		'fingers',
		'M21 225 C26 225 33 226 38 228 L35.5 245 C35 248 31.5 248 31.5 245 C31 251 27 251 27 247 C26.5 251 22.5 251 22.5 246 C22 248 18.5 247 18.5 243 C18.5 237 20 231 21 225 Z'
	),
];

const FINGER_LINES = ['M31.5 245 L33.5 230', 'M27 247 L29 229', 'M22.5 246 L25 229'];

export const BODY_VIEWS: BodyView[] = [
	{
		id: 'front',
		label: 'Vorne',
		shapes: [
			...SHARED_SHAPES,
			{
				id: 'neck',
				d: 'M88 59 C92 63 96 64 100 64 C104 64 108 63 112 59 C112 68 113 73 118 77 C108 82 92 82 82 77 C87 73 88 68 88 59 Z',
			},
			{
				id: 'face',
				d: 'M79 36 C82 28 88 24 100 24 C112 24 118 28 121 36 C121 48 115 64 100 64 C85 64 79 48 79 36 Z',
			},
			{
				id: 'head',
				d: 'M79 36 C76 18 86 6 100 6 C114 6 124 18 121 36 C118 28 112 24 100 24 C88 24 82 28 79 36 Z',
			},
			{ id: 'chest', d: TORSO },
			{
				id: 'abdomen',
				d: 'M69 142 C85 148 115 148 131 142 C130 155 130 165 133 178 C135 186 136 192 137 198 C124 204 110 212 100 220 C90 212 76 204 63 198 C64 192 65 186 67 178 C70 165 70 155 69 142 Z',
			},
			...pair(
				'thigh',
				'M63 198 C76 204 90 212 100 220 C99 242 96 262 93 282 C86 279 77 279 70 282 C64 258 60 225 63 198 Z'
			),
			...pair('knee', KNEE),
			...pair('shin', LOWER_LEG),
			...pair(
				'foot',
				'M76 366 C80 368 85 368 89 366 C90 374 92 380 91 386 C90 392 84 393 77 393 C70 393 64 392 65 387 C66 381 74 376 76 366 Z'
			),
		],
		details: [
			...mirrored([
				...FINGER_LINES,
				'M87 36 C89 34 93 34 95 36', // eyebrow
				'M88 41 C90 39 93 39 95 41 C93 42.5 90 42.5 88 41 Z', // eye
				'M96 85 C90 84 83 84 76 88', // collarbone
				'M96 119 C88 125 77 124 71 117', // chest muscle
				'M77 291 C80 288 85 288 88 291', // kneecap
				'M77 299 C80 302 85 302 88 299',
				'M70 393 L70.5 389', // toes
				'M75 393 L75.5 389',
				'M80 393 L80 389',
			]),
			'M100 42 C99 46 97 49 98 50 C99 51 101 51 102 50', // nose
			'M94 56 C98 58 102 58 106 56', // mouth
			'M100 92 L100 118', // sternum
			'M100 152 L100 174', // midline
			'M98.5 180 C99.5 182 100.5 182 101.5 180', // navel
		],
	},
	{
		id: 'back',
		label: 'Hinten',
		shapes: [
			...SHARED_SHAPES,
			{
				id: 'nape',
				d: 'M87 59 C96 62 104 62 113 59 C112 68 113 73 118 77 C108 82 92 82 82 77 C87 73 88 68 87 59 Z',
			},
			{
				id: 'back-of-head',
				d: 'M79 36 C76 18 86 6 100 6 C114 6 124 18 121 36 C121 46 118 54 113 59 C104 62 96 62 87 59 C82 54 79 46 79 36 Z',
			},
			{ id: 'upper-back', d: TORSO },
			{
				id: 'lower-back',
				d: 'M69 142 C85 148 115 148 131 142 C130 155 130 165 133 178 C122 183 78 183 67 178 C70 165 70 155 69 142 Z',
			},
			{
				id: 'buttocks',
				d: 'M67 178 C78 183 122 183 133 178 C137 190 138 200 138 212 C130 222 110 224 100 219 C90 224 70 222 62 212 C62 200 63 190 67 178 Z',
			},
			...pair(
				'thigh',
				'M62 212 C70 222 90 224 100 219 C99 242 96 262 93 282 C86 279 77 279 70 282 C65 262 61 235 62 212 Z'
			),
			...pair('knee-hollow', KNEE),
			...pair('calf', LOWER_LEG),
			...pair(
				'foot',
				'M76 366 C80 368 85 368 89 366 C91 376 92 384 90 390 C86 393 78 393 74 390 C71 384 74 376 76 366 Z'
			),
		],
		details: [
			...mirrored([
				...FINGER_LINES,
				'M91 97 C88 106 84 114 76 120', // shoulder blade
				'M44 155 C46 158 49 158 51 156', // elbow
				'M75 293 C79 296 86 296 90 293', // hollow of the knee
				'M82 316 C83 326 82 334 81 342', // calf muscle
				'M81 356 L81 366', // Achilles tendon
			]),
			'M88 50 C96 54 104 54 112 50', // hairline
			'M100 88 L100 140', // spine
			'M100 152 L100 174',
			'M100 188 L100 216',
		],
	},
];

/**
 * Maps the former ß spelling of a stored label to the current one. Stings logged
 * before the UI switched to Swiss spelling are stored as "Linker Fuß"/"Rechter Fuß".
 */
export function normalizeBodyLocation(label: string): string {
	return label.replaceAll('ß', 'ss');
}

/**
 * Maps raw body_location counts onto zone ids, keeping anything that matches no
 * zone label in a separate list. body_location is free text on the write paths,
 * so an exact label match is not guaranteed.
 *
 * @returns perZone - counts keyed by zone **id** (zones with no stings are absent)
 * @returns unmatched - counts whose label matched no zone, descending by count
 */
export function splitCountsByZone(byLocation: { label: string; count: number }[]): {
	perZone: Map<string, number>;
	unmatched: { label: string; count: number }[];
} {
	const idByLabel = new Map(BODY_ZONES.map((z) => [z.label, z.id]));
	const perZone = new Map<string, number>();
	const unmatched: { label: string; count: number }[] = [];

	for (const entry of byLocation) {
		const id = idByLabel.get(entry.label);
		if (id === undefined) {
			unmatched.push(entry);
		} else {
			perZone.set(id, (perZone.get(id) ?? 0) + entry.count);
		}
	}

	unmatched.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
	return { perZone, unmatched };
}
