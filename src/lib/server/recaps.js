import { and, eq, gte, lt, ilike, or, asc, desc, count, isNotNull, isNull, inArray, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { recaps, recapEdits, socialAccounts, users, campaigns, recapEngagement } from './db/schema.js';
import { startOfDay, addDays, ymd, parseClock, clockValue } from './dates.js';
import { parsePlatforms } from '#lib/constants.js';
import { parseSort } from './sort.js';

export const PER_PAGE = 24;

/** Rentang default halaman Riwayat Rekap (user) */
export const RECAP_DEFAULT_DAYS = 7;

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Bangun kondisi filter rekap dari query string.
 * `defaultDays`: kalau ?from/?to tidak ada sama sekali, pakai N hari terakhir.
 * Parameter yang ada tapi kosong (mis. ?from=) berarti tanpa batas tanggal.
 */
export function recapFilters(url, { userId = null, defaultDays = null } = {}) {
	// ?status=deleted → rekap yang dihapus admin; selain itu hanya rekap aktif
	const deleted = url.searchParams.get('status') === 'deleted';
	const p = url.searchParams;
	const useDefault = defaultDays && !p.has('from') && !p.has('to');
	const f = {
		account: Number(p.get('account')) || null,
		user: userId ?? (Number(p.get('user')) || null),
		platforms: parsePlatforms(p),
		campaign: Number(p.get('campaign')) || null,
		// jam posting WIB (UTC+7), inklusif: ?hfrom=8&hto=17 → 08.00–17.59; boleh melewati tengah malam (22 → 4)
		// jam bulat → angka, "HH:MM" → teks (dari halaman export); sumber yang sama dengan kondisi WHERE di bawah
		hfrom: clockValue(p.get('hfrom')),
		hto: clockValue(p.get('hto')),
		type: ['post', 'reply'].includes(p.get('type')) ? p.get('type') : null,
		evidence: ['url', 'shot', 'dup', 'gone'].includes(p.get('evidence')) ? p.get('evidence') : null,
		from: useDefault ? addDays(ymd(), -(defaultDays - 1)) : DATE_RE.test(p.get('from') ?? '') ? p.get('from') : null,
		to: useDefault ? ymd() : DATE_RE.test(p.get('to') ?? '') ? p.get('to') : null,
		q: (p.get('q') ?? '').trim().slice(0, 100),
		status: deleted ? 'deleted' : null
	};

	if (f.from && f.to && f.from > f.to) [f.from, f.to] = [f.to, f.from];

	const where = [deleted ? isNotNull(recaps.deletedAt) : isNull(recaps.deletedAt)];
	if (f.user) where.push(eq(recaps.userId, f.user));
	if (f.account) where.push(eq(recaps.socialAccountId, f.account));
	if (f.platforms.length) where.push(inArray(socialAccounts.platform, f.platforms));
	if (f.campaign) where.push(eq(recaps.campaignId, f.campaign));
	// menit sejak 00.00 GMT+7; ?hfrom=08:30 atau jam bulat ?hfrom=8 (halaman Semua Rekap)
	const mfrom = parseClock(f.hfrom?.toString());
	const mto = parseClock(f.hto?.toString(), true);
	if (mfrom !== null || mto !== null) {
		const t = recaps.postedAt;
		const min = sql`(extract(hour from ${t} AT TIME ZONE 'Asia/Jakarta') * 60 + extract(minute from ${t} AT TIME ZONE 'Asia/Jakarta'))`;
		const a = mfrom ?? 0;
		const b = mto ?? 1439;
		where.push(a <= b ? sql`${min} BETWEEN ${a} AND ${b}` : sql`(${min} >= ${a} OR ${min} <= ${b})`);
	}
	if (f.type) where.push(eq(recaps.type, f.type));
	if (f.evidence === 'url') where.push(isNotNull(recaps.url));
	if (f.evidence === 'shot') where.push(isNotNull(recaps.screenshotPath));
	if (f.evidence === 'dup')
		where.push(sql`EXISTS (SELECT 1 FROM active_recaps d WHERE d.url_key = ${recaps.urlKey} AND d.id <> ${recaps.id})`);
	// postingan asli tidak ditemukan saat engagement diambil (dihapus / privat / URL salah)
	if (f.evidence === 'gone') where.push(sql`EXISTS (SELECT 1 FROM recap_engagement e WHERE e.recap_id = ${recaps.id} AND e.state = 'notfound')`);
	if (f.from) where.push(gte(recaps.postedAt, startOfDay(f.from)));
	if (f.to) where.push(lt(recaps.postedAt, startOfDay(addDays(f.to, 1))));
	if (f.q) {
		const like = `%${f.q.replace(/[%_\\]/g, '\\$&')}%`;
		where.push(
			or(
				ilike(recaps.url, like),
				ilike(recaps.note, like),
				ilike(socialAccounts.username, like),
				ilike(users.nickname, like),
				ilike(users.email, like)
			)
		);
	}
	return { f, where: where.length ? and(...where) : undefined };
}

// URL yang sama sudah direkap LEBIH DULU (rekap aktif mana pun): rekap pertama tidak dianggap duplikat
const dupEarlier = sql`EXISTS (SELECT 1 FROM active_recaps d WHERE d.url_key = ${recaps.urlKey}
	AND (d.created_at, d.id) < (${recaps.createdAt}, ${recaps.id}))`;

const columns = {
	id: recaps.id,
	type: recaps.type,
	url: recaps.url,
	targetUrl: recaps.targetUrl,
	screenshotPath: recaps.screenshotPath,
	note: recaps.note,
	postedAt: recaps.postedAt,
	createdAt: recaps.createdAt,
	editedAt: recaps.editedAt,
	deletedAt: recaps.deletedAt,
	deleteReason: recaps.deleteReason,
	// jumlah rekap aktif lain dengan URL yang sama
	dupCount: sql`(SELECT count(*)::int FROM active_recaps d WHERE d.url_key = ${recaps.urlKey} AND d.id <> ${recaps.id})`,
	isDup: sql`${dupEarlier}`.mapWith(Boolean),
	campaignId: recaps.campaignId,
	campaign: campaigns.name,
	platform: socialAccounts.platform,
	username: socialAccounts.username,
	userId: users.id,
	nickname: users.nickname,
	email: users.email,
	ewalletProvider: users.ewalletProvider,
	ewalletNumber: users.ewalletNumber,
	// engagement terakhir (null bila belum/tidak diambil)
	engState: recapEngagement.state,
	engReason: recapEngagement.reason,
	views: recapEngagement.views,
	likes: recapEngagement.likes,
	reposts: recapEngagement.reposts,
	replies: recapEngagement.replies,
	engAt: recapEngagement.fetchedAt
};

/** Query rekap + akun, user, kampanye, dan engagement */
export function recapBase(fields) {
	return db
		.select(fields)
		.from(recaps)
		.innerJoin(socialAccounts, eq(socialAccounts.id, recaps.socialAccountId))
		.innerJoin(users, eq(users.id, recaps.userId))
		.innerJoin(campaigns, eq(campaigns.id, recaps.campaignId))
		.leftJoin(recapEngagement, eq(recapEngagement.recapId, recaps.id));
}

// kolom tabel rekap yang bisa diurutkan
const RECAP_COLUMNS = {
	posted: { expr: recaps.postedAt, dir: 'desc' },
	account: { expr: socialAccounts.username, dir: 'asc' },
	user: { expr: sql`lower(coalesce(${users.nickname}, ${users.email}))`, dir: 'asc' },
	url: { expr: recaps.url, dir: 'asc' },
	note: { expr: recaps.note, dir: 'asc' },
	views: { expr: recapEngagement.views, dir: 'desc' },
	likes: { expr: recapEngagement.likes, dir: 'desc' }
};

/** Urutan rekap dari ?sort=&dir= (default: waktu posting terbaru) */
export function recapSort(url) {
	const sort = parseSort(url, RECAP_COLUMNS, { key: 'posted', dir: 'desc' });
	const col = RECAP_COLUMNS[sort.key].expr;
	const order = sort.dir === 'asc' ? sql`${col} ASC NULLS LAST` : sql`${col} DESC NULLS LAST`;
	return { ...sort, order: [order, desc(recaps.id)] };
}

export async function listRecaps(where, page = 1, perPage = PER_PAGE, order = [desc(recaps.postedAt), desc(recaps.id)]) {
	const [rows, [{ total }]] = await Promise.all([
		recapBase(columns)
			.where(where)
			.orderBy(...order)
			.limit(perPage)
			.offset((page - 1) * perPage),
		recapBase({ total: count() }).where(where)
	]);
	return { rows, total, page, perPage };
}

/** Semua baris (untuk export), dibatasi agar aman. */
export function allRecaps(where, limit = 100000) {
	return recapBase(columns).where(where).orderBy(desc(recaps.postedAt), desc(recaps.id)).limit(limit);
}

export function pageNum(url) {
	return Math.max(1, Number(url.searchParams.get('page')) || 1);
}

/** Ringkasan rekap per user (untuk export laporan / pembayaran). perCampaign: satu baris per user × kampanye */
export function recapSummaryByUser(where, { perCampaign = false } = {}) {
	return recapBase({
		...(perCampaign ? { campaign: campaigns.name } : {}),
		userId: users.id,
		nickname: users.nickname,
		email: users.email,
		ewalletProvider: users.ewalletProvider,
		ewalletNumber: users.ewalletNumber,
		total: sql`count(*)::int`,
		posts: sql`count(*) FILTER (WHERE ${recaps.type} = 'post')::int`,
		replies: sql`count(*) FILTER (WHERE ${recaps.type} = 'reply')::int`,
		duplicates: sql`count(*) FILTER (WHERE ${dupEarlier})::int`,
		accounts: sql`count(DISTINCT ${recaps.socialAccountId})::int`,
		views: sql`coalesce(sum(${recapEngagement.views}), 0)`.mapWith(Number),
		likes: sql`coalesce(sum(${recapEngagement.likes}), 0)`.mapWith(Number),
		activeDays: sql`count(DISTINCT (${recaps.postedAt} AT TIME ZONE 'Asia/Jakarta')::date)::int`,
		firstAt: sql`min(${recaps.postedAt})`,
		lastAt: sql`max(${recaps.postedAt})`
	})
		.where(where)
		.groupBy(...(perCampaign ? [users.id, campaigns.id] : [users.id]))
		.orderBy(...(perCampaign ? [campaigns.name, sql`count(*) DESC`] : [sql`count(*) DESC`]));
}

/** Satu rekap lengkap untuk halaman detail. userId: batasi ke rekap milik user tersebut. */
export async function getRecap(id, { userId = null } = {}) {
	const cond = [eq(recaps.id, Number(id) || 0)];
	if (userId) cond.push(eq(recaps.userId, userId));
	const [row] = await recapBase({
		...columns,
		accountId: socialAccounts.id,
		accountStatus: socialAccounts.status,
		avatarUrl: users.avatarUrl,
		userStatus: users.status,
		deletedBy: recaps.deletedBy,
		campaignActive: campaigns.active,
		campaignStart: campaigns.startsOn,
		campaignEnd: campaigns.endsOn
	}).where(and(...cond));
	if (row?.deletedBy) {
		const [by] = await db.select({ nickname: users.nickname, email: users.email }).from(users).where(eq(users.id, row.deletedBy));
		row.deletedByName = by?.nickname ?? by?.email ?? 'Admin';
	}
	return row ?? null;
}

// tanggal WIB suatu waktu, untuk dibandingkan antar-rekap di hari yang sama
const wibDay = (t) => sql`(${t} AT TIME ZONE 'Asia/Jakarta')::date`;

/**
 * Konteks detail rekap: jumlah rekap akun & pemilik (total dan di hari posting yang sama),
 * plus daftar rekap aktif lain dengan URL yang sama (dups: admin saja, karena memuat data user lain),
 * dan caption postingan yang terbaca saat engagement diambil (caption: { text, at } atau null).
 */
export async function getRecapContext(r, { dups = false } = {}) {
	const day = wibDay(sql`${r.postedAt.toISOString()}::timestamptz`);
	const [[counts], dupRows, [cap]] = await Promise.all([
		db.execute(sql`SELECT
			count(*) FILTER (WHERE social_account_id = ${r.accountId})::int AS "accountTotal",
			count(*) FILTER (WHERE social_account_id = ${r.accountId} AND ${wibDay(sql`posted_at`)} = ${day})::int AS "accountDay",
			count(*) FILTER (WHERE ${wibDay(sql`posted_at`)} = ${day})::int AS "userDay"
			FROM active_recaps WHERE user_id = ${r.userId}`),
		dups && r.dupCount
			? db.execute(sql`SELECT d.id, d.posted_at AS "postedAt", d.created_at AS "createdAt", d.type,
					s.platform, s.username, u.nickname, u.email
				FROM active_recaps d JOIN social_accounts s ON s.id = d.social_account_id JOIN users u ON u.id = d.user_id
				WHERE d.url_key = (SELECT url_key FROM recaps WHERE id = ${r.id}) AND d.id <> ${r.id}
				ORDER BY d.created_at, d.id LIMIT 20`)
			: [],
		// hasil dari URL lama (rekap diedit) tidak dipakai
		r.url ? db.execute(sql`SELECT caption AS text, fetched_at AS at FROM recap_engagement WHERE recap_id = ${r.id} AND url = ${r.url} AND caption IS NOT NULL`) : [[]]
	]);
	return { ...counts, dups: [...dupRows], caption: cap?.text !== undefined ? cap : null, metrics: await recapMetrics(r.id) };
}

/** Riwayat engagement satu rekap (untuk grafik pertumbuhan) */
export async function recapMetrics(id) {
	return [...(await db.execute(sql`SELECT fetched_at AS "at", views, likes, reposts, replies FROM recap_metrics WHERE recap_id = ${id} ORDER BY fetched_at LIMIT 400`))];
}

/** Riwayat edit satu rekap (terbaru dulu) + label akun untuk nilai socialAccountId */
export async function getRecapEdits(recapId) {
	const edits = await db.select().from(recapEdits).where(eq(recapEdits.recapId, recapId)).orderBy(desc(recapEdits.createdAt));
	const ids = [...new Set(edits.flatMap((e) => [e.before.socialAccountId, e.after.socialAccountId]))];
	const [accs, camps] = await Promise.all([
		ids.length
			? db.select({ id: socialAccounts.id, platform: socialAccounts.platform, username: socialAccounts.username }).from(socialAccounts).where(or(...ids.map((i) => eq(socialAccounts.id, i))))
			: [],
		db.select({ id: campaigns.id, name: campaigns.name }).from(campaigns)
	]);
	return { edits, accounts: Object.fromEntries(accs.map((a) => [a.id, a])), campaigns: Object.fromEntries(camps.map((c) => [c.id, c.name])) };
}

/** Jumlah rekap aktif & terhapus (untuk tab Aktif / Dihapus) */
export async function recapStatusCounts(userId = null) {
	const cond = userId ? sql`WHERE user_id = ${userId}` : sql``;
	const [c] = await db.execute(sql`SELECT count(*) FILTER (WHERE deleted_at IS NULL)::int AS active,
		count(*) FILTER (WHERE deleted_at IS NOT NULL)::int AS deleted FROM recaps ${cond}`);
	return c;
}
