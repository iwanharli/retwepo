import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { socialAccounts } from '#lib/server/db/schema.js';
import { reviewRecaps } from '#lib/server/issues.js';
import { listCampaigns } from '#lib/server/campaigns.js';

// hapus / pulihkan rekap sama dengan halaman Semua Rekap
export { actions } from '../recaps/+page.server.js';

export async function load({ url }) {
	const [review, campaigns] = await Promise.all([reviewRecaps(url), listCampaigns()]);
	// ?account=ID (dari daftar akun ditangguhkan) tampil sebagai chip yang bisa dihapus
	const [filterAccount] = review.f.account
		? await db.select({ id: socialAccounts.id, platform: socialAccounts.platform, username: socialAccounts.username }).from(socialAccounts).where(eq(socialAccounts.id, review.f.account))
		: [];
	return { ...review, campaigns, filterAccount: filterAccount ?? null, view: url.searchParams.get('view') === 'list' ? 'list' : 'grid' };
}
