import { sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { TZ, ENGAGEMENT_PLATFORMS } from '#lib/constants.js';
import { dayList } from './dates.js';
import { platformCond } from './filters.js';
import { qualityByBucket } from './issues.js';

/** Minimal rekap ber-views agar views rata-rata ikut peringkat */
export const MIN_AVG = 5;

const rows = async (q) => [...(await db.execute(q))];
const one = async (q) => (await db.execute(q))[0];

/** Filter platform & kampanye opsional (alias "a" = social_accounts, "r" = rekap) */
const pf = (platforms, campaign) => sql`${platformCond(platforms)} ${campaign ? sql`AND r.campaign_id = ${campaign}` : sql``}`;

/** Parameter Date harus dikirim sebagai string ke query mentah */
const iso = (d) => d.toISOString();

export async function adminStats(range) {
	const { from, to, platforms = [], campaign = null, rank = 'total' } = range;
	// urutan peringkat user & akun: jumlah rekap, atau engagement (views / likes) rekap periode ini
	const rankBy = sql.raw(rank === 'total' ? 'total DESC' : `${rank} DESC NULLS LAST, total DESC`);
	// kolom engagement peringkat; avg_views hanya untuk yang punya cukup rekap ber-views, supaya 1 postingan viral tidak langsung juara
	const engCols = sql`coalesce(sum(e.views), 0)::float8 AS views,
					coalesce(sum(e.likes), 0)::float8 AS likes,
					coalesce(sum(e.reposts), 0)::float8 AS reposts,
					coalesce(sum(e.replies), 0)::float8 AS comments,
					CASE WHEN count(e.views) >= ${MIN_AVG} THEN avg(e.views)::float8 END AS avg_views,
					count(e.views)::int AS views_n`;
	// rentang satu hari → tren per jam (24 titik), selain itu per hari
	const hourly = from === to;
	const bucketFmt = hourly ? 'HH24' : 'YYYY-MM-DD';
	const [start, end, prevStart, prevEnd] = [range.start, range.end, range.prevStart, range.prevEnd].map(iso);
	const P = pf(platforms, campaign);

	const kpiQuery = (s, e) => sql`
		SELECT count(*)::int AS total,
			count(*) FILTER (WHERE r.type = 'post')::int AS posts,
			count(*) FILTER (WHERE r.type = 'reply')::int AS replies,
			count(DISTINCT r.user_id)::int AS active_users,
			count(DISTINCT r.social_account_id)::int AS active_accounts,
			count(*) FILTER (WHERE r.screenshot_path IS NOT NULL)::int AS with_shot,
			count(*) FILTER (WHERE r.url IS NOT NULL)::int AS with_url,
			-- engagement terakhir; bigint → float agar terbaca sebagai angka
			coalesce(sum(e.views), 0)::float8 AS views,
			coalesce(sum(e.likes), 0)::float8 AS likes,
			coalesce(sum(e.reposts), 0)::float8 AS reposts,
			coalesce(sum(e.replies), 0)::float8 AS eng_replies,
			count(e.views)::int AS views_n, count(e.likes)::int AS likes_n, count(e.reposts)::int AS reposts_n, count(e.replies)::int AS replies_n,
			count(e.recap_id) FILTER (WHERE e.state = 'ok')::int AS tracked
		FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
		LEFT JOIN recap_engagement e ON e.recap_id = r.id
		WHERE r.posted_at >= ${s} AND r.posted_at < ${e} ${P}`;

	const [kpi, prev, totals, daily, byPlatform, heat, topUsers, topAccounts, growth, buckets, inactive, engagement, topPosts] =
		await Promise.all([
			one(kpiQuery(start, end)),
			one(kpiQuery(prevStart, prevEnd)),
			one(sql`
				SELECT
					(SELECT count(*) FROM users WHERE status = 'approved')::int AS approved_users,
					(SELECT count(*) FROM users WHERE status = 'pending')::int AS pending_users,
					(SELECT count(*) FROM social_accounts WHERE status = 'approved')::int AS approved_accounts,
					-- sama dengan badge menu Akun: akun milik user yang belum disetujui ikut ditinjau di Pendaftaran, ganti username ikut dihitung
					((SELECT count(*) FROM social_accounts a JOIN users u ON u.id = a.user_id WHERE a.status = 'pending' AND u.status = 'approved')
						+ (SELECT count(*) FROM social_accounts WHERE pending_username IS NOT NULL))::int AS pending_accounts,
					(SELECT count(*) FROM users WHERE registered_at >= ${start} AND registered_at < ${end})::int AS new_users,
					(SELECT count(*) FROM active_recaps)::int AS all_recaps`),

			rows(sql`
				SELECT to_char(r.posted_at AT TIME ZONE ${TZ}, ${bucketFmt}) AS day, a.platform, r.type, count(*)::int AS n
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				GROUP BY 1, 2, 3`),

			rows(sql`
				SELECT a.platform, r.type, count(*)::int AS n
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				GROUP BY 1, 2`),

			rows(sql`
				SELECT extract(isodow FROM r.posted_at AT TIME ZONE ${TZ})::int AS dow,
					extract(hour FROM r.posted_at AT TIME ZONE ${TZ})::int AS hour, count(*)::int AS n
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				GROUP BY 1, 2`),

			rows(sql`
				SELECT u.id, u.nickname, u.email, u.avatar_url,
					count(*)::int AS total,
					count(*) FILTER (WHERE r.type = 'post')::int AS posts,
					count(*) FILTER (WHERE r.type = 'reply')::int AS replies,
					count(DISTINCT (r.posted_at AT TIME ZONE ${TZ})::date)::int AS active_days,
					${engCols}
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id JOIN users u ON u.id = r.user_id
				LEFT JOIN recap_engagement e ON e.recap_id = r.id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				GROUP BY u.id ORDER BY ${rankBy} LIMIT 10`),

			rows(sql`
				SELECT a.id, a.platform, a.username, u.id AS user_id, u.nickname, u.email, u.avatar_url, u.status AS user_status,
					count(*)::int AS total,
					count(*) FILTER (WHERE r.type = 'post')::int AS posts,
					count(*) FILTER (WHERE r.type = 'reply')::int AS replies,
					${engCols}
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id JOIN users u ON u.id = a.user_id
				LEFT JOIN recap_engagement e ON e.recap_id = r.id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				GROUP BY a.id, u.id ORDER BY ${rankBy} LIMIT 10`),

			rows(sql`
				SELECT to_char(date_trunc('week', registered_at AT TIME ZONE ${TZ}), 'YYYY-MM-DD') AS week, count(*)::int AS n
				FROM users WHERE registered_at IS NOT NULL AND registered_at >= now() - interval '12 weeks'
				GROUP BY 1 ORDER BY 1`),

			// sebaran user disetujui berdasarkan jumlah rekap di periode ini
			rows(sql`
				WITH c AS (
					SELECT u.id, count(r.id) AS n
					FROM users u
					LEFT JOIN active_recaps r ON r.user_id = u.id AND r.posted_at >= ${start} AND r.posted_at < ${end}
						AND (${campaign}::int IS NULL OR r.campaign_id = ${campaign})
						AND (${platforms.length === 0} OR EXISTS (SELECT 1 FROM social_accounts a WHERE a.id = r.social_account_id ${platformCond(platforms)}))
					WHERE u.status = 'approved'
					GROUP BY u.id
				)
				SELECT CASE WHEN n = 0 THEN '0' WHEN n <= 5 THEN '1–5' WHEN n <= 20 THEN '6–20'
					WHEN n <= 50 THEN '21–50' WHEN n <= 100 THEN '51–100' ELSE '100+' END AS bucket,
					count(*)::int AS users
				FROM c GROUP BY 1`),

			// user disetujui yang tidak membuat rekap 7 hari terakhir
			rows(sql`
				SELECT u.id, u.nickname, u.email, u.avatar_url, u.reviewed_at, max(r.posted_at) AS last_at, count(r.id)::int AS total
				FROM users u LEFT JOIN active_recaps r ON r.user_id = u.id
				WHERE u.status = 'approved' AND u.role = 'user'
				GROUP BY u.id
				HAVING max(r.posted_at) IS NULL OR max(r.posted_at) < now() - interval '7 days'
				ORDER BY max(r.posted_at) ASC NULLS FIRST, u.reviewed_at ASC LIMIT 6`),

			// engagement per kampanye × platform; halaman menjumlahkan per kampanye & per platform
			rows(sql`
				SELECT c.id AS campaign_id, c.name AS campaign, a.platform,
					count(*)::int AS recaps,
					count(e.recap_id) FILTER (WHERE e.state = 'ok')::int AS tracked,
					coalesce(sum(e.views), 0)::float8 AS views,
					coalesce(sum(e.likes), 0)::float8 AS likes,
					coalesce(sum(e.reposts), 0)::float8 AS reposts,
					coalesce(sum(e.replies), 0)::float8 AS replies
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
				JOIN campaigns c ON c.id = r.campaign_id
				LEFT JOIN recap_engagement e ON e.recap_id = r.id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} AND r.url IS NOT NULL
					AND a.platform::text IN ${ENGAGEMENT_PLATFORMS} ${P}
				GROUP BY c.id, c.name, c.sort_order, a.platform
				ORDER BY c.sort_order, c.id, a.platform`),

			// postingan teratas menurut ukuran peringkat (jumlah rekap & rata-rata → views)
			rows(sql`
				SELECT r.id, r.type, r.url, r.posted_at, a.platform, a.username, coalesce(u.nickname, u.email) AS owner,
					e.views::float8 AS views, e.likes::float8 AS likes, e.reposts::float8 AS reposts, e.replies::float8 AS comments
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id JOIN users u ON u.id = r.user_id
				JOIN recap_engagement e ON e.recap_id = r.id AND e.url = r.url AND e.state = 'ok'
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				ORDER BY ${sql.raw({ likes: 'e.likes', reposts: 'e.reposts', comments: 'e.replies' }[rank] ?? 'e.views')} DESC NULLS LAST, r.id DESC LIMIT 10`)
		]);

	const [{ inactive_count }] = await db.execute(sql`
		SELECT count(*)::int AS inactive_count FROM users u
		WHERE u.status = 'approved' AND u.role = 'user' AND NOT EXISTS (
			SELECT 1 FROM active_recaps r WHERE r.user_id = u.id AND r.posted_at >= now() - interval '7 days')`);

	// susun deret harian per platform & per tipe
	const days = hourly ? Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) : dayList(from, to);
	const idx = new Map(days.map((d, i) => [d, i]));
	const dailyPlatform = {};
	const dailyType = { post: days.map(() => 0), reply: days.map(() => 0) };
	for (const r of daily) {
		dailyPlatform[r.platform] ??= days.map(() => 0);
		const i = idx.get(r.day);
		if (i === undefined) continue;
		dailyPlatform[r.platform][i] += r.n;
		dailyType[r.type][i] += r.n;
	}

	const BUCKETS = ['0', '1–5', '6–20', '21–50', '51–100', '100+'];
	const bucketMap = Object.fromEntries(buckets.map((b) => [b.bucket, b.users]));

	return {
		kpi,
		hourly,
		prev,
		totals: { ...totals, inactive_users: inactive_count },
		days,
		dailyPlatform,
		dailyType,
		byPlatform,
		heat,
		topUsers,
		topAccounts,
		growth,
		buckets: BUCKETS.map((b) => ({ bucket: b, users: bucketMap[b] ?? 0 })),
		inactive,
		engagement,
		topPosts
	};
}

/**
 * Perbandingan antar kampanye (tab Kampanye di Statistik).
 * Filter platform tetap berlaku; filter kampanye diabaikan karena semua kampanye dibandingkan.
 */
export async function campaignStats(range) {
	const { from, to, platforms = [] } = range;
	const hourly = from === to;
	const bucketFmt = hourly ? 'HH24' : 'YYYY-MM-DD';
	const [start, end, prevStart, prevEnd] = [range.start, range.end, range.prevStart, range.prevEnd].map(iso);
	const P = pf(platforms, null);

	const [summary, daily, byPlatform, topUsers] = await Promise.all([
		rows(sql`
			SELECT c.id, c.name, c.active,
				count(r.id) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::int AS total,
				count(r.id) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end} AND r.type = 'post')::int AS posts,
				count(r.id) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end} AND r.type = 'reply')::int AS replies,
				count(DISTINCT r.user_id) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::int AS users,
				count(DISTINCT r.social_account_id) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::int AS accounts,
				count(r.id) FILTER (WHERE r.posted_at >= ${prevStart} AND r.posted_at < ${prevEnd})::int AS prev_total,
				count(r.id)::int AS all_time
			FROM campaigns c
			LEFT JOIN (active_recaps r JOIN social_accounts a ON a.id = r.social_account_id) ON r.campaign_id = c.id ${P}
			GROUP BY c.id ORDER BY c.sort_order, c.id`),

		rows(sql`
			SELECT to_char(r.posted_at AT TIME ZONE ${TZ}, ${bucketFmt}) AS day, r.campaign_id, count(*)::int AS n
			FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
			WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
			GROUP BY 1, 2`),

		rows(sql`
			SELECT r.campaign_id, a.platform, count(*)::int AS n
			FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
			WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
			GROUP BY 1, 2`),

		// 5 user teratas di tiap kampanye
		rows(sql`
			SELECT * FROM (
				SELECT r.campaign_id, u.id, u.nickname, u.email, u.avatar_url, count(*)::int AS total,
					row_number() OVER (PARTITION BY r.campaign_id ORDER BY count(*) DESC, u.id) AS rank
				FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id JOIN users u ON u.id = r.user_id
				WHERE r.posted_at >= ${start} AND r.posted_at < ${end} ${P}
				GROUP BY r.campaign_id, u.id
			) t WHERE rank <= 5 ORDER BY campaign_id, rank`)
	]);

	const days = hourly ? Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) : dayList(from, to);
	const idx = new Map(days.map((d, i) => [d, i]));
	const series = Object.fromEntries(summary.map((c) => [c.id, days.map(() => 0)]));
	for (const r of daily) {
		const i = idx.get(r.day);
		if (i !== undefined && series[r.campaign_id]) series[r.campaign_id][i] += r.n;
	}
	return { hourly, days, campaigns: summary, series, byPlatform, topUsers };
}

/** Statistik satu user (halaman detail admin) */
/**
 * Ringkasan engagement rekap ber-URL dalam rentang. where: kondisi tambahan (alias r = rekap, a = akun).
 * eligible = rekap yang bisa dipantau, tracked = sudah terambil, notfound = postingan tidak ditemukan
 */
export function engagementSummary(where, start, end) {
	return one(sql`
		SELECT count(*)::int AS eligible,
			count(e.recap_id) FILTER (WHERE e.state = 'ok')::int AS tracked,
			count(e.recap_id) FILTER (WHERE e.state = 'notfound')::int AS notfound,
			coalesce(sum(e.views), 0)::float8 AS views,
			coalesce(sum(e.likes), 0)::float8 AS likes,
			coalesce(sum(e.reposts), 0)::float8 AS reposts,
			coalesce(sum(e.replies), 0)::float8 AS replies
		FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
		LEFT JOIN recap_engagement e ON e.recap_id = r.id
		WHERE r.posted_at >= ${iso(start)} AND r.posted_at < ${iso(end)} AND r.url IS NOT NULL
			AND a.platform::text IN ${ENGAGEMENT_PLATFORMS} ${where}`);
}

export async function userStats(userId, range) {
	const { from, to } = range;
	const [start, end] = [iso(range.start), iso(range.end)];
	const [daily, perAccount, summary, engagement] = await Promise.all([
		rows(sql`
			SELECT to_char(posted_at AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day, type, count(*)::int AS n
			FROM active_recaps WHERE user_id = ${userId} AND posted_at >= ${start} AND posted_at < ${end}
			GROUP BY 1, 2`),
		rows(sql`
			SELECT a.id, a.platform, a.username, a.status, a.status_note, a.created_at,
				count(r.id)::int AS total,
				count(r.id) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::int AS in_range,
				max(r.posted_at) AS last_at,
				-- engagement rekap periode ini; hasil dari URL lama (rekap diedit) tidak dipakai
				sum(e.views) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::float8 AS views,
				sum(e.likes) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::float8 AS likes,
				sum(e.reposts) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::float8 AS reposts,
				sum(e.replies) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::float8 AS comments,
				count(e.views) FILTER (WHERE r.posted_at >= ${start} AND r.posted_at < ${end})::int AS views_n
			FROM social_accounts a LEFT JOIN active_recaps r ON r.social_account_id = a.id
			LEFT JOIN recap_engagement e ON e.recap_id = r.id AND e.url = r.url
			WHERE a.user_id = ${userId} GROUP BY a.id ORDER BY a.created_at`),
		one(sql`
			SELECT count(*)::int AS total,
				count(*) FILTER (WHERE posted_at >= ${start} AND posted_at < ${end})::int AS in_range,
				count(*) FILTER (WHERE type = 'post' AND posted_at >= ${start} AND posted_at < ${end})::int AS posts,
				count(*) FILTER (WHERE type = 'reply' AND posted_at >= ${start} AND posted_at < ${end})::int AS replies,
				count(DISTINCT (posted_at AT TIME ZONE ${TZ})::date) FILTER (WHERE posted_at >= ${start} AND posted_at < ${end})::int AS active_days,
				min(posted_at) AS first_at, max(posted_at) AS last_at
			FROM active_recaps WHERE user_id = ${userId}`),
		engagementSummary(sql`AND r.user_id = ${userId}`, range.start, range.end)
	]);

	const days = dayList(from, to);
	const series = { post: days.map(() => 0), reply: days.map(() => 0) };
	for (const r of daily) {
		const i = days.indexOf(r.day);
		if (i >= 0) series[r.type][i] = r.n;
	}
	return { days, series, perAccount, summary, engagement };
}

const VIEW_BUCKETS = ['0', '1–100', '101–1 rb', '1 rb–10 rb', '10 rb–100 rb', '> 100 rb'];
const H = 3600000;

/**
 * Tab "Engagement & Kualitas" di Statistik. Rekap = yang diposting dalam rentang (filter platform & kampanye berlaku),
 * kecuali tren: engagement yang bertambah di tiap hari/jam rentang, dari riwayat pengambilan (recap_metrics).
 */
export async function engagementStats(range) {
	const { from, to, platforms = [], campaign = null } = range;
	const hourly = from === to;
	const bucketFmt = hourly ? 'HH24' : 'YYYY-MM-DD';
	const [start, end] = [range.start, range.end].map(iso);
	const P = pf(platforms, campaign);
	// engagement berhenti diambil 30 hari setelah posting: rekap yang lebih lama tidak mungkin bertambah di rentang ini
	const since = iso(new Date(range.start.getTime() - 31 * 24 * H));
	// hasil pengambilan dari URL lama (rekap diedit) tidak dipakai
	const E = sql`JOIN recap_engagement e ON e.recap_id = r.id AND e.url = r.url`;

	const [growth, perPlatform, heat, spread] = await Promise.all([
		// pertambahan = selisih dengan angka tertinggi sebelumnya; angka yang turun tidak dihitung minus
		rows(sql`
			WITH m AS (
				SELECT m.fetched_at, a.platform,
					greatest(m.views - coalesce(max(m.views) OVER w, 0), 0) AS dv,
					greatest(m.likes - coalesce(max(m.likes) OVER w, 0), 0) AS dl
				FROM recap_metrics m JOIN active_recaps r ON r.id = m.recap_id JOIN social_accounts a ON a.id = r.social_account_id
				WHERE r.posted_at >= ${since} AND m.fetched_at < ${end} ${P}
				WINDOW w AS (PARTITION BY m.recap_id ORDER BY m.fetched_at, m.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)
			)
			SELECT to_char(fetched_at AT TIME ZONE ${TZ}, ${bucketFmt}) AS day, platform, sum(dv)::float8 AS views, sum(dl)::float8 AS likes
			FROM m WHERE fetched_at >= ${start} GROUP BY 1, 2`),

		rows(sql`
			SELECT a.platform, count(*)::int AS n, avg(e.views)::float8 AS avg,
				percentile_cont(0.5) WITHIN GROUP (ORDER BY e.views)::float8 AS median
			FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id ${E}
			WHERE r.posted_at >= ${start} AND r.posted_at < ${end} AND e.views IS NOT NULL ${P}
			GROUP BY 1 ORDER BY 3 DESC`),

		rows(sql`
			SELECT extract(isodow FROM r.posted_at AT TIME ZONE ${TZ})::int AS dow,
				extract(hour FROM r.posted_at AT TIME ZONE ${TZ})::int AS hour,
				avg(e.views)::float8 AS avg, count(*)::int AS n
			FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id ${E}
			WHERE r.posted_at >= ${start} AND r.posted_at < ${end} AND e.views IS NOT NULL ${P}
			GROUP BY 1, 2`),

		rows(sql`
			SELECT a.platform, CASE WHEN e.views = 0 THEN 0 WHEN e.views <= 100 THEN 1 WHEN e.views <= 1000 THEN 2
				WHEN e.views <= 10000 THEN 3 WHEN e.views <= 100000 THEN 4 ELSE 5 END AS bucket, count(*)::int AS n
			FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id ${E}
			WHERE r.posted_at >= ${start} AND r.posted_at < ${end} AND e.views IS NOT NULL ${P}
			GROUP BY 1, 2`)
	]);

	const days = hourly ? Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) : dayList(from, to);
	const idx = new Map(days.map((d, i) => [d, i]));
	const trend = { views: {}, likes: days.map(() => 0) };
	for (const g of growth) {
		const i = idx.get(g.day);
		if (i === undefined) continue;
		(trend.views[g.platform] ??= days.map(() => 0))[i] += g.views;
		trend.likes[i] += g.likes;
	}

	const views = {};
	for (const b of spread) (views[b.platform] ??= VIEW_BUCKETS.map(() => 0))[b.bucket] = b.n;

	// kualitas: per hari (≤ 62 hari) atau per minggu mulai Senin, menurut waktu posting WIB
	const weekly = !hourly && days.length > 62;
	const wib = (d) => new Date(new Date(d).getTime() + 7 * H).toISOString();
	const bucket = (d) => {
		const s = wib(d);
		if (hourly) return s.slice(11, 13);
		if (!weekly) return s.slice(0, 10);
		const t = new Date(`${s.slice(0, 10)}T00:00:00Z`);
		return new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 24 * H).toISOString().slice(0, 10);
	};
	const qs = new URLSearchParams({ from, to });
	if (campaign) qs.set('campaign', campaign);
	for (const p of platforms) qs.append('platform', p);
	const found = await qualityByBucket(new URL(`http://x/?${qs}`), bucket);
	const qDays = weekly ? [...new Set(days.map((d) => bucket(`${d}T12:00:00+07:00`)))] : days;
	const quality = qDays.map((d) => ({ day: d, ...(found.get(d) ?? { total: 0, flagged: 0, issues: {} }) }));

	return { hourly, days, trend, perPlatform, heat, viewBuckets: VIEW_BUCKETS, views, weekly, quality };
}
