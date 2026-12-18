// Pratinjau postingan asli untuk detail rekap, di-cache di memori proses:
// X → teks, penulis, foto & video (+ post induk bila membalas) dari api.fxtwitter.com; YouTube → status video lewat oEmbed;
// link share pendek (vt.tiktok.com, threads.com/share, facebook.com/share, …) → URL aslinya.
// state: ok | notfound (dihapus / tidak ada) | blocked (privat / embed dimatikan) | error (layanan gagal)

const TTL = 6 * 3600000;
const TTL_FAIL = 10 * 60000;
const MAX = 1000;
/** @type {Map<string, { at: number, state: string, data?: any }>} */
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

/** Balasan fxtwitter → { text, author, items, stats, replyingTo, replyingToStatus, quote } atau null bila tidak ada tweet */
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
		replyingToStatus: /^\d+$/.test(t.replying_to_status ?? '') ? t.replying_to_status : null,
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

async function cached(key, load, failTtl = TTL_FAIL) {
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < (hit.state === 'error' ? failTtl : TTL)) return hit;
	let entry;
	try {
		entry = { at: Date.now(), ...(await load()) };
	} catch {
		entry = { at: Date.now(), state: 'error' };
	}
	if (cache.size >= MAX) cache.delete(cache.keys().next().value);
	cache.set(key, entry);
	return entry;
}

const get = (url, agent = 'retwepo-link-preview') => fetch(url, { headers: { 'user-agent': agent }, redirect: 'manual', signal: AbortSignal.timeout(8000) });

export async function tweet(id) {
	const res = await get(`https://api.fxtwitter.com/status/${id}`);
	if (res.status === 404) return { state: 'notfound' };
	if (res.status === 401 || res.status === 403) return { state: 'blocked' };
	const data = res.ok ? fromFxTwitter(await res.json()) : null;
	return data ? { state: 'ok', data } : { state: 'error' };
}

/** Tweet berdasarkan ID: { state, data } — data.parent = post yang dibalas (bila ada & masih bisa dibaca) */
export const xPost = (id) =>
	cached(`x:${id}`, async () => {
		const main = await tweet(id);
		if (main.data?.replyingToStatus) main.data.parent = (await tweet(main.data.replyingToStatus).catch(() => null))?.data ?? null;
		return main;
	});

/** Video YouTube bisa diputar di embed? { state } */
export const youtubeState = (id) =>
	cached(`yt:${id}`, async () => {
		const res = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
		return { state: res.ok ? 'ok' : res.status === 400 || res.status === 404 ? 'notfound' : res.status === 401 || res.status === 403 ? 'blocked' : 'error' };
	});

// link share hanya diikuti di dalam domain platform (bukan pengalihan ke situs lain)
const PLATFORM_HOST = /(^|\.)(tiktok\.com|threads\.com|threads\.net|facebook\.com|fb\.watch|fb\.me|instagram\.com)$/i;

/** URL asli dari link share pendek: { state, url } */
export const resolveShare = (url) =>
	cached(`share:${url}`, async () => {
		let at = new URL(url);
		for (let hop = 0; hop < 5; hop++) {
			if (at.protocol !== 'https:' || !PLATFORM_HOST.test(at.hostname)) return { state: 'notfound' };
			// crawler pratinjau link langsung diberi pengalihan ke postingan aslinya
			const res = await get(at.href, 'facebookexternalhit/1.1');
			const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
			// tanpa pengalihan di langkah pertama: 404/410 = link mati; selain itu platform sedang membatasi → coba lagi nanti
			if (!next) return hop ? { state: 'ok', url: at.href } : { state: res.status === 404 || res.status === 410 ? 'notfound' : 'error' };
			const to = new URL(next, at);
			// halaman login bukan tujuan: alamat sebelumnya sudah postingan aslinya; di langkah pertama berarti platform membatasi
			if (/\/login\b/i.test(to.pathname)) return hop ? { state: 'ok', url: at.href } : { state: 'error' };
			at = to;
		}
		return { state: 'notfound' };
	}, 60000);
