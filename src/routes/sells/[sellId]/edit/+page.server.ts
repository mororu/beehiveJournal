// src/routes/sells/[sellId]/edit/+page.server.ts

import { error, fail, redirect } from '@sveltejs/kit';
import { getContainerSizes } from '#lib/server/db/queries/containerSizes.js';
import { getHarvestEntriesWithRemaining } from '#lib/server/db/queries/honeyHarvests.js';
import { getHoneySaleById, updateHoneySale } from '#lib/server/db/queries/honeySales.js';
import { fromDateInput } from '#lib/client/utils/date.js';
import type { Actions, PageServerLoad } from './$types.js';

const MAX_CUSTOMER_LEN = 200;
const MAX_NOTES_LEN = 2000;
const MIN_AMOUNT = 1;
const MAX_AMOUNT = 10000;
const MIN_WEIGHT_G = 1;
const MAX_WEIGHT_G = 100000;
const MIN_SOLD_AT = Math.floor(new Date(2000, 0, 1, 12).getTime() / 1000);

type Raw = {
	harvestIdRaw: string;
	containerSizeIdRaw: string;
	soldAtRaw: string;
	amountRaw: string;
	weightGRaw: string;
	deductFromHarvest: boolean;
	customerName: string;
	priceChfRaw: string;
	isGift: boolean;
	notes: string;
};

function failWith(raw: Raw, message: string) {
	return fail(400, { error: message, ...raw });
}

export const load: PageServerLoad = ({ params }) => {
	const id = parseInt(params.sellId, 10);
	if (isNaN(id)) error(404, 'Verkauf nicht gefunden');
	const sale = getHoneySaleById(id);
	if (!sale) error(404, 'Verkauf nicht gefunden');
	return {
		sale,
		harvests: getHarvestEntriesWithRemaining(),
		containers: getContainerSizes(),
	};
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const id = parseInt(params.sellId, 10);
		if (isNaN(id)) error(400, 'Ungültige Verkaufs-ID');
		const existing = getHoneySaleById(id);
		if (!existing) error(404, 'Verkauf nicht gefunden');

		const data = await request.formData();
		const isGift = data.get('isGift') === 'on';

		const raw: Raw = {
			harvestIdRaw: ((data.get('harvestId') as string | null) ?? '').trim(),
			containerSizeIdRaw: ((data.get('containerSizeId') as string | null) ?? '').trim(),
			soldAtRaw: ((data.get('soldAt') as string | null) ?? '').trim(),
			amountRaw: ((data.get('amount') as string | null) ?? '').trim(),
			weightGRaw: ((data.get('weightG') as string | null) ?? '').trim(),
			// The checkbox is only rendered (next to weightG) for Wabenhonig; keep the
			// default "checked" when it was not on the page, so a failed re-render
			// after switching container does not silently untick it.
			deductFromHarvest: data.has('weightG') ? data.get('deductFromHarvest') === 'on' : true,
			customerName: ((data.get('customerName') as string | null) ?? '').trim(),
			priceChfRaw: ((data.get('priceChf') as string | null) ?? '').trim(),
			isGift,
			notes: ((data.get('notes') as string | null) ?? '').trim(),
		};

		const harvestId = parseInt(raw.harvestIdRaw, 10);
		if (!Number.isFinite(harvestId) || harvestId <= 0) {
			return failWith(raw, 'Los ist erforderlich');
		}
		const containerSizeId = parseInt(raw.containerSizeIdRaw, 10);
		if (!Number.isFinite(containerSizeId) || containerSizeId <= 0) {
			return failWith(raw, 'Behältergrösse ist erforderlich');
		}

		// Defence in depth — verify harvest + container exist before other
		// field-level checks (see sells/new for rationale).
		if (!getHarvestEntriesWithRemaining().some((h) => h.id === harvestId)) {
			return failWith(raw, 'Los existiert nicht');
		}
		const container = getContainerSizes().find((c) => c.id === containerSizeId);
		if (!container) {
			return failWith(raw, 'Behältergrösse existiert nicht');
		}

		if (!raw.soldAtRaw) {
			return failWith(raw, 'Verkaufsdatum ist erforderlich');
		}
		const soldAt = fromDateInput(raw.soldAtRaw);
		if (!Number.isFinite(soldAt)) {
			return failWith(raw, 'Ungültiges Verkaufsdatum');
		}
		const maxSoldAt = Math.floor(Date.now() / 1000) + 24 * 3600;
		if (soldAt < MIN_SOLD_AT || soldAt > maxSoldAt) {
			return failWith(raw, 'Verkaufsdatum liegt ausserhalb des zulässigen Bereichs');
		}

		const amount = parseInt(raw.amountRaw, 10);
		if (!Number.isFinite(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
			return failWith(raw, `Anzahl muss zwischen ${MIN_AMOUNT} und ${MAX_AMOUNT} liegen`);
		}

		// Variable-weight containers (Wabenhonig) need the actual total weight;
		// for fixed sizes it is derived from amount × size and never stored.
		let weightG: number | null = null;
		if (container.isVariableWeight) {
			if (!raw.weightGRaw) {
				return failWith(raw, 'Gewicht ist erforderlich');
			}
			const parsed = Number(raw.weightGRaw);
			if (!Number.isInteger(parsed) || parsed < MIN_WEIGHT_G || parsed > MAX_WEIGHT_G) {
				return failWith(
					raw,
					`Gewicht muss eine ganze Zahl zwischen ${MIN_WEIGHT_G} und ${MAX_WEIGHT_G} g sein`
				);
			}
			weightG = parsed;
		}
		// Only Wabenhonig may skip the harvest deduction (its weight includes wax);
		// fixed-size containers always reduce the lot's remaining amount.
		const deductFromHarvest = container.isVariableWeight ? raw.deductFromHarvest : true;

		if (!raw.customerName) {
			return failWith(raw, 'Kundenname ist erforderlich');
		}
		if (raw.customerName.length > MAX_CUSTOMER_LEN) {
			return failWith(raw, `Kundenname darf höchstens ${MAX_CUSTOMER_LEN} Zeichen enthalten`);
		}

		let notes: string | null = null;
		if (raw.notes) {
			if (raw.notes.length > MAX_NOTES_LEN) {
				return failWith(raw, `Notizen dürfen höchstens ${MAX_NOTES_LEN} Zeichen enthalten`);
			}
			notes = raw.notes;
		}

		let priceChf: number | null = null;
		if (!isGift) {
			const normalised = raw.priceChfRaw.replace(',', '.');
			if (normalised === '') {
				return failWith(raw, 'Preis ist erforderlich (oder Geschenk auswählen)');
			}
			const parsed = parseFloat(normalised);
			if (!Number.isFinite(parsed) || parsed < 0) {
				return failWith(raw, 'Preis muss 0 oder grösser sein');
			}
			priceChf = Math.round(parsed * 100) / 100;
		}

		updateHoneySale(id, {
			harvestId,
			containerSizeId,
			soldAt,
			amount,
			weightG,
			deductFromHarvest,
			customerName: raw.customerName,
			isGift,
			priceChf,
			notes,
		});
		redirect(302, '/sells');
	},
};
