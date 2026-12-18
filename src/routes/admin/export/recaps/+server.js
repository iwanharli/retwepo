import { error } from '@sveltejs/kit';
import { recapFilters, allRecaps, listRecaps, recapSummaryByUser } from '#lib/server/recaps.js';
import { ymd } from '#lib/server/dates.js';
import { campaignTag, exportResponse, wib } from '#lib/server/export-common.js';
import { PLATFORMS, EXPORT_COLUMNS, EXPORT_MAX_ROWS } from '#lib/constants.js';

/**
 * Export rekap ke CSV.
 * Parameter: filter yang sama dengan halaman Semua Rekap, plus
 *   mode=detail|summary, col=<key> (berulang, mode detail), sep=comma|semicolon
 */
export async function GET({ url }) {
	const p = url.searchParams;
	const { f, where } = recapFilters(url);
	const sep = p.get('sep') === 'comma' ? ',' : ';'; // default titik koma, sama dengan export lain
	const range = `${await campaignTag(f.campaign)}-${f.from || f.to ? `${f.from ?? 'awal'}_${f.to ?? ymd()}` : 'semua'}`;

	// ringkasan per user (pembayaran); summary_campaign = dipisah per kampanye
	const mode = p.get('mode');
	if (mode === 'summary' || mode === 'summary_campaign') {
		const perCampaign = mode === 'summary_campaign';
		const rows = await recapSummaryByUser(where, { perCampaign });
		return exportResponse(
			url,
			{ title: perCampaign ? 'Ringkasan rekap per kampanye' : 'Ringkasan rekap (pembayaran)', filename: `ringkasan-rekap${perCampaign ? '-per-kampanye' : ''}${range}.csv` },
			[...(perCampaign ? ['Kampanye'] : []), 'Nickname', 'Email', 'E-wallet', 'Nomor e-wallet', 'Total rekap', 'Postingan', 'Panel', 'Duplikat', 'Total tanpa duplikat', 'Akun dipakai', 'Hari aktif', 'Total views', 'Total likes', 'Rekap pertama (WIB)', 'Rekap terakhir (WIB)'],
			rows.map((r) => [...(perCampaign ? [`#${r.campaign}`] : []), r.nickname, r.email, r.ewalletProvider, r.ewalletNumber, r.total, r.posts, r.replies, r.duplicates, r.total - r.duplicates, r.accounts, r.activeDays, r.views, r.likes, wib(r.firstAt), wib(r.lastAt)]),
			sep
		);
	}

	const valid = new Set(EXPORT_COLUMNS.map((c) => c.key));
	// tanpa duplikat: ?col= berulang tidak bisa menggandakan kolom
	let cols = [...new Set(p.getAll('col'))].filter((c) => valid.has(c));
	if (!cols.length) cols = EXPORT_COLUMNS.filter((c) => c.default).map((c) => c.key);

	const DEF = {
		id: [['ID'], (r) => [r.id]],
		posted_at: [['Waktu posting (WIB)'], (r) => [wib(r.postedAt)]],
		nickname: [['Nickname'], (r) => [r.nickname]],
		email: [['Email'], (r) => [r.email]],
		ewallet: [['E-wallet', 'Nomor e-wallet'], (r) => [r.ewalletProvider, r.ewalletNumber]],
		campaign: [['Kampanye'], (r) => [`#${r.campaign}`]],
		platform: [['Platform'], (r) => [PLATFORMS[r.platform].label]],
		username: [['Username'], (r) => [r.username]],
		type: [['Tipe'], (r) => [r.type === 'post' ? 'Postingan' : 'Panel']],
		url: [['URL'], (r) => [r.url]],
		dup: [['Duplikat'], (r) => [r.isDup ? 'Ya' : '']],
		target_url: [['URL dibalas'], (r) => [r.targetUrl]],
		screenshot: [['Screenshot'], (r) => [r.screenshotPath ? `${url.origin}/uploads/${r.screenshotPath}` : '']],
		note: [['Catatan'], (r) => [r.note]],
		created_at: [['Dicatat (WIB)'], (r) => [wib(r.createdAt)]],
		edited_at: [['Diedit (WIB)'], (r) => [wib(r.editedAt)]],
		engagement: [['Views', 'Likes', 'Repost', 'Balasan/komentar', 'Engagement diperbarui (WIB)'], (r) => [r.views, r.likes, r.reposts, r.replies, wib(r.engAt)]]
	};

	// pratinjau cukup 5 baris + jumlah, tanpa memuat semua rekap
	const { rows, total } = p.get('format') === 'preview' ? await listRecaps(where, 1, 5) : { rows: await allRecaps(where, EXPORT_MAX_ROWS + 1) };
	// ambil satu baris lebih untuk tahu bila hasil melebihi batas
	if (rows.length > EXPORT_MAX_ROWS)
		error(400, `Hasil export lebih dari ${EXPORT_MAX_ROWS.toLocaleString('id-ID')} baris. Persempit filter (rentang tanggal, kampanye, atau platform).`);
	return exportResponse(
		url,
		{ title: 'Detail rekap', filename: `rekap${range}.csv`, total },
		cols.flatMap((c) => DEF[c][0]),
		rows.map((r) => cols.flatMap((c) => DEF[c][1](r))),
		sep
	);
}
