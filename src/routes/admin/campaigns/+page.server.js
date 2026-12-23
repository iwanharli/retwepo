import { fail } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { campaigns } from '#lib/server/db/schema.js';
import { cleanCampaignName } from '#lib/server/campaigns.js';
import { logAdmin } from '#lib/server/audit.js';
import { parsePeriod } from '#lib/server/dates.js';
import { notifyAllUsers } from '#lib/server/reminders.js';

export async function load() {
	const rows = await db.execute(sql`
		SELECT c.id, c.name, c.active, c.sort_order, c.created_at, c.starts_on::text, c.ends_on::text,
			count(r.id)::int AS total,
			count(r.id) FILTER (WHERE r.posted_at >= now() - interval '30 days')::int AS month,
			count(DISTINCT r.user_id)::int AS users,
			max(r.posted_at) AS last_at,
			-- engagement terakhir tiap rekap ber-URL (sama dengan Statistik); bigint → float agar terbaca sebagai angka
			sum(e.views) FILTER (WHERE r.url IS NOT NULL)::float8 AS views, sum(e.likes) FILTER (WHERE r.url IS NOT NULL)::float8 AS likes,
			sum(e.reposts) FILTER (WHERE r.url IS NOT NULL)::float8 AS reposts, sum(e.replies) FILTER (WHERE r.url IS NOT NULL)::float8 AS eng_replies,
			count(e.recap_id) FILTER (WHERE e.state = 'ok' AND r.url IS NOT NULL)::int AS tracked,
			count(r.id) FILTER (WHERE r.url IS NOT NULL)::int AS with_url
		FROM campaigns c LEFT JOIN active_recaps r ON r.campaign_id = c.id
		LEFT JOIN recap_engagement e ON e.recap_id = r.id
		GROUP BY c.id ORDER BY c.active DESC, c.sort_order, c.id`);
	// engagement per kampanye × platform, rekap ber-URL saja (sama dengan Statistik)
	const plat = await db.execute(sql`
		SELECT r.campaign_id, a.platform,
			count(*)::int AS recaps,
			count(e.recap_id) FILTER (WHERE e.state = 'ok')::int AS tracked,
			coalesce(sum(e.views), 0)::float8 AS views, coalesce(sum(e.likes), 0)::float8 AS likes,
			coalesce(sum(e.reposts), 0)::float8 AS reposts, coalesce(sum(e.replies), 0)::float8 AS replies
		FROM active_recaps r JOIN social_accounts a ON a.id = r.social_account_id
		LEFT JOIN recap_engagement e ON e.recap_id = r.id
		WHERE r.url IS NOT NULL
		GROUP BY r.campaign_id, a.platform ORDER BY views DESC, recaps DESC`);
	return { campaigns: [...rows].map((c) => ({ ...c, platforms: [...plat].filter((p) => p.campaign_id === c.id) })) };
}

const NAME_HINT = 'Nama kampanye 2–60 karakter: huruf, angka, atau _ (tanpa spasi)';
const isDupName = (e) => e?.code === '23505' || e?.cause?.code === '23505';

async function byId(form) {
	const [c] = await db.select().from(campaigns).where(eq(campaigns.id, Number(form.get('id')) || 0));
	return c ?? null;
}

export const actions = {
	create: async ({ request, locals }) => {
		const form = await request.formData();
		const name = cleanCampaignName(form.get('name'));
		if (!name) return fail(400, { error: NAME_HINT });
		try {
			const [{ max }] = await db.execute(sql`SELECT coalesce(max(sort_order), 0)::int AS max FROM campaigns`);
			const [c] = await db.insert(campaigns).values({ name, sortOrder: max + 1 }).returning();
			await logAdmin(locals.user, { action: 'createCampaign', targetType: 'campaign', targetId: c.id, targetLabel: `#${name}` });
		} catch (e) {
			if (isDupName(e)) return fail(400, { error: `Kampanye #${name} sudah ada` });
			throw e;
		}
		let sent = 0;
		if (form.get('notify') === '1')
			sent = await notifyAllUsers({
				type: 'campaign_opened',
				title: `Kampanye baru: #${name}`,
				body: `Kampanye #${name} sudah dibuka. Pilih kampanye ini di form rekap saat mencatat postingan atau panel.`,
				link: '/app/recaps/new'
			});
		return { success: `Kampanye #${name} ditambahkan${sent ? ` · ${sent} user diberi tahu` : ''}` };
	},

	rename: async ({ request, locals }) => {
		const form = await request.formData();
		const c = await byId(form);
		if (!c) return fail(404, { error: 'Kampanye tidak ditemukan' });
		const name = cleanCampaignName(form.get('name'));
		if (!name) return fail(400, { error: NAME_HINT });
		if (name === c.name) return fail(400, { error: 'Nama tidak berubah' });
		try {
			await db.update(campaigns).set({ name }).where(eq(campaigns.id, c.id));
		} catch (e) {
			if (isDupName(e)) return fail(400, { error: `Kampanye #${name} sudah ada` });
			throw e;
		}
		await logAdmin(locals.user, { action: 'renameCampaign', targetType: 'campaign', targetId: c.id, targetLabel: `#${name}`, meta: { before: c.name, after: name } });
		return { success: `#${c.name} diganti menjadi #${name}` };
	},

	// periode kampanye (opsional): rekap di luar periode ditandai di detail rekap
	period: async ({ request, locals }) => {
		const form = await request.formData();
		const c = await byId(form);
		if (!c) return fail(404, { error: 'Kampanye tidak ditemukan' });
		const [startsOn, endsOn] = parsePeriod(form.get('startsOn'), form.get('endsOn'));
		await db.update(campaigns).set({ startsOn, endsOn }).where(eq(campaigns.id, c.id));
		await logAdmin(locals.user, {
			action: 'campaignPeriod',
			targetType: 'campaign',
			targetId: c.id,
			targetLabel: `#${c.name}`,
			meta: { before: [c.startsOn, c.endsOn], after: [startsOn, endsOn] }
		});
		return { success: startsOn || endsOn ? `Periode #${c.name} disimpan` : `Periode #${c.name} dikosongkan` };
	},

	// tutup / buka kembali: kampanye yang ditutup tidak bisa dipilih di form rekap baru
	toggle: async ({ request, locals }) => {
		const form = await request.formData();
		const c = await byId(form);
		if (!c) return fail(404, { error: 'Kampanye tidak ditemukan' });
		if (c.active) {
			const [{ n }] = await db.execute(sql`SELECT count(*)::int AS n FROM campaigns WHERE active AND id <> ${c.id}`);
			if (!n) return fail(400, { error: 'Minimal harus ada satu kampanye aktif' });
		}
		await db.update(campaigns).set({ active: !c.active }).where(eq(campaigns.id, c.id));
		await logAdmin(locals.user, {
			action: c.active ? 'closeCampaign' : 'openCampaign',
			targetType: 'campaign',
			targetId: c.id,
			targetLabel: `#${c.name}`,
			note: String(form.get('note') ?? '').trim() || null
		});
		let sent = 0;
		if (form.get('notify') === '1')
			sent = await notifyAllUsers(
				c.active
					? { type: 'campaign_closed', title: `Kampanye #${c.name} ditutup`, body: 'Rekap baru tidak bisa lagi memakai kampanye ini. Rekap yang sudah ada tetap tersimpan.', link: '/app' }
					: { type: 'campaign_opened', title: `Kampanye #${c.name} dibuka kembali`, body: `Anda bisa kembali memilih #${c.name} di form rekap.`, link: '/app/recaps/new' }
			);
		const msg = c.active ? `Kampanye #${c.name} ditutup` : `Kampanye #${c.name} dibuka kembali`;
		return { success: `${msg}${sent ? ` · ${sent} user diberi tahu` : ''}` };
	}
};
