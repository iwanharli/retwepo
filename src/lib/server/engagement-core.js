// Logika murni pengambilan engagement (tanpa database/env), dipakai engagement.js & test.
import { embedFor, youtubeId } from '../embed.js';

const H = 3600000;
const DAY = 24 * H;
/** Setelah umur postingan sekian hari, engagement berhenti diambil (angka terakhir dibekukan) */
export const STOP_AFTER_DAYS = 30;

/** Sumber engagement dari URL rekap: { kind: 'x' | 'youtube', id } atau null */
export function engagementTarget(platform, url) {
	if (platform === 'twitter') {
		const e = embedFor('twitter', url);
		return e ? { kind: 'x', id: e.id } : null;
	}
	if (platform === 'youtube') {
		const id = youtubeId(url);
		return id ? { kind: 'youtube', id } : null;
	}
	return null;
}

/**
 * Waktu pengambilan berikutnya menurut umur postingan:
 * < 1 hari tiap 2 jam · < 7 hari tiap 12 jam · < 30 hari tiap 24 jam · setelahnya null (berhenti).
 * fails: gagal berturut-turut → diundur 1, 2, 4, 8 … jam (maks. 24 jam).
 */
export function nextFetchAt(postedAt, now = new Date(), fails = 0) {
	const age = now.getTime() - new Date(postedAt).getTime();
	if (age >= STOP_AFTER_DAYS * DAY) return null;
	const hours = fails ? Math.min(2 ** (fails - 1), 24) : age < DAY ? 2 : age < 7 * DAY ? 12 : 24;
	return new Date(now.getTime() + hours * H);
}

// angka engagement → integer aman untuk kolom integer Postgres; selain angka → null
const int = (v) => {
	const n = typeof v === 'string' ? Number(v) : v;
	return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), 2147483647) : null;
};

/** Statistik dari pratinjau fxtwitter (fromFxTwitter().stats) */
export const xStats = (s) => ({ views: int(s?.views), likes: int(s?.likes), reposts: int(s?.retweets), replies: int(s?.replies) });

/** Respons YouTube Data API videos.list (part=statistics) → Map id → statistik. Video yang tidak ada/privat tidak ikut. */
export function youtubeStats(body) {
	const out = new Map();
	for (const v of body?.items ?? []) {
		const s = v?.statistics;
		if (typeof v?.id === 'string' && s) out.set(v.id, { views: int(s.viewCount), likes: int(s.likeCount), reposts: null, replies: int(s.commentCount) });
	}
	return out;
}
