// Halaman Analisis: rekap yang perlu diperiksa admin beserta alasannya.
import { sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { recaps, socialAccounts, users, recapEngagement } from './db/schema.js';
import { recapFilters, recapSort, listRecaps, pageNum, recapBase } from './recaps.js';
import { findRepeats, recapIssues, suspendedAccounts } from './issues-core.js';
import { RECAP_ISSUES, GONE_REASONS } from '#lib/constants.js';

/** Rentang default halaman Analisis */
const DEFAULT_DAYS = 30;

/** Satu halaman rekap yang perlu diperiksa menurut filter URL; ?issue= membatasi ke satu alasan, ?reason= ke penyebab postingan hilang */
// ponytail: semua rekap dalam rentang dinilai ulang tiap permintaan; simpan hasilnya di tabel bila rekap sudah ratusan ribu
export async function reviewRecaps(url) {
	const { f, where } = recapFilters(url, { defaultDays: DEFAULT_DAYS });
	const issue = url.searchParams.get('issue') in RECAP_ISSUES ? url.searchParams.get('issue') : null;
	const reason = issue === 'gone' && url.searchParams.get('reason') in GONE_REASONS ? url.searchParams.get('reason') : null;
	const [rows, all] = await Promise.all([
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
			postUrl: sql`CASE WHEN ${recapEngagement.url} = ${recaps.url} THEN ${recapEngagement.postUrl} END`
		}).where(where),
		// pembanding "sudah direkap": semua rekap aktif, bukan hanya yang lolos filter
		db.execute(sql`SELECT r.id, r.url_key AS "urlKey", CASE WHEN e.url = r.url THEN e.post_url END AS "postUrl"
			FROM active_recaps r LEFT JOIN recap_engagement e ON e.recap_id = r.id
			WHERE r.url IS NOT NULL ORDER BY r.created_at, r.id`)
	]);
	const repeats = findRepeats(all);
	const found = new Map();
	const counts = Object.fromEntries(Object.keys(RECAP_ISSUES).map((k) => [k, 0]));
	const reasons = {};
	const reasonOf = new Map();
	for (const r of rows) {
		const issues = recapIssues(r, repeats.has(r.id));
		if (issues.length) found.set(r.id, issues);
		for (const k of issues) counts[k]++;
		if (issues.includes('gone')) {
			reasonOf.set(r.id, r.reason ?? 'unknown');
			reasons[r.reason ?? 'unknown'] = (reasons[r.reason ?? 'unknown'] ?? 0) + 1;
		}
	}
	const ids = [...found.keys()].filter((id) => (!issue || found.get(id).includes(issue)) && (!reason || reasonOf.get(id) === reason));
	const sort = recapSort(url);
	const list = await listRecaps(sql`${recaps.id} = ANY(${`{${ids.join(',')}}`}::int[])`, pageNum(url), undefined, sort.order);
	for (const r of list.rows) Object.assign(r, { issues: found.get(r.id), repeatOf: repeats.get(r.id) ?? null });
	return { f, issue, reason, counts, reasons, suspended: suspendedAccounts(rows), checked: rows.length, flagged: found.size, sort: { key: sort.key, dir: sort.dir }, list };
}
