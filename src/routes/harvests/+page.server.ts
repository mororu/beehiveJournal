// src/routes/harvests/+page.server.ts

import { error, fail, redirect } from '@sveltejs/kit';
import {
	getHarvestEntries,
	getHarvestById,
	deleteHarvestEntry,
} from '#lib/server/db/queries/honeyHarvests.js';
import { countSalesForHarvest } from '#lib/server/db/queries/honeySales.js';
import type { Actions, PageServerLoad } from './$types.js';

export const load: PageServerLoad = () => {
	return { harvests: getHarvestEntries() };
};

export const actions: Actions = {
	delete: async ({ request }) => {
		const data = await request.formData();
		const idRaw = data.get('harvestId') as string | null;
		const id = idRaw ? parseInt(idRaw, 10) : NaN;

		if (isNaN(id)) error(400, 'Ungültige Ernte-ID');

		const harvest = getHarvestById(id);
		if (!harvest) error(404, 'Ernte nicht gefunden');

		// honey_sales.harvest_id is ON DELETE RESTRICT: deleting would fail with a 500.
		const salesCount = countSalesForHarvest(id);
		if (salesCount > 0) {
			const sales =
				salesCount === 1 ? '1 Verkauf erfasst ist' : `${salesCount} Verkäufe erfasst sind`;
			return fail(409, {
				error: `Diese Ernte kann nicht gelöscht werden, weil zum Los ${harvest.lot} bereits ${sales}. Löschen Sie zuerst die Verkäufe dieses Loses.`,
			});
		}

		deleteHarvestEntry(id);

		redirect(302, '/harvests');
	},
};
