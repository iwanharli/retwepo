import { parseRange } from '#lib/server/dates.js';
import { adminStats, campaignStats, engagementStats, MIN_AVG } from '#lib/server/stats.js';
import { parsePlatforms } from '#lib/constants.js';
import { listCampaigns } from '#lib/server/campaigns.js';

// ?tab= bagian halaman statistik
const TABS = ['ringkasan', 'engagement', 'pengguna', 'waktu', 'kampanye'];

export async function load({ url }) {
	const range = parseRange(url);
	const tab = TABS.includes(url.searchParams.get('tab')) ? url.searchParams.get('tab') : 'ringkasan';
	const platforms = parsePlatforms(url.searchParams);
	const campaigns = await listCampaigns();
	const rank = ['views', 'likes', 'reposts', 'comments', 'avg_views'].includes(url.searchParams.get('rank')) ? url.searchParams.get('rank') : 'total';
	const campaign = campaigns.find((c) => c.id === Number(url.searchParams.get('campaign')))?.id ?? null;
	const [stats, cstats, estats] = await Promise.all([
		adminStats({ ...range, platforms, campaign, rank }),
		tab === 'kampanye' ? campaignStats({ ...range, platforms }) : null,
		tab === 'engagement' ? engagementStats({ ...range, platforms, campaign }) : null
	]);
	return { range: { from: range.from, to: range.to, days: range.days }, tab, platforms, campaign, campaigns, stats, cstats, estats, rank, minAvg: MIN_AVG, query: url.search };
}
