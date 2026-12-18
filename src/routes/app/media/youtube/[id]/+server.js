import { error, json } from '@sveltejs/kit';
import { youtubeState } from '#lib/server/media-preview.js';

// Status video YouTube (oEmbed, di-cache di server): { state } — ok | notfound | blocked | error
export async function GET({ params, setHeaders }) {
	if (!/^[\w-]{11}$/.test(params.id)) error(400, 'ID tidak valid');
	const { state } = await youtubeState(params.id);
	setHeaders({ 'cache-control': `private, max-age=${state === 'error' ? 60 : 3600}` });
	return json({ state });
}
