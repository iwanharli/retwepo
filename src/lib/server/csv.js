/** sep: ',' (standar) atau ';' (Excel dengan setelan regional Indonesia) */
function cell(v, sep) {
	if (v === null || v === undefined) return '';
	let s = v instanceof Date ? v.toISOString() : String(v);
	// teks dari user yang diawali = + - @ (atau tab/CR) dibaca Excel sebagai rumus → paksa jadi teks
	if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
	return s.includes(sep) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV dengan BOM UTF-8 agar terbaca benar di Excel */
export function csvResponse(filename, header, rows, sep = ',') {
	const body = [header, ...rows].map((r) => r.map((v) => cell(v, sep)).join(sep)).join('\r\n');
	return new Response('﻿' + body, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${filename}"`
		}
	});
}
