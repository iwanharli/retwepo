import { error } from '@sveltejs/kit';
import { getRecap, getRecapEdits, getRecapContext } from '#lib/server/recaps.js';
import { screenshotInfo } from '#lib/server/uploads.js';

export async function load({ params, locals }) {
	const r = await getRecap(params.id, { userId: locals.user.id });
	if (!r) error(404, 'Rekap tidak ditemukan');
	const [history, ctx, shot] = await Promise.all([getRecapEdits(r.id), getRecapContext(r, { dups: false }), screenshotInfo(r.screenshotPath)]);
	return { r, history, ctx: { ...ctx, shot } };
}
