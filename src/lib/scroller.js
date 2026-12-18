/**
 * Elemen yang menggulir isi halaman: di layar lebar area di bawah topbar (<main id="scroller"> di Shell),
 * di layar kecil jendela browser.
 */
export function pageScroller() {
	const el = document.getElementById('scroller');
	return el && getComputedStyle(el).overflowY !== 'visible' ? el : document.documentElement;
}
