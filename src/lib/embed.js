// Media asli postingan rekap lewat fitur embed resmi tiap platform; X lewat fxtwitter (lihat /app/media/x).
// Murni: hanya membaca URL, dipakai di browser & server.

/** ID video YouTube dari alamat watch, shorts, live, embed atau youtu.be */
export function youtubeId(url) {
	return /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(url ?? '')?.[1] ?? null;
}

/** Link share pendek yang harus diurai dulu ke URL aslinya (lihat /app/media/resolve) */
export const isShareLink = (url) =>
	/^https?:\/\/(?:(?:vt|vm)\.tiktok\.com\/|(?:www\.)?tiktok\.com\/t\/|(?:www\.)?threads\.(?:com|net)\/share\/|(?:www\.|m\.)?facebook\.com\/share\/|fb\.watch\/|fb\.me\/|(?:www\.)?instagram\.com\/share\/)/i.test(url ?? '');

/** Link ke sebuah komentar (Facebook, YouTube), bukan ke postingannya */
export const isCommentUrl = (url) => /[?&](?:comment_id|lc)=/.test(url ?? '');

/**
 * Cara menampilkan media asli sebuah URL rekap, atau null bila platform/URL tidak mendukung.
 * { kind: 'x', id } — dibaca lewat fxtwitter
 * { kind: 'iframe', src, ratio?, height?, maxW } — player/embed resmi:
 *   ratio = rasio tetap (player video); height = tinggi awal (embed kartu, disesuaikan bila embed melaporkan tingginya)
 */
export function embedFor(platform, url) {
	if (!url) return null;
	let m;
	switch (platform) {
		case 'twitter':
			m = /(?:x|twitter)\.com\/[^/?#]+\/status(?:es)?\/(\d+)/i.exec(url);
			return m ? { kind: 'x', id: m[1] } : null;
		case 'youtube': {
			const id = youtubeId(url);
			if (!id) return null;
			const short = /\/shorts\//i.test(url);
			return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, ratio: short ? '9 / 16' : '16 / 9', maxW: short ? 360 : 960 };
		}
		case 'tiktok':
			m = /tiktok\.com\/@[\w.-]+\/(video|photo)\/(\d+)/i.exec(url);
			if (!m) return null;
			return m[1] === 'video'
				? { kind: 'iframe', src: `https://www.tiktok.com/player/v1/${m[2]}?description=1&music_info=1&rel=0`, ratio: '9 / 16', maxW: 360 }
				: { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${m[2]}`, ratio: '9 / 16', maxW: 340 };
		case 'instagram':
			m = /instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i.exec(url);
			return m ? { kind: 'iframe', src: `https://www.instagram.com/${m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase()}/${m[2]}/embed/captioned/`, height: 720, maxW: 480 } : null;
		case 'threads':
			m = /threads\.(?:com|net)\/(@[\w.]+\/post\/[\w-]+)/i.exec(url);
			return m ? { kind: 'iframe', src: `https://www.threads.com/${m[1]}/embed`, height: 560, maxW: 480 } : null;
		case 'facebook': {
			// hanya postingan / video; tautan profil atau share yang belum diurai tidak bisa disematkan
			if (!/facebook\.com\/|fb\.watch\//i.test(url) || isShareLink(url) || /facebook\.com\/(?:profile\.php|people\/|(?!(?:story|permalink|photo)\.php|watch\b)[^/?#]+\/?(?:[?#]|$))/i.test(url)) return null;
			const video = /\/(videos|reel|watch)\b|fb\.watch/i.test(url);
			return { kind: 'iframe', src: `https://www.facebook.com/plugins/${video ? 'video' : 'post'}.php?href=${encodeURIComponent(url)}&show_text=true&width=500`, height: video ? 560 : 640, maxW: 500 };
		}
	}
	return null;
}
