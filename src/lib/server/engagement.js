// Pengambilan engagement berkala (X lewat fxtwitter, YouTube lewat Data API v3). Jadwal: engagement-core.js.
import { sql } from 'drizzle-orm';
import { YOUTUBE_API_KEY } from '$app/env/private';
import { db } from './db/index.js';
import { recapMetrics } from './recaps.js';
import { tweet } from './media-preview.js';
import { engagementTarget, nextFetchAt, xStats, youtubeStats, STOP_AFTER_DAYS } from './engagement-core.js';

const BATCH = 300; // rekap per putaran job
const LOCK = 7313001; // pg advisory lock: satu putaran sekaligus walau ada beberapa proses
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const platforms = () => (YOUTUBE_API_KEY ? ['twitter', 'youtube'] : ['twitter']);

/** Rekap yang jatuh tempo: belum pernah diambil, URL-nya berubah, atau next_at sudah lewat */
function due(limit, id = null) {
	return db.execute(sql`
		SELECT r.id, r.url, r.posted_at AS "postedAt", a.platform, coalesce(e.fails, 0)::int AS fails
		FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
		LEFT JOIN recap_engagement e ON e.recap_id = r.id
		WHERE r.url IS NOT NULL AND a.platform IN ${sql.raw(`('${platforms().join("','")}')`)}
			${id ? sql`AND r.id = ${id}` : sql`AND r.posted_at > now() - make_interval(days => ${STOP_AFTER_DAYS})
			AND (e.recap_id IS NULL OR e.url <> r.url OR e.next_at <= now())`}
		ORDER BY e.next_at NULLS FIRST, r.posted_at DESC LIMIT ${limit}`);
}

/** Simpan hasil satu rekap. res: { state, stats? }. ok/notfound → jadwal normal; selain itu → jadwal mundur */
async function save(r, res) {
	const good = res.state === 'ok' || res.state === 'notfound';
	const fails = good ? 0 : r.fails + 1;
	const next = nextFetchAt(r.postedAt, new Date(), fails)?.toISOString() ?? null;
	const s = res.stats ?? {};
	await db.execute(sql`
		INSERT INTO recap_engagement (recap_id, url, state, views, likes, reposts, replies, fetched_at, next_at, fails)
		VALUES (${r.id}, ${r.url}, ${res.state}, ${s.views ?? null}, ${s.likes ?? null}, ${s.reposts ?? null}, ${s.replies ?? null}, now(), ${next}::timestamptz, ${fails})
		ON CONFLICT (recap_id) DO UPDATE SET
			next_at = EXCLUDED.next_at, fails = EXCLUDED.fails
			${good ? sql`, url = EXCLUDED.url, state = EXCLUDED.state, fetched_at = now(),
				views = coalesce(EXCLUDED.views, recap_engagement.views), likes = coalesce(EXCLUDED.likes, recap_engagement.likes),
				reposts = coalesce(EXCLUDED.reposts, recap_engagement.reposts), replies = coalesce(EXCLUDED.replies, recap_engagement.replies)` : sql``}`);
	if (res.state === 'ok')
		await db.execute(sql`INSERT INTO recap_metrics (recap_id, views, likes, reposts, replies)
			VALUES (${r.id}, ${s.views ?? null}, ${s.likes ?? null}, ${s.reposts ?? null}, ${s.replies ?? null})`);
}

async function fetchX(id) {
	const res = await tweet(id).catch(() => ({ state: 'error' }));
	return res.state === 'ok' ? { state: 'ok', stats: xStats(res.data.stats) } : { state: res.state };
}

/** YouTube per 50 ID: Map id → { state, stats } */
async function fetchYoutube(ids) {
	const out = new Map();
	for (let i = 0; i < ids.length; i += 50) {
		const part = ids.slice(i, i + 50);
		let stats = null;
		try {
			const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${part.join(',')}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`, { signal: AbortSignal.timeout(10000) });
			if (res.ok) stats = youtubeStats(await res.json());
		} catch {}
		for (const id of part) out.set(id, !stats ? { state: 'error' } : stats.has(id) ? { state: 'ok', stats: stats.get(id) } : { state: 'notfound' });
	}
	return out;
}

/** Ambil & simpan engagement rekap-rekap ini. Hasil: jumlah per state */
async function fetchAll(rows) {
	const count = { ok: 0, notfound: 0, failed: 0 };
	const tally = (st) => (st === 'ok' || st === 'notfound' ? count[st]++ : count.failed++);
	const items = rows.map((r) => ({ r, t: engagementTarget(r.platform, r.url) }));

	// URL yang tidak bisa dibaca (mis. profil, bukan postingan): dicatat notfound agar tidak dicoba terus
	for (const { r } of items.filter((x) => !x.t)) await save(r, { state: 'notfound' }), tally('notfound');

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
	await Promise.all([worker(), worker()]);
	return count;
}

/** Satu putaran job. null bila putaran lain masih berjalan */
export async function runEngagement() {
	const conn = await globalThis.__retwepoPg.reserve();
	try {
		const [{ ok }] = await conn`SELECT pg_try_advisory_lock(${LOCK}) AS ok`;
		if (!ok) return null;
		try {
			return await fetchAll([...(await due(BATCH))]);
		} finally {
			await conn`SELECT pg_advisory_unlock(${LOCK})`;
		}
	} finally {
		conn.release();
	}
}

/** Ambil ulang engagement satu rekap sekarang (tombol admin), di luar jadwal */
export async function refreshEngagement(id) {
	const rows = [...(await due(1, id))];
	if (!rows.length) return null;
	await fetchAll(rows);
	return getEngagement(id);
}

/** Engagement terakhir + riwayat (untuk grafik) satu rekap */
export async function getEngagement(id) {
	const [[latest], history] = await Promise.all([
		db.execute(sql`SELECT state AS "engState", views, likes, reposts, replies, fetched_at AS "engAt" FROM recap_engagement WHERE recap_id = ${id}`),
		recapMetrics(id)
	]);
	return { latest: latest ?? null, history };
}
