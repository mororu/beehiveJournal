// src/routes/settings/containers/[containerId]/edit/+page.server.ts

import { error, fail, redirect } from '@sveltejs/kit';
import {
	getContainerSizeById,
	isContainerSizeReferenced,
	updateContainerSize,
} from '#lib/server/db/queries/containerSizes.js';
import type { Actions, PageServerLoad } from './$types.js';

const MAX_NAME_LEN = 60;
const MIN_SIZE_G = 1;
const MAX_SIZE_G = 5000;

export const load: PageServerLoad = ({ params }) => {
	const id = parseInt(params.containerId, 10);
	if (isNaN(id)) error(404, 'Behältergrösse nicht gefunden');
	const container = getContainerSizeById(id);
	if (!container) error(404, 'Behältergrösse nicht gefunden');
	return { container, isReferenced: isContainerSizeReferenced(id) };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const id = parseInt(params.containerId, 10);
		if (isNaN(id)) error(400, 'Ungültige Behältergrössen-ID');
		const existing = getContainerSizeById(id);
		if (!existing) error(404, 'Behältergrösse nicht gefunden');

		const data = await request.formData();
		const name = ((data.get('name') as string | null) ?? '').trim();
		const sizeGRaw = ((data.get('sizeG') as string | null) ?? '').trim();
		const isVariableWeight = data.get('isVariableWeight') === 'on';

		if (!name) {
			return fail(400, { error: 'Name ist erforderlich', name, sizeGRaw, isVariableWeight });
		}
		if (name.length > MAX_NAME_LEN) {
			return fail(400, {
				error: `Name darf höchstens ${MAX_NAME_LEN} Zeichen enthalten`,
				name,
				sizeGRaw,
				isVariableWeight,
			});
		}

		// The flag decides how a sale's grams are counted (weight_g vs. amount × size),
		// so it is locked once sales reference this container.
		if (isVariableWeight !== existing.isVariableWeight && isContainerSizeReferenced(id)) {
			return fail(400, {
				error:
					'Variables Gewicht kann nicht geändert werden, solange Verkäufe diesen Behälter verwenden.',
				name,
				sizeGRaw,
				isVariableWeight,
			});
		}

		let sizeG = 0;
		if (!isVariableWeight) {
			sizeG = parseInt(sizeGRaw, 10);
			if (!Number.isFinite(sizeG) || sizeG < MIN_SIZE_G || sizeG > MAX_SIZE_G) {
				return fail(400, {
					error: `Grösse muss zwischen ${MIN_SIZE_G} und ${MAX_SIZE_G} g liegen`,
					name,
					sizeGRaw,
					isVariableWeight,
				});
			}
		}

		updateContainerSize(id, { name, sizeG, isVariableWeight });
		redirect(302, '/settings/containers');
	},
};
