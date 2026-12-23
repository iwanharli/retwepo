// Logika murni pengambilan engagement (tanpa database/env), dipakai engagement.js & test.
import { embedFor, isCommentUrl, isShareLink, youtubeId } from '../embed.js';

const H = 3600000;
const DAY = 24 * H;
/** Setelah umur postingan sekian hari, engagement berhenti diambil (angka terakhir dibekukan) */
export const STOP_AFTER_DAYS = 30;

/**
 * Sumber engagement dari URL rekap, atau null bila bukan postingan (profil, komentar):
 * { kind: 'x' | 'youtube', id } · { kind: 'page', url } = halaman publik/embed resmi yang dibaca · { kind: 'share' } = link share, urai dulu
 */
export function engagementTarget(platform, url) {
	if (isCommentUrl(url)) return null; // angka di halamannya milik postingan induk, bukan komentar yang direkap
	if (['instagram', 'threads', 'tiktok', 'facebook'].includes(platform)) {
		if (isShareLink(url)) return { kind: 'share' };
		let m;
		if (platform === 'tiktok') {
			m = /tiktok\.com\/@[\w.-]*\/(?:video|photo)\/(\d+)/i.exec(url);
			// postingan foto juga terbaca lewat alamat /video/
			return m ? { kind: 'page', url: `https://www.tiktok.com/@i/video/${m[1]}` } : null;
		}
		const e = embedFor(platform, url);
		if (platform === 'facebook') {
			if (!e) return null; // profil, halaman, atau grup: bukan postingan
			// halaman /reel/ memuat reel lain yang disarankan; /watch/ memuat angka video itu sendiri
			m = /facebook\.com\/(?:reel\/|watch\/?\?(?:.*&)?v=|[^/]+\/videos\/(?:[^/?#]+\/)?)(\d+)/i.exec(url);
			return { kind: 'page', url: m ? `https://www.facebook.com/watch/?v=${m[1]}` : url };
		}
		if (!e) return null;
		const post = e.src.replace(/embed\/(captioned\/)?$|\/embed$/, '');
		// Threads dibaca dari halaman postingan saja: /embed dibatasi (HTTP 429) untuk IP server
		if (platform === 'threads') return { kind: 'page', url: post };
		// post: halaman postingan, sumber angka yang tidak ada di embed (lihat extraStats)
		return { kind: 'page', url: e.src, post };
	}
	if (platform === 'twitter') {
		const e = embedFor('twitter', url);
		return e ? { kind: 'x', id: e.id } : null;
	}
	if (platform === 'youtube') {
		const id = youtubeId(url);
		return id ? { kind: 'youtube', id } : null;
	}
	return null;
}

/**
 * Waktu pengambilan berikutnya menurut umur postingan:
 * < 1 hari tiap 1 jam · < 7 hari tiap 12 jam · < 30 hari tiap 24 jam · setelahnya null (berhenti).
 * Platform yang dibaca dari halaman publik (gentle) lebih jarang: tiap 3 jam · 24 jam · 72 jam.
 * fails: gagal berturut-turut → diundur 1, 2, 4, 8 … jam (maks. 24 jam).
 */
export function nextFetchAt(postedAt, now = new Date(), fails = 0, gentle = false) {
	const age = now.getTime() - new Date(postedAt).getTime();
	if (age >= STOP_AFTER_DAYS * DAY) return null;
	const hours = fails ? Math.min(2 ** (fails - 1), 24) : age < DAY ? (gentle ? 3 : 1) : age < 7 * DAY ? (gentle ? 24 : 12) : gentle ? 72 : 24;
	return new Date(now.getTime() + hours * H);
}

// angka engagement → integer aman untuk kolom integer Postgres; selain angka → null
const int = (v) => {
	const n = typeof v === 'string' ? Number(v) : v;
	return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), 2147483647) : null;
};

/** Caption siap simpan: tanpa karakter nol (ditolak Postgres), dibatasi panjangnya. null = tidak terbaca, '' = memang kosong */
export const cleanCaption = (t) => (typeof t === 'string' ? t.replaceAll('\0', '').trim().slice(0, 5000) : null);

const ENTITIES = { amp: '&', quot: '"', lt: '<', gt: '>', nbsp: ' ' };
/** Potongan HTML → teks biasa */
const htmlText = (h) =>
	h
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(amp|quot|lt|gt|nbsp));/gi, (all, hex, dec, name) => {
			const n = hex ? parseInt(hex, 16) : Number(dec);
			return name ? ENTITIES[name.toLowerCase()] : n <= 0x10ffff ? String.fromCodePoint(n) : all;
		});

/** Statistik dari pratinjau fxtwitter (fromFxTwitter().stats) */
export const xStats = (s) => ({ views: int(s?.views), likes: int(s?.likes), reposts: int(s?.retweets), replies: int(s?.replies) });

/**
 * Alasan post X hilang dari oEmbed resmi (publish.x.com). 403 "not authorized to see this status" = akun
 * ditangguhkan atau privat (X tidak membedakan); 404 = post sudah tidak ada; 200 = masih ada; lainnya tidak diketahui.
 */
export function xGoneReason(status, body) {
	if (status === 200) return 'alive';
	if (status === 403 && /not authorized to see this status/i.test(body)) return 'suspended';
	return status === 404 ? 'deleted' : null;
}

/** Respons YouTube Data API videos.list (part=statistics,snippet) → Map id → { stats, caption }. Video yang tidak ada/privat tidak ikut. */
export function youtubeVideos(body) {
	const out = new Map();
	for (const v of body?.items ?? []) {
		const s = v?.statistics;
		if (typeof v?.id !== 'string' || !s) continue;
		const caption = v.snippet ? cleanCaption(`${v.snippet.title ?? ''}\n${v.snippet.description ?? ''}`) : null;
		out.set(v.id, { stats: { views: int(s.viewCount), likes: int(s.likeCount), reposts: null, replies: int(s.commentCount) }, caption });
	}
	return out;
}

/** Angka di halaman → integer: "1,234" · "12.3K" · "1M". Bukan angka → null */
export function parseCount(text) {
	const m = /^([\d.,]+)\s*([KMB])?$/i.exec(String(text ?? '').trim());
	if (!m) return null;
	return int(m[2] ? Number(m[1].replace(/,/g, '')) * { K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] : Number(m[1].replace(/[.,]/g, '')));
}

// Pembaca halaman publik → { state, stats?, caption? }. Halaman yang tidak dikenali = error (bukan notfound),
// supaya perubahan tampilan atau pembatasan platform tidak menandai postingan sebagai terhapus.

/** TikTok: JSON di halaman video */
export function tiktokPage(html) {
	const m = /__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
	let d;
	try {
		d = JSON.parse(m[1]).__DEFAULT_SCOPE__['webapp.video-detail'];
	} catch {}
	if (!d) return { state: 'error' };
	const item = d.itemInfo?.itemStruct;
	const s = item?.stats;
	if (s) return { state: 'ok', stats: { views: int(s.playCount), likes: int(s.diggCount), reposts: int(s.shareCount), replies: int(s.commentCount) }, caption: cleanCaption(item.desc) };
	// 10204 = item doesn't exist; kode lain mis. privat
	if (d.statusCode === 10204) return { state: 'notfound', reason: /exist/i.test(d.statusMsg ?? '') ? 'deleted' : null };
	// 10216 = video privat, 10222 = akun privat
	return d.statusCode ? { state: 'blocked', reason: [10216, 10222].includes(d.statusCode) ? 'private' : null } : { state: 'error' };
}

/** Instagram: embed resmi. views hanya untuk video; embed yang ditolak bisa berarti dihapus, privat, atau embed dimatikan */
export function instagramPage(html) {
	const json = (key) => int(new RegExp(`${key}\\\\*":\\s*(?:\\{\\\\*"count\\\\*":)?(\\d+)`).exec(html)?.[1]);
	const social = /class="SocialProof"[^>]*>([\s\S]{0,1500})/.exec(html)?.[1].replace(/<[^>]+>/g, ' ');
	const likes = json('edge_liked_by') ?? parseCount(/^\s*([\d.,]+\s*[KMB]?)\s+likes?\b/i.exec(social ?? '')?.[1]);
	const stats = { views: json('video_view_count'), likes, reposts: null, replies: json('edge_media_to_comment') };
	// isi caption setelah nama akun, sebelum daftar komentar; embed utuh tanpa blok caption = caption kosong
	const cap = /class="Caption"[^>]*>\s*<a class="CaptionUsername"[^>]*>[^<]*<\/a>([\s\S]*?)<\/?div/.exec(html)?.[1];
	const caption = cap !== undefined ? cleanCaption(htmlText(cap)) : /class="Footer"/.test(html) && !/class="Caption"/.test(html) ? '' : null;
	if (stats.views !== null || stats.likes !== null) return { state: 'ok', stats, caption };
	return { state: /EmbedBroken|EmbedIsBroken/.test(html) ? 'blocked' : 'error' };
}

/** JSON di <script type="application/json"> halaman → setiap objek diberikan ke visit(objek, kunci) */
function walkJson(html, visit) {
	const walk = (o, key) => {
		if (!o || typeof o !== 'object') return;
		visit(o, key);
		for (const k in o) walk(o[k], k);
	};
	for (const m of html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
		try {
			walk(JSON.parse(m[1]), '');
		} catch {}
	}
}

/**
 * Threads: JSON halaman postingan (url = …/post/KODE). Halaman juga memuat postingan lain, jadi yang dipakai hanya objek
 * dengan kode itu. Views tidak menempel di objeknya: dipakai hanya bila halaman memuat tepat satu nilai.
 * Postingan tidak ada di halaman = error (halaman yang hilang & yang dibatasi tampak sama).
 */
export function threadsPage(html, url) {
	const code = /\/post\/([\w-]+)/.exec(url ?? '')?.[1];
	const found = [];
	walkJson(html, (o) => {
		if (code && o.code === code && 'like_count' in o) found.push(o);
	});
	if (found.length !== 1) return { state: 'error' };
	const p = found[0];
	const v = new Set([...html.matchAll(/"view_counts":(\d+)/g)].map((m) => m[1]));
	const stats = { views: v.size === 1 ? int([...v][0]) : null, likes: int(p.like_count), replies: int(p.text_post_app_info?.direct_reply_count), reposts: int(p.text_post_app_info?.repost_count) };
	return { state: 'ok', stats, caption: cleanCaption(p.caption?.text ?? '') };
}

/**
 * Pelengkap dari halaman postingan untuk angka yang tidak ada di embed:
 * Instagram → likes & komentar dari deskripsi pratinjau ("12 likes, 3 comments - …").
 */
export function extraStats(platform, html) {
	const m = /property="og:description" content="([\d.,]+[KMB]?) likes?, ([\d.,]+[KMB]?) comments?\b/i.exec(html);
	return m ? { likes: parseCount(m[1]), replies: parseCount(m[2]) } : {};
}

/** Isi angka yang masih kosong dengan pelengkap; embed yang ditolak tetap ok bila pelengkapnya punya likes */
export function mergeStats(res, extra) {
	if (res.state !== 'ok' && (extra.likes ?? null) === null) return res;
	const stats = { views: null, likes: null, reposts: null, replies: null, ...res.stats };
	for (const k in extra) stats[k] ??= extra[k];
	return { ...res, state: 'ok', stats };
}

/**
 * Facebook: JSON di halaman postingan / video publik. Halaman juga memuat angka komentar & video lain, jadi yang dipakai hanya
 * ringkasan reaksi postingan atau feedback video utama; bila kandidatnya lebih dari satu → error, tidak ditebak.
 */
export function facebookPage(html) {
	const found = new Map();
	walkJson(html, (o, key) => {
		const post = key === 'comet_ufi_summary_and_actions_renderer' ? o.feedback : null;
		const video = key === 'data' && o.feedback?.video_view_count_renderer ? o.feedback : null;
		const f = post ?? video;
		if (f?.reaction_count) {
			const num = (v) => int(v && typeof v === 'object' ? (v.count ?? v.total_count) : v);
			const old = found.get(f.id) ?? {};
			const now = {
				// play_count = angka views yang ditampilkan Facebook
				views: num(f.video_view_count_renderer?.feedback?.play_count) ?? num(f.video_view_count_renderer?.feedback?.video_view_count),
				likes: num(f.reaction_count),
				reposts: num(f.share_count),
				replies: num(f.total_comment_count) ?? num(f.comment_rendering_instance?.comments)
			};
			for (const k in now) now[k] ??= old[k] ?? null;
			found.set(f.id, now);
		}
	});
	if (found.size === 1) return { state: 'ok', stats: [...found.values()][0] };
	return { state: !found.size && /isn't available|content isn&#039;t available/i.test(html) ? 'blocked' : 'error' };
}
