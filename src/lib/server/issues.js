// Halaman Analisis: rekap yang perlu diperiksa admin beserta alasannya.
import { sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { recaps, socialAccounts, users, recapEngagement } from './db/schema.js';
import { recapFilters, recapSort, listRecaps, pageNum, recapBase } from './recaps.js';
import { findRepeats, recapIssues, suspendedAccounts } from './issues-core.js';
import { captionGroups, isWeakCaption } from './captions-core.js';
import { RECAP_ISSUES, GONE_REASONS, CAPTION_SCOPES } from '#lib/constants.js';

/** Rentang default halaman Analisis */
const DEFAULT_DAYS = 30;
/** Kelompok caption yang dikirim ke halaman sekaligus */
const MAX_GROUPS = 100;

// perbandingan caption termahal di halaman ini, dan halaman berikutnya memakai data yang sama: simpan hasil terakhir
let lastGroups = { key: null, value: null };
function cachedGroups(rows) {
	const key = JSON.stringify(rows);
	if (lastGroups.key !== key) lastGroups = { key, value: captionGroups(rows) };
	return lastGroups.value;
}

/**
 * Semua rekap yang lolos filter URL beserta alasan perlu diperiksa (kunci RECAP_ISSUES).
 * Hasil: { f, rows, repeats, groups, found: Map id → alasan[], weak: Map id → caption lemah }
 */
// ponytail: semua rekap dalam rentang dinilai ulang tiap permintaan; simpan hasilnya di tabel bila rekap sudah ratusan ribu
async function flagRecaps(url) {
	const { f, where } = recapFilters(url, { defaultDays: DEFAULT_DAYS });
	const [rows, all, captions] = await Promise.all([
		recapBase({
			id: recaps.id,
			type: recaps.type,
			url: recaps.url,
			postedAt: recaps.postedAt,
			createdAt: recaps.createdAt,
			platform: socialAccounts.platform,
			username: socialAccounts.username,
			accountId: socialAccounts.id,
			userId: users.id,
			nickname: users.nickname,
			email: users.email,
			reason: recapEngagement.reason,
			fetchedAt: recapEngagement.fetchedAt,
			// hasil pengambilan dari URL lama (rekap diedit) tidak dipakai
			state: sql`CASE WHEN ${recapEngagement.url} = ${recaps.url} THEN ${recapEngagement.state} END`,
			postUrl: sql`CASE WHEN ${recapEngagement.url} = ${recaps.url} THEN ${recapEngagement.postUrl} END`,
			caption: sql`CASE WHEN ${recapEngagement.url} = ${recaps.url} THEN ${recapEngagement.caption} END`
		}).where(where),
		// pembanding "sudah direkap": semua rekap aktif, bukan hanya yang lolos filter
		db.execute(sql`SELECT r.id, r.url_key AS "urlKey", CASE WHEN e.url = r.url THEN e.post_url END AS "postUrl"
			FROM active_recaps r LEFT JOIN recap_engagement e ON e.recap_id = r.id
			WHERE r.url IS NOT NULL ORDER BY r.created_at, r.id`),
		// pembanding caption: semua postingan yang captionnya terbaca, bukan hanya yang lolos filter
		db.execute(sql`SELECT r.id, e.caption, r.posted_at AS "postedAt", r.user_id AS "userId", a.id AS "accountId", a.platform, a.username, coalesce(u.nickname, u.email) AS owner
			FROM active_recaps r JOIN recap_engagement e ON e.recap_id = r.id AND e.url = r.url
			JOIN social_accounts a ON a.id = r.social_account_id JOIN users u ON u.id = r.user_id
			WHERE r.type = 'post' AND e.caption IS NOT NULL ORDER BY r.posted_at, r.id`)
	]);
	const repeats = findRepeats(all);
	// postingan yang direkap dua kali tentu captionnya sama: cukup ditandai "berulang"
	const groups = cachedGroups(captions.filter((c) => !repeats.has(c.id)));
	const flaggedIds = (list) => new Set(list.filter((g) => g.scope !== 'platforms').flatMap((g) => g.items.map((r) => r.id)));
	const same = flaggedIds(groups.same);
	const near = flaggedIds(groups.near);
	const found = new Map();
	const weak = new Map();
	for (const r of rows) {
		const issues = recapIssues(r, repeats.has(r.id));
		if (same.has(r.id)) issues.push('samecap');
		if (near.has(r.id)) issues.push('nearcap');
		if (r.type === 'post' && r.caption !== null && isWeakCaption(r.caption)) {
			issues.push('weakcap');
			weak.set(r.id, r.caption);
		}
		if (issues.length) found.set(r.id, issues);
	}
	return { f, rows, repeats, groups, found, weak };
}

/** Satu halaman rekap yang perlu diperiksa menurut filter URL; ?issue= membatasi ke satu alasan, ?reason= ke penyebab postingan hilang, ?scope= ke cakupan kelompok caption */
export async function reviewRecaps(url) {
	const issue = url.searchParams.get('issue') in RECAP_ISSUES ? url.searchParams.get('issue') : null;
	const reason = issue === 'gone' && url.searchParams.get('reason') in GONE_REASONS ? url.searchParams.get('reason') : null;
	const groupKey = { samecap: 'same', nearcap: 'near' }[issue] ?? null;
	const scope = groupKey && url.searchParams.get('scope') in CAPTION_SCOPES ? url.searchParams.get('scope') : null;
	const { f, rows, repeats, groups, found, weak } = await flagRecaps(url);
	const counts = Object.fromEntries(Object.keys(RECAP_ISSUES).map((k) => [k, 0]));
	const reasons = {};
	const reasonOf = new Map();
	for (const r of rows) {
		const issues = found.get(r.id) ?? [];
		for (const k of issues) counts[k]++;
		if (issues.includes('gone')) {
			reasonOf.set(r.id, r.reason ?? 'unknown');
			reasons[r.reason ?? 'unknown'] = (reasons[r.reason ?? 'unknown'] ?? 0) + 1;
		}
	}
	const ids = [...found.keys()].filter((id) => (!issue || found.get(id).includes(issue)) && (!reason || reasonOf.get(id) === reason));
	const sort = recapSort(url);
	const list = await listRecaps(sql`${recaps.id} = ANY(${`{${ids.join(',')}}`}::int[])`, pageNum(url), undefined, sort.order);
	for (const r of list.rows) Object.assign(r, { issues: found.get(r.id), repeatOf: repeats.get(r.id) ?? null, weakCaption: weak.get(r.id) ?? null });
	const posts = rows.filter((r) => r.type === 'post' && r.url);
	const caption = { read: posts.filter((r) => r.caption !== null).length, total: posts.length };
	if (groupKey) {
		const visible = new Set(rows.map((r) => r.id));
		const rank = Object.keys(CAPTION_SCOPES);
		const shown = groups[groupKey].filter((g) => g.items.some((r) => visible.has(r.id)));
		const match = shown.filter((g) => !scope || g.scope === scope).sort((a, b) => rank.indexOf(a.scope) - rank.indexOf(b.scope) || b.items.length - a.items.length);
		Object.assign(caption, {
			scope,
			scopes: Object.fromEntries(rank.map((k) => [k, shown.filter((g) => g.scope === k).length])),
			found: match.length,
			groups: match.slice(0, MAX_GROUPS)
		});
	}
	return { f, issue, reason, counts, reasons, caption, suspended: suspendedAccounts(rows), checked: rows.length, flagged: found.size, sort: { key: sort.key, dir: sort.dir }, list };
}

/**
 * Kualitas rekap per periode untuk Statistik: jumlah rekap & yang ditandai Analisis per bucket waktu (WIB).
 * bucket(postedAt) → kunci bucket. Hasil: Map kunci → { total, flagged, issues: { kunci RECAP_ISSUES: n } }
 */
export async function qualityByBucket(url, bucket) {
	const { rows, found } = await flagRecaps(url);
	const out = new Map();
	for (const r of rows) {
		const k = bucket(r.postedAt);
		const b = out.get(k) ?? { total: 0, flagged: 0, issues: {} };
		out.set(k, b);
		b.total++;
		const issues = found.get(r.id);
		if (!issues) continue;
		b.flagged++;
		for (const i of issues) b.issues[i] = (b.issues[i] ?? 0) + 1;
	}
	return out;
}
