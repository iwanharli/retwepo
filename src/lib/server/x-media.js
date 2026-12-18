// Postingan X (teks, penulis, foto & video asli) dari api.fxtwitter.com, di-cache di memori proses.

const TTL = 6 * 3600000;
const TTL_FAIL = 10 * 60000;
const MAX = 1000;
/** @type {Map<string, { at: number, ok: boolean, data: any }>} */
const cache = new Map();

const https = (v) => (typeof v === 'string' && /^https:\/\//i.test(v) ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const items = (media) =>
	(media?.all ?? []).flatMap((m) => {
		const src = https(m?.url);
		if (!src) return [];
		const kind = m.type === 'photo' ? 'image' : 'video';
		return [
			{
				kind,
				src,
				poster: kind === 'video' ? https(m.thumbnail_url) : null,
				width: num(m.width),
				height: num(m.height)
			}
		];
	});

const author = (a) => ({
	name: typeof a?.name === 'string' ? a.name : null,
	handle: typeof a?.screen_name === 'string' ? a.screen_name : null,
	avatar: https(a?.avatar_url)?.replace(/_normal\.|_200x200\./, '_400x400.') ?? null
});

/** Balasan fxtwitter → { text, author, items, stats, quote } atau null bila tidak ada tweet */
export function fromFxTwitter(body) {
	const t = body?.tweet;
	if (!t) return null;
	const q = t.quote;
	return {
		text: typeof t.text === 'string' ? t.text : '',
		author: author(t.author),
		createdAt: num(t.created_timestamp) ? t.created_timestamp * 1000 : null,
		stats: {
			replies: num(t.replies),
			retweets: num(t.retweets),
			likes: num(t.likes),
			views: num(t.views)
		},
		replyingTo: typeof t.replying_to === 'string' ? t.replying_to : null,
		items: items(t.media),
		quote: q
			? {
					text: typeof q.text === 'string' ? q.text : '',
					author: author(q.author),
					items: items(q.media),
					url: https(q.url)
				}
			: null
	};
}

/** Tweet berdasarkan ID: { ok, data } — ok=false bila tidak ditemukan / layanan gagal */
export async function xPost(id) {
	const hit = cache.get(id);
	if (hit && Date.now() - hit.at < (hit.ok ? TTL : TTL_FAIL)) return hit;
	let entry;
	try {
		const res = await fetch(`https://api.fxtwitter.com/status/${id}`, {
			headers: { 'user-agent': 'retwepo-link-preview' },
			signal: AbortSignal.timeout(8000)
		});
		const data = res.ok ? fromFxTwitter(await res.json()) : null;
		entry = { at: Date.now(), ok: Boolean(data), data };
	} catch {
		entry = { at: Date.now(), ok: false, data: null };
	}
	if (cache.size >= MAX) cache.delete(cache.keys().next().value);
	cache.set(id, entry);
	return entry;
}
