import { error, json } from '@sveltejs/kit';
import { refreshEngagement } from '#lib/server/engagement.js';
import { hit } from '#lib/server/ratelimit.js';

/** Admin: ambil ulang engagement satu rekap sekarang (X & YouTube) */
export async function POST({ params, locals }) {
	if (!hit(`engagement:${locals.user.id}`, 30, 60_000).ok) error(429, 'Terlalu sering, coba lagi sebentar');
	const res = await refreshEngagement(Number(params.id) || 0);
	if (!res) error(400, 'Engagement rekap ini tidak bisa diambil (hanya X & YouTube dengan URL postingan)');
	return json(res);
}
