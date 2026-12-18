import { listUsers } from '#lib/server/users.js';
import { listCampaigns } from '#lib/server/campaigns.js';
import { userActions } from '#lib/server/admin-actions.js';

// User yang sudah disetujui (termasuk yang sedang ditangguhkan)
export async function load({ url }) {
	const [list, campaigns] = await Promise.all([
		listUsers(url, { statuses: ['approved', 'suspended'], defaultStatus: 'approved', defaultSort: { key: 'month', dir: 'desc' } }),
		listCampaigns()
	]);
	return { ...list, campaigns };
}

export const actions = userActions;
