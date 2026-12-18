import { reviewRecaps } from '#lib/server/issues.js';
import { listCampaigns } from '#lib/server/campaigns.js';

// hapus / pulihkan rekap sama dengan halaman Semua Rekap
export { actions } from '../recaps/+page.server.js';

export async function load({ url }) {
	const [review, campaigns] = await Promise.all([reviewRecaps(url), listCampaigns()]);
	return { ...review, campaigns, view: url.searchParams.get('view') === 'list' ? 'list' : 'grid' };
}
