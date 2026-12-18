import { error, json } from '@sveltejs/kit';
import { xPost } from '#lib/server/x-media.js';

// Media asli postingan X untuk detail rekap (lewat fxtwitter, di-cache di server)
export async function GET({ params, setHeaders }) {
	if (!/^\d{1,25}$/.test(params.id)) error(400, 'ID tidak valid');
	const { ok, data } = await xPost(params.id);
	setHeaders({ 'cache-control': `private, max-age=${ok ? 3600 : 300}` });
	return json({ ok, post: data });
}
