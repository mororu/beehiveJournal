// src/routes/settings/containers/new/+page.server.ts

import { fail, redirect } from '@sveltejs/kit';
import { createContainerSize } from '#lib/server/db/queries/containerSizes.js';
import type { Actions } from './$types.js';

const MAX_NAME_LEN = 60;
const MIN_SIZE_G = 1;
const MAX_SIZE_G = 5000;

export const actions: Actions = {
	default: async ({ request }) => {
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

		// Variable-weight containers (Wabenhonig) have no fixed size — the weight
		// is entered per sale instead.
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

		createContainerSize({ name, sizeG, isVariableWeight });
		redirect(302, '/settings/containers');
	},
};
