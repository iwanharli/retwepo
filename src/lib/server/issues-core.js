// Logika murni halaman Analisis (tanpa database/env), dipakai issues.js & test.
import { isCommentUrl } from '../embed.js';
import { mismatchedUsername, urlKey } from '../constants.js';
import { engagementTarget } from './engagement-core.js';

/** Dicatat lebih dari sekian hari setelah waktu posting = terlambat (99% rekap dicatat dalam ±1 hari) */
export const LATE_DAYS = 3;

/**
 * Map ID rekap → ID rekap pertama, untuk postingan yang sudah direkap lebih dulu. rows urut dari yang paling dulu dicatat: { id, urlKey, postUrl }.
 * Alamat hasil uraian link share ikut dibandingkan, jadi dua link share berbeda ke postingan yang sama tetap ketahuan.
 */
export function findRepeats(rows) {
	const seen = new Map();
	const out = new Map();
	for (const r of rows) {
		const keys = [r.urlKey, urlKey(r.postUrl)].filter(Boolean);
		const first = keys.map((k) => seen.get(k)).find(Boolean);
		if (first) out.set(r.id, first);
		for (const k of keys) if (!seen.has(k)) seen.set(k, first ?? r.id);
	}
	return out;
}

/**
 * Alasan sebuah rekap perlu diperiksa (kunci RECAP_ISSUES), kosong bila wajar.
 * Panel (reply, like, retweet, share) dibuktikan dengan screenshot dan link-nya boleh milik akun lain,
 * jadi pemeriksaan isi link hanya untuk tipe postingan.
 */
export function recapIssues(r, repeated = false) {
	const out = [];
	if (r.url) {
		const url = r.postUrl ?? r.url;
		const comment = isCommentUrl(url);
		// 'nopost' = link share yang setelah diurai bukan postingan
		const noPost = !comment && (!engagementTarget(r.platform, url) || r.state === 'nopost');
		if (r.type === 'post') {
			if (noPost) out.push('nopost');
			if (comment) out.push('comment');
			if (mismatchedUsername(url, r)) out.push('username');
		}
		if (r.state === 'notfound' && !noPost && !comment) out.push('gone');
		if (repeated) out.push('repeat');
	}
	if (new Date(r.createdAt) - new Date(r.postedAt) > LATE_DAYS * 86400000) out.push('late');
	return out;
}
