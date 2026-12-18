// Logika murni perbandingan caption untuk halaman Analisis (tanpa database/env), dipakai issues.js & test.

/** Caption dengan kata lebih sedikit dari ini (di luar tagar, mention, link) = lemah dan tidak dibandingkan */
export const MIN_WORDS = 5;
/** Porsi kata yang sama agar dua caption disebut mirip */
export const NEAR = 0.7;

/** Kata-kata caption; huruf besar, tanda baca, emoji, tagar, mention, dan link diabaikan */
export const captionWords = (text) =>
	text
		.normalize('NFKC')
		.toLowerCase()
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/[#@][\p{L}\p{M}\p{N}_.]+/gu, ' ')
		.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

export const isWeakCaption = (text) => captionWords(text).length < MIN_WORDS;

/** users = dipakai beberapa user · accounts = user sama, berulang di platform yang sama · platforms = user sama, tiap platform sekali (wajar) */
function scopeOf(items) {
	if (new Set(items.map((r) => r.userId)).size > 1) return 'users';
	return new Set(items.map((r) => r.platform)).size < items.length ? 'accounts' : 'platforms';
}

const group = (items) => ({ caption: items[0].caption, scope: scopeOf(items), users: new Set(items.map((r) => r.userId)).size, accounts: new Set(items.map((r) => r.accountId)).size, items });

/**
 * Kelompok caption sama persis & sangat mirip. rows urut dari yang paling dulu diposting, satu baris per postingan:
 * { id, caption, userId, accountId, platform, … }. Hasil: { same, near }, tiap kelompok { caption, scope, users, accounts, items };
 * items kelompok mirip membawa sim = kemiripan dengan caption pertama di kelompoknya (0–1).
 */
export function captionGroups(rows) {
	const texts = new Map();
	for (const r of rows) {
		const words = captionWords(r.caption);
		if (words.length < MIN_WORDS) continue;
		const key = words.join(' ');
		if (!texts.has(key)) texts.set(key, { words: new Set(words), items: [] });
		texts.get(key).items.push(r);
	}
	// tiap teks masuk ke kelompok yang caption pertamanya paling mirip, atau memulai kelompok baru.
	// Dua teks dengan kemiripan >= NEAR pasti berbagi minimal satu dari kata-kata terlangkanya (prefix filtering),
	// jadi cukup kata langka itu yang diindeks; tidak semua pasangan perlu dibandingkan.
	const freq = new Map();
	for (const t of texts.values()) for (const w of t.words) freq.set(w, (freq.get(w) ?? 0) + 1);
	const rare = (words) => [...words].sort((a, b) => freq.get(a) - freq.get(b) || (a < b ? -1 : 1)).slice(0, words.size - Math.ceil(NEAR * words.size) + 1);
	const seeds = [];
	const index = new Map();
	for (const t of texts.values()) {
		const keys = rare(t.words);
		let best = -1;
		let sim = NEAR;
		for (const i of new Set(keys.flatMap((w) => index.get(w) ?? []))) {
			const total = t.words.size + seeds[i].words.size;
			// jumlah kata beda yang masih boleh; lewat dari itu kemiripannya pasti di bawah NEAR
			let spare = t.words.size - (NEAR / (1 + NEAR)) * total + 1e-9;
			if (spare < 0) continue;
			for (const w of t.words) if (!seeds[i].words.has(w) && --spare < 0) break;
			if (spare < 0) continue;
			let n = 0;
			for (const w of t.words) if (seeds[i].words.has(w)) n++;
			const s = n / (total - n);
			if (s >= sim) [best, sim] = [i, s];
		}
		if (best >= 0) seeds[best].texts.push({ ...t, sim });
		else {
			for (const w of keys) index.has(w) ? index.get(w).push(seeds.length) : index.set(w, [seeds.length]);
			seeds.push({ words: t.words, texts: [{ ...t, sim: 1 }] });
		}
	}
	return {
		same: [...texts.values()].filter((t) => t.items.length > 1).map((t) => group(t.items)),
		near: seeds.filter((s) => s.texts.length > 1).map((s) => group(s.texts.flatMap((t) => t.items.map((r) => ({ ...r, sim: t.sim })))))
	};
}
