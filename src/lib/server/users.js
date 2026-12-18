import { sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { parseSort, orderSql } from './sort.js';
import { EWALLETS, PLATFORM_KEYS } from '#lib/constants.js';

const PER_PAGE = 30;
// kolom yang bisa diurutkan (dir = arah default saat pertama diklik)
export const USER_COLUMNS = {
	name: { expr: sql`lower(coalesce(u.nickname, u.email))`, dir: 'asc' },
	ewallet: { expr: sql`u.ewallet_provider`, dir: 'asc' },
	registered: { expr: sql`coalesce(u.registered_at, u.created_at)`, dir: 'desc' },
	accounts: { expr: sql`(SELECT count(*) FROM social_accounts s WHERE s.user_id = u.id AND s.status = 'approved')`, dir: 'desc' },
	today: { expr: sql`today`, dir: 'desc' },
	week: { expr: sql`week`, dir: 'desc' },
	month: { expr: sql`month`, dir: 'desc' },
	views: { expr: sql`views`, dir: 'desc' },
	active: { expr: sql`active_days`, dir: 'desc' },
	total: { expr: sql`total`, dir: 'desc' },
	last: { expr: sql`last_at`, dir: 'desc' },
	status: { expr: sql`u.status`, dir: 'asc' }
};

const TODAY = sql`date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta'`;
const APPROVED = sql`SELECT 1 FROM social_accounts s WHERE s.user_id = u.id AND s.status = 'approved'`;
const MONTH = sql`coalesce(r.month, 0)`;
// status cek nama e-wallet, hanya bila hasilnya untuk nomor yang sekarang
const EWALLET_CHECK = sql`CASE WHEN u.ewallet_check_key = lower(u.ewallet_provider || ':' || u.ewallet_number) THEN u.ewallet_check_status END`;

/** Filter pilihan: { parameter: { nilai: kondisi } } — alias u = users, r = ringkasan rekap. Nilai lain diabaikan */
const USER_FILTERS = {
	activity: {
		today: sql`r.last_at >= ${TODAY}`,
		notoday: sql`(r.last_at IS NULL OR r.last_at < ${TODAY})`,
		week: sql`r.last_at >= now() - interval '7 days'`,
		idle7: sql`r.last_at < now() - interval '7 days'`,
		idle30: sql`r.last_at < now() - interval '30 days'`,
		never: sql`r.last_at IS NULL`
	},
	platform: {
		...Object.fromEntries(PLATFORM_KEYS.map((k) => [k, sql`EXISTS (${APPROVED} AND s.platform::text = ${k})`])),
		none: sql`NOT EXISTS (${APPROVED})`
	},
	ewallet: {
		...Object.fromEntries(EWALLETS.map((k) => [k, sql`u.ewallet_provider = ${k}`])),
		none: sql`coalesce(u.ewallet_number, '') = ''`
	},
	volume: { 0: sql`${MONTH} = 0`, low: sql`${MONTH} BETWEEN 1 AND 29`, mid: sql`${MONTH} BETWEEN 30 AND 99`, high: sql`${MONTH} >= 100` },
	holder: {
		found: sql`${EWALLET_CHECK} = 'found'`,
		not_found: sql`${EWALLET_CHECK} = 'not_found'`,
		unchecked: sql`coalesce(${EWALLET_CHECK}, 'unavailable') = 'unavailable'`
	},
	joined: {
		week: sql`coalesce(u.registered_at, u.created_at) >= now() - interval '7 days'`,
		month: sql`coalesce(u.registered_at, u.created_at) >= now() - interval '30 days'`,
		older: sql`coalesce(u.registered_at, u.created_at) < now() - interval '30 days'`
	},
	role: { user: sql`u.role = 'user'`, admin: sql`u.role = 'admin'` }
};

/**
 * Daftar user admin, dibatasi ke `statuses` (mis. antrian pendaftaran vs user terverifikasi).
 * ?status= memilih salah satu tab, ?q= cari, USER_FILTERS & ?campaign= menyaring, ?sort=&dir= urutan kolom, ?page=
 */
export async function listUsers(url, { statuses, defaultStatus = null, defaultSort = { key: 'registered', dir: 'desc' } }) {
	const p = url.searchParams;
	// ?status=all → semua status dalam `statuses`; tanpa parameter → defaultStatus
	const all = p.get('status') === 'all';
	const status = all ? null : statuses.includes(p.get('status')) ? p.get('status') : defaultStatus;
	const q = (p.get('q') ?? '').trim().slice(0, 100);
	const sort = parseSort(url, USER_COLUMNS, defaultSort);
	const page = Math.max(1, Number(p.get('page')) || 1);
	const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
	const inStatuses = sql.join(statuses.map((s) => sql`${s}`), sql`, `);

	const picked = Object.fromEntries(Object.entries(USER_FILTERS).map(([k, opts]) => [k, Object.hasOwn(opts, p.get(k) ?? '') ? p.get(k) : null]));
	const campaign = Number.parseInt(p.get('campaign')) || null;
	const extra = Object.entries(picked).filter(([, v]) => v).map(([k, v]) => sql` AND ${USER_FILTERS[k][v]}`);
	if (campaign) extra.push(sql` AND EXISTS (SELECT 1 FROM active_recaps c WHERE c.user_id = u.id AND c.campaign_id = ${campaign})`);

	const from = sql`FROM users u LEFT JOIN (
		SELECT user_id, count(*) AS total,
			count(*) FILTER (WHERE posted_at >= now() - interval '30 days') AS month,
			-- hari ini (WIB) & 7 hari terakhir; hari aktif = jumlah hari berbeda dengan rekap dalam 30 hari
			count(*) FILTER (WHERE posted_at >= ${TODAY}) AS today,
			count(*) FILTER (WHERE posted_at >= now() - interval '7 days') AS week,
			count(DISTINCT (posted_at AT TIME ZONE 'Asia/Jakarta')::date) FILTER (WHERE posted_at >= now() - interval '30 days') AS active_days,
			-- engagement terakhir rekap 30 hari; null = belum ada angka views sama sekali
			sum(e.views) FILTER (WHERE posted_at >= now() - interval '30 days')::float8 AS views,
			max(posted_at) AS last_at
		FROM active_recaps LEFT JOIN recap_engagement e ON e.recap_id = active_recaps.id GROUP BY user_id
	) r ON r.user_id = u.id`;
	const where = sql`WHERE u.status::text IN (${inStatuses})
		AND (${status}::text IS NULL OR u.status::text = ${status})
		AND (${q} = '' OR u.email ILIKE ${like} OR u.nickname ILIKE ${like} OR u.ewallet_number ILIKE ${like}
			OR EXISTS (SELECT 1 FROM social_accounts s WHERE s.user_id = u.id AND s.username ILIKE ${like}))${sql.join(extra, sql``)}`;

	const [rows, [{ total }], counts] = await Promise.all([
		db.execute(sql`
			SELECT u.id, u.email, u.nickname, u.avatar_url, u.role, u.status, u.status_note,
				u.ewallet_provider, u.ewallet_number,
				${EWALLET_CHECK} AS ewallet_check,
				u.ewallet_holder, u.registered_at, u.created_at, u.reviewed_at,
				(SELECT json_agg(json_build_object('platform', s.platform, 'username', s.username, 'status', s.status) ORDER BY s.created_at)
					FROM social_accounts s WHERE s.user_id = u.id) AS accounts,
				coalesce(r.total, 0)::int AS total, coalesce(r.month, 0)::int AS month, r.last_at,
				coalesce(r.today, 0)::int AS today, coalesce(r.week, 0)::int AS week, coalesce(r.active_days, 0)::int AS active_days, r.views
			${from}
			${where}
			ORDER BY ${orderSql(USER_COLUMNS, sort)}, u.id DESC
			LIMIT ${PER_PAGE} OFFSET ${(page - 1) * PER_PAGE}`),
		db.execute(sql`SELECT count(*)::int AS total ${from} ${where}`),
		db.execute(sql`SELECT status, count(*)::int AS n FROM users WHERE status::text IN (${inStatuses}) GROUP BY status`)
	]);

	return {
		rows: [...rows],
		total,
		page,
		perPage: PER_PAGE,
		f: { status: all ? 'all' : status, q, sort, campaign, ...picked },
		counts: Object.fromEntries([...counts].map((c) => [c.status, c.n]))
	};
}
