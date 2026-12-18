import { error, json } from '@sveltejs/kit';
import { isShareLink } from '#lib/embed.js';
import { resolveShare } from '#lib/server/media-preview.js';

// URL asli dari link share pendek (vt.tiktok.com, threads.com/share, facebook.com/share, …): { state, url }
export async function GET({ url, setHeaders }) {
	const u = url.searchParams.get('u') ?? '';
	if (!isShareLink(u)) error(400, 'Bukan link share');
	const { state, url: resolved } = await resolveShare(u);
	setHeaders({ 'cache-control': `private, max-age=${state === 'error' ? 60 : 86400}` });
	return json({ state, url: resolved ?? null });
}
