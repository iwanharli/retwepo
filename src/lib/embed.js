// Media asli postingan rekap lewat fitur embed resmi tiap platform; X lewat fxtwitter (lihat /app/media/x).
// Murni: hanya membaca URL, dipakai di browser & server.

/** ID video YouTube dari alamat watch, shorts, live, embed atau youtu.be */
export function youtubeId(url) {
	return /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(url ?? '')?.[1] ?? null;
}

/**
 * Cara menampilkan media asli sebuah URL rekap, atau null bila platform/URL tidak mendukung.
 * { kind: 'x', id } — dibaca lewat fxtwitter
 * { kind: 'iframe', src, tall } — player/embed resmi; tall = konten tegak (9:16) atau kartu panjang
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
			return id
				? {
						kind: 'iframe',
						src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
						tall: /\/shorts\//i.test(url)
					}
				: null;
		}
		case 'tiktok':
			m = /tiktok\.com\/@[\w.-]+\/(video|photo)\/(\d+)/i.exec(url);
			if (!m) return null;
			return {
				kind: 'iframe',
				src: m[1] === 'video' ? `https://www.tiktok.com/player/v1/${m[2]}?description=1&music_info=1&rel=0` : `https://www.tiktok.com/embed/v2/${m[2]}`,
				tall: true
			};
		case 'instagram':
			m = /instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i.exec(url);
			return m
				? {
						kind: 'iframe',
						src: `https://www.instagram.com/${m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase()}/${m[2]}/embed/captioned/`,
						tall: true
					}
				: null;
		case 'threads':
			m = /threads\.(?:com|net)\/(@[\w.]+\/post\/[\w-]+)/i.exec(url);
			return m
				? {
						kind: 'iframe',
						src: `https://www.threads.com/${m[1]}/embed`,
						tall: true
					}
				: null;
		case 'facebook': {
			if (!/facebook\.com\/|fb\.watch\//i.test(url)) return null;
			const video = /\/(videos|reel|watch)\b|fb\.watch/i.test(url);
			const href = encodeURIComponent(url);
			return {
				kind: 'iframe',
				src: `https://www.facebook.com/plugins/${video ? 'video' : 'post'}.php?href=${href}&show_text=true&width=500`,
				tall: true
			};
		}
	}
	return null;
}
