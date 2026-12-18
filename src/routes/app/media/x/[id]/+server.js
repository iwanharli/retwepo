import { error, json } from '@sveltejs/kit';
import { xPost } from '#lib/server/media-preview.js';

// Postingan X asli untuk detail rekap (lewat fxtwitter, di-cache di server): { state, post }
export async function GET({ params, setHeaders }) {
	if (!/^\d{1,25}$/.test(params.id)) error(400, 'ID tidak valid');
	const { state, data } = await xPost(params.id);
	setHeaders({ 'cache-control': `private, max-age=${state === 'error' ? 60 : 3600}` });
	return json({ state, post: data ?? null });
}
