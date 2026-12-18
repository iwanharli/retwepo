import { json } from '@sveltejs/kit';
import { reviewRecaps } from '#lib/server/issues.js';

// Halaman berikutnya untuk infinite scroll di Analisis (admin)
export async function GET({ url }) {
	return json((await reviewRecaps(url)).list);
}
