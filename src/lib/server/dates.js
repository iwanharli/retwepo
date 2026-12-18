import { TZ } from '#lib/constants.js';

const DAY = 86400000;

/** YYYY-MM-DD menurut zona Asia/Jakarta */
export function ymd(d = new Date()) {
	return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
}

/** Awal hari (00:00 WIB) sebagai Date */
export function startOfDay(s) {
	return new Date(`${s}T00:00:00+07:00`);
}

export function addDays(s, n) {
	return ymd(new Date(startOfDay(s).getTime() + n * DAY + 12 * 3600000));
}

/**
 * Baca ?from=&to= (inklusif) dengan default 30 hari terakhir.
 * Hasil: { from, to, start, end (eksklusif), days, prevStart, prevEnd }
 */
export function parseRange(url, defaultDays = 30) {
	const re = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
	let to = url.searchParams.get('to');
	let from = url.searchParams.get('from');
	if (!re.test(to ?? '')) to = ymd();
	if (!re.test(from ?? '')) from = addDays(to, -(defaultDays - 1));
	if (from > to) [from, to] = [to, from];

	const start = startOfDay(from);
	const end = startOfDay(addDays(to, 1));
	const days = Math.round((end - start) / DAY);
	return {
		from,
		to,
		start,
		end,
		days,
		prevStart: new Date(start.getTime() - days * DAY),
		prevEnd: start
	};
}

/**
 * Jam GMT+7 "HH:MM" atau jam bulat "H" → menit sejak 00.00 (null bila tidak valid).
 * Jam bulat sebagai batas akhir mencakup seluruh jamnya: "17" → 17.59.
 */
export function parseClock(v, end = false) {
	const m = /^([01]?\d|2[0-3])(?:[:.]([0-5]\d))?$/.exec(v ?? '');
	if (!m) return null;
	return Number(m[1]) * 60 + (m[2] !== undefined ? Number(m[2]) : end ? 59 : 0);
}

/**
 * Nilai filter jam untuk form: jam bulat "8" → 8 (cocok dengan pilihan dropdown jam),
 * "8.30"/"08:30" → "08:30"; tidak valid → null.
 */
export function clockValue(v) {
	const m = parseClock(v);
	if (m === null) return null;
	return /^\d{1,2}$/.test(v) ? Number(v) : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Nilai input datetime-local "YYYY-MM-DDTHH:mm" (WIB) → Date; kosong / tidak valid → null */
export function parsePostedAt(raw) {
	const m = /^(\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))T([01]\d|2[0-3]):[0-5]\d$/.exec(String(raw ?? ''));
	if (!m) return null;
	const d = new Date(`${raw}:00+07:00`);
	// tanggal mustahil (mis. 31 Februari) bergeser bulan → tolak
	return ymd(d) === m[1] ? d : null;
}

/** Dua waktu jatuh di menit yang sama (input datetime-local hanya sampai menit) */
export const sameMinute = (a, b) => Math.floor(new Date(a).getTime() / 60000) === Math.floor(new Date(b).getTime() / 60000);

/** Daftar YYYY-MM-DD dari `from` sampai `to` (inklusif) */
export function dayList(from, to) {
	const out = [];
	for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
	return out;
}

/** Periode kampanye dari form: tanggal YYYY-MM-DD valid atau null; terbalik ditukar */
export function parsePeriod(from, to) {
	const ok = (v) => {
		const s = String(v ?? '').trim();
		return /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(new Date(`${s}T12:00:00+07:00`)) === s ? s : null;
	};
	const a = ok(from);
	const b = ok(to);
	return a && b && a > b ? [b, a] : [a, b];
}
