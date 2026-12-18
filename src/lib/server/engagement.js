// Pengambilan engagement berkala: X lewat fxtwitter, YouTube lewat Data API v3, Instagram & Threads lewat embed resmi,
// TikTok & Facebook lewat halaman postingan publik (semuanya tanpa login). Jadwal & pembaca halaman: engagement-core.js.
import { sql } from 'drizzle-orm';
import { YOUTUBE_API_KEY } from '$app/env/private';
import { db } from './db/index.js';
import { recapMetrics } from './recaps.js';
import { tweet, resolveShare } from './media-preview.js';
import { ENGAGEMENT_PLATFORMS } from '#lib/constants.js';
import { engagementTarget, nextFetchAt, xStats, xGoneReason, cleanCaption, youtubeVideos, tiktokPage, instagramPage, threadsPage, facebookPage, extraStats, mergeStats, STOP_AFTER_DAYS } from './engagement-core.js';

const BATCH = 300; // rekap X / YouTube per putaran job
const PAGE_BATCH = 150; // rekap per platform yang dibaca dari halaman publik
const PAGE_GAP = 1500; // jeda antar-rekap (ms)
// Threads membatasi alamat IP server (HTTP 429) bila dibaca secepat platform lain: lebih sedikit & lebih pelan
const PAGE_LIMITS = { threads: { batch: 40, gap: 6000 } };
const PAUSE = 2 * 3600000; // platform yang menjawab 429 tidak dibaca sama sekali selama ini
/** @type {Record<string, number>} platform → waktu boleh dibaca lagi (memori proses) */
const pausedUntil = {};
const PAGE_READERS = { tiktok: tiktokPage, instagram: instagramPage, threads: threadsPage, facebook: facebookPage };
const MAX_ERRORS = 5; // gagal beruntun → platform sedang membatasi, hentikan sampai putaran berikutnya
const LOCK = 7313001; // pg advisory lock: satu putaran sekaligus walau ada beberapa proses
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const platforms = () => ENGAGEMENT_PLATFORMS.filter((p) => (p !== 'youtube' || YOUTUBE_API_KEY) && !(pausedUntil[p] > Date.now()));

/** Rekap yang jatuh tempo: belum pernah diambil, URL-nya berubah, atau next_at sudah lewat */
function due(list, limit, id = null) {
	return db.execute(sql`
		SELECT r.id, r.url, r.posted_at AS "postedAt", a.platform, coalesce(e.fails, 0)::int AS fails,
			CASE WHEN e.url = r.url THEN e.post_url END AS "postUrl"
		FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
		LEFT JOIN recap_engagement e ON e.recap_id = r.id
		WHERE r.url IS NOT NULL AND a.platform::text IN ${list}
			${id ? sql`AND r.id = ${id}` : sql`AND r.posted_at > now() - make_interval(days => ${STOP_AFTER_DAYS})
			AND (e.recap_id IS NULL OR e.url <> r.url OR e.next_at <= now())`}
		ORDER BY e.next_at NULLS FIRST, r.posted_at DESC LIMIT ${limit}`);
}

/** Simpan hasil satu rekap. res: { state, stats?, reason?, caption? }. ok/notfound/nopost → jadwal normal; selain itu → jadwal mundur */
async function save(r, res) {
	const good = ['ok', 'notfound', 'nopost'].includes(res.state);
	const fails = good ? 0 : r.fails + 1;
	const next = nextFetchAt(r.postedAt, new Date(), fails, r.platform in PAGE_READERS)?.toISOString() ?? null;
	const s = res.stats ?? {};
	// URL rekap diedit, atau ternyata bukan postingan: angka & riwayat lama dibuang
	const stale = await db.execute(sql`DELETE FROM recap_engagement WHERE recap_id = ${r.id} AND (url <> ${r.url} OR ${res.state === 'nopost'}) RETURNING 1`);
	if (stale.length) await db.execute(sql`DELETE FROM recap_metrics WHERE recap_id = ${r.id}`);
	await db.execute(sql`
		INSERT INTO recap_engagement (recap_id, url, post_url, state, reason, caption, views, likes, reposts, replies, fetched_at, next_at, fails)
		VALUES (${r.id}, ${r.url}, ${r.postUrl ?? null}, ${res.state}, ${res.reason ?? null}, ${res.caption ?? null}, ${s.views ?? null}, ${s.likes ?? null}, ${s.reposts ?? null}, ${s.replies ?? null}, now(), ${next}::timestamptz, ${fails})
		ON CONFLICT (recap_id) DO UPDATE SET
			next_at = EXCLUDED.next_at, fails = EXCLUDED.fails, post_url = EXCLUDED.post_url
			${good ? sql`, state = EXCLUDED.state, fetched_at = now(),
				-- keterangan platform kadang gagal diambil: alasan terakhir dipertahankan selama postingan masih hilang
				reason = CASE WHEN EXCLUDED.state = 'notfound' THEN coalesce(EXCLUDED.reason, recap_engagement.reason) END,
				caption = coalesce(EXCLUDED.caption, recap_engagement.caption),
				views = coalesce(EXCLUDED.views, recap_engagement.views), likes = coalesce(EXCLUDED.likes, recap_engagement.likes),
				reposts = coalesce(EXCLUDED.reposts, recap_engagement.reposts), replies = coalesce(EXCLUDED.replies, recap_engagement.replies)` : sql``}`);
	if (res.state === 'ok')
		await db.execute(sql`INSERT INTO recap_metrics (recap_id, views, likes, reposts, replies)
			VALUES (${r.id}, ${s.views ?? null}, ${s.likes ?? null}, ${s.reposts ?? null}, ${s.replies ?? null})`);
}

async function fetchX(id) {
	const res = await tweet(id).catch(() => ({ state: 'error' }));
	if (res.state === 'ok') return { state: 'ok', stats: xStats(res.data.stats), caption: cleanCaption(res.data.text) };
	if (res.state !== 'notfound') return { state: res.state };
	const reason = await fetch(`https://publish.x.com/oembed?omit_script=1&url=${encodeURIComponent(`https://x.com/i/status/${id}`)}`, { headers: { 'user-agent': 'retwepo-link-preview' }, signal: AbortSignal.timeout(8000) })
		.then(async (r) => xGoneReason(r.status, await r.text()))
		.catch(() => null);
	// X bilang masih ada padahal fxtwitter tidak menemukannya: coba lagi nanti, jangan dicap hilang
	return reason === 'alive' ? { state: 'error' } : { state: 'notfound', reason };
}

/** Instagram, Threads, TikTok. Link share diurai sekali lalu disimpan (r.postUrl) */
async function fetchPage(r) {
	let t = engagementTarget(r.platform, r.postUrl ?? r.url);
	if (t?.kind === 'share') {
		const s = await resolveShare(r.url);
		if (s.state !== 'ok') return { state: s.state };
		t = engagementTarget(r.platform, s.url);
		r.postUrl = s.url;
	}
	if (t?.kind !== 'page') return { state: 'nopost' };
	const open = (url) => fetch(url, { headers: { 'user-agent': 'retwepo-link-preview', accept: 'text/html', 'accept-language': 'en-US,en' }, signal: AbortSignal.timeout(15000) });
	let out;
	try {
		const res = await open(t.url);
		if (res.status === 404 || res.status === 410) return { state: 'notfound' };
		if (res.status === 429) return { state: 'error', limited: true };
		out = res.ok ? PAGE_READERS[r.platform](await res.text()) : { state: 'error' };
	} catch {
		return { state: 'error' };
	}
	// halaman postingan hanya dibuka bila masih ada angka yang kurang; gagal di sini tidak membatalkan hasil embed
	const missing = r.platform === 'threads' ? out.state === 'ok' : out.state === 'blocked' || (out.state === 'ok' && out.stats.replies === null);
	if (!t.post || !missing) return out;
	try {
		await sleep(500);
		const res = await open(t.post);
		if (res.status === 429) return { ...out, limited: true };
		return res.ok ? mergeStats(out, extraStats(r.platform, await res.text())) : out;
	} catch {
		return out;
	}
}

/** YouTube per 50 ID: Map id → { state, stats, caption } */
async function fetchYoutube(ids) {
	const out = new Map();
	for (let i = 0; i < ids.length; i += 50) {
		const part = ids.slice(i, i + 50);
		let found = null;
		try {
			const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${part.join(',')}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`, { signal: AbortSignal.timeout(10000) });
			if (res.ok) found = youtubeVideos(await res.json());
		} catch {}
		for (const id of part) out.set(id, !found ? { state: 'error' } : found.has(id) ? { state: 'ok', ...found.get(id) } : { state: 'notfound' });
	}
	return out;
}

/** Ambil & simpan engagement rekap-rekap ini. Hasil: jumlah per state */
async function fetchAll(rows) {
	const count = { ok: 0, notfound: 0, nopost: 0, failed: 0 };
	const tally = (st) => count[st in count ? st : 'failed']++;
	// satu jalur per platform, satu permintaan sekaligus dengan jeda
	const pages = Object.keys(PAGE_READERS).map(async (platform) => {
		let errors = 0;
		for (const r of rows.filter((x) => x.platform === platform)) {
			const res = await fetchPage(r);
			await save(r, res);
			tally(res.state);
			if (res.limited) {
				pausedUntil[platform] = Date.now() + PAUSE;
				console.warn(`[engagement] ${platform}: dibatasi platform (429), berhenti ${PAUSE / 3600000} jam`);
				break;
			}
			errors = res.state === 'error' ? errors + 1 : 0;
			if (errors >= MAX_ERRORS) {
				console.warn(`[engagement] ${platform}: ${errors} gagal beruntun, dilanjutkan putaran berikutnya`);
				break;
			}
			await sleep(PAGE_LIMITS[platform]?.gap ?? PAGE_GAP);
		}
	});

	const items = rows.filter((r) => !(r.platform in PAGE_READERS)).map((r) => ({ r, t: engagementTarget(r.platform, r.url) }));

	// URL yang tidak bisa dibaca (mis. profil, bukan postingan): dicatat nopost agar tidak dicoba terus
	for (const { r } of items.filter((x) => !x.t)) await save(r, { state: 'nopost' }), tally('nopost');

	const yt = items.filter((x) => x.t?.kind === 'youtube');
	if (yt.length) {
		const res = await fetchYoutube([...new Set(yt.map((x) => x.t.id))]);
		for (const { r, t } of yt) await save(r, res.get(t.id)), tally(res.get(t.id).state);
	}

	// X: dua permintaan sekaligus, jeda kecil agar tidak membanjiri fxtwitter
	const xs = items.filter((x) => x.t?.kind === 'x');
	const worker = async () => {
		for (let x; (x = xs.shift()); ) {
			const res = await fetchX(x.t.id);
			await save(x.r, res);
			tally(res.state);
			await sleep(400);
		}
	};
	await Promise.all([worker(), worker(), ...pages]);
	return count;
}

/** Satu putaran job. null bila putaran lain masih berjalan */
export async function runEngagement() {
	const conn = await globalThis.__retwepoPg.reserve();
	try {
		const [{ ok }] = await conn`SELECT pg_try_advisory_lock(${LOCK}) AS ok`;
		if (!ok) return null;
		try {
			// batas per platform, supaya antrean satu platform tidak menahan yang lain
			const lists = await Promise.all(platforms().map((p) => due([p], p in PAGE_READERS ? (PAGE_LIMITS[p]?.batch ?? PAGE_BATCH) : BATCH)));
			return await fetchAll(lists.flatMap((l) => [...l]));
		} finally {
			await conn`SELECT pg_advisory_unlock(${LOCK})`;
		}
	} finally {
		conn.release();
	}
}

/** Ambil ulang engagement satu rekap sekarang (tombol admin), di luar jadwal */
export async function refreshEngagement(id) {
	const rows = [...(await due(platforms(), 1, id))];
	if (!rows.length) return null;
	await fetchAll(rows);
	return getEngagement(id);
}

/** Engagement terakhir + riwayat (untuk grafik) satu rekap */
export async function getEngagement(id) {
	const [[latest], history] = await Promise.all([
		db.execute(sql`SELECT state AS "engState", reason AS "engReason", views, likes, reposts, replies, fetched_at AS "engAt" FROM recap_engagement WHERE recap_id = ${id}`),
		recapMetrics(id)
	]);
	return { latest: latest ?? null, history };
}
