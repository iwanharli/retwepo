<script>
	import { pageScroller } from '#lib/scroller.js';
	import { fade } from 'svelte/transition';
	import { page } from '$app/state';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto, preloadData } from '$app/navigation';
	import { X, LoaderCircle, Maximize, ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { PLATFORMS, adminUserHref } from '#lib/constants.js';
	import RecapDetail from './RecapDetail.svelte';
	import MediaStage from './MediaStage.svelte';

	/**
	 * Bungkus daftar rekap: klik link `{detailBase}/{id}` di dalamnya membuka detail di panel samping
	 * (shallow routing — URL tetap /…/recaps/{id}, refresh = halaman detail penuh).
	 * showOwner: tampilkan kartu pemilik (admin); actions: tombol aksi (snippet, menerima r & close)
	 */
	let { detailBase, showOwner = false, actions = null, children } = $props();

	let loadingHref = $state(null);
	// layar lebar: media tampil di panggung kiri drawer, bukan di dalam drawer
	const stage = new MediaQuery('min-width: 1180px');
	const data = $derived(page.state.recap ?? null);
	const r = $derived(data?.r);
	const href = $derived(r ? `${detailBase}/${r.id}` : loadingHref);
	const open = $derived(Boolean(r || loadingHref));

	let list = $state();
	let body = $state();

	// path detail rekap dari elemen link/kartu; null bila bukan link detail
	function detailPath(el) {
		if (el.getAttribute('target')) return null;
		const path = new URL(el.getAttribute('href') ?? el.getAttribute('data-href'), location.href).pathname;
		return /^(.*)\/\d+$/.exec(path)?.[1] === detailBase ? path : null;
	}

	// replace: pindah rekap di dalam drawer tanpa menambah riwayat (tutup = kembali ke daftar)
	async function show(path, replace = false) {
		loadingHref = path;
		const res = await preloadData(path);
		if (loadingHref !== path) return; // ditutup sebelum selesai memuat
		loadingHref = null;
		if (res.type === 'loaded' && res.status === 200) {
			const { r, history, ctx } = res.data;
			await goto(path, { shallow: true, replaceState: replace, state: { recap: { r, history, ctx } } });
			body?.scrollTo(0, 0);
		} else goto(path);
	}

	function handle(e, replace) {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		// link detail, atau seluruh kartu (data-href) selama yang diklik bukan link/tombol lain di dalamnya
		const a = /** @type {Element} */ (e.target).closest('a[href], button, [data-href]');
		if (!a || a.tagName === 'BUTTON') return;
		const path = detailPath(a);
		if (!path) return;
		e.preventDefault();
		show(path, replace);
	}

	// urutan rekap di daftar: kartu masonry memakai data-order (urutan DOM-nya per kolom), tabel memakai urutan DOM
	const paths = () => {
		const seen = new Map();
		[...(list?.querySelectorAll('a[href], [data-href]') ?? [])].forEach((el, i) => {
			const p = detailPath(el);
			const o = Number(el.closest('[data-order]')?.getAttribute('data-order') ?? i);
			if (p && !(seen.get(p) <= o)) seen.set(p, o);
		});
		return [...seen].sort((a, b) => a[1] - b[1]).map(([p]) => p);
	};
	let nav = $state({ prev: null, next: null, pos: 0, total: 0 });
	$effect(() => {
		if (!r) return;
		const all = paths();
		const i = all.indexOf(href);
		nav = { prev: all[i - 1] ?? null, next: i < 0 ? null : (all[i + 1] ?? null), pos: i + 1, total: all.length };
	});
	const step = (p) => p && show(p, true);

	// kunci scroll halaman selama drawer terbuka: halaman di belakang tidak ikut bergerak (dan tidak memicu infinite scroll);
	// scrollbar-gutter menjaga lebar halaman agar tidak bergeser saat scrollbar hilang
	$effect(() => {
		if (!open) return;
		const s = pageScroller().style;
		const prev = [s.overflow, s.scrollbarGutter];
		s.overflow = 'hidden';
		s.scrollbarGutter = 'stable';
		return () => ([s.overflow, s.scrollbarGutter] = prev);
	});

	function close() {
		if (data) history.back();
		loadingHref = null;
	}

	function onkeydown(e) {
		// Escape milik dialog/lightbox di atas panel ditangani komponen itu sendiri
		if (!open || document.querySelector('[role=alertdialog],[data-dialog-content]')) return;
		if (e.key === 'Escape') close();
		// ← → pindah rekap, kecuali saat mengetik
		else if (r && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest?.('input, textarea, select, [contenteditable]')) {
			e.preventDefault();
			step(e.key === 'ArrowLeft' ? nav.prev : nav.next);
		}
	}
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div bind:this={list} onclick={(e) => handle(e, false)}>{@render children()}</div>

{#if r && stage.current}<MediaStage {r} right={700} />{/if}

{#if open}
	<button type="button" class="fixed inset-0 z-50 bg-slate-900/55" transition:fade={{ duration: 180 }} onclick={close} aria-label="Tutup detail"></button>
{/if}
<div
	role="dialog"
	aria-modal="true"
	aria-label="Detail rekap"
	class="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col overflow-hidden bg-slate-50 shadow-2xl transition-transform duration-300 ease-out sm:inset-y-3 sm:right-3 sm:rounded-2xl {open ? 'translate-x-0' : 'pointer-events-none translate-x-[110%]'}"
	inert={!open}
>
	<div class="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
		<div class="min-w-0 flex-1">
			<h2 class="truncate text-base font-semibold">{r ? `@${r.username}` : 'Detail rekap'}</h2>
			{#if r}<p class="text-xs text-slate-500">{PLATFORMS[r.platform]?.label} · rekap #{r.id}</p>{/if}
		</div>
		{#if r && nav.total > 1}
			<div class="flex items-center gap-0.5">
				<button type="button" class="btn btn-ghost btn-icon" disabled={!nav.prev} onclick={() => step(nav.prev)} title="Rekap sebelumnya (←)" aria-label="Rekap sebelumnya"><ChevronLeft /></button>
				{#if nav.pos}<span class="min-w-12 text-center text-xs text-slate-500 tabular-nums">{nav.pos} / {nav.total}</span>{/if}
				<button type="button" class="btn btn-ghost btn-icon" disabled={!nav.next} onclick={() => step(nav.next)} title="Rekap berikutnya (→)" aria-label="Rekap berikutnya"><ChevronRight /></button>
			</div>
		{/if}
		{#if r}<a {href} class="btn btn-ghost btn-icon" title="Buka halaman penuh" aria-label="Buka halaman penuh"><Maximize /></a>{/if}
		<button type="button" class="btn btn-ghost btn-icon -mr-2" onclick={close} aria-label="Tutup"><X /></button>
	</div>

	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div bind:this={body} class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5" onclick={(e) => handle(e, true)}>
		{#if r}
			<RecapDetail {r} history={data.history} ctx={data.ctx} link={page.url.origin + href} engagementUrl={detailBase.startsWith('/admin') ? `${href}/engagement` : null} ownerHref={showOwner ? adminUserHref(r.userId, r.userStatus) : null} compact media={!stage.current} />
		{:else if open}
			<div class="flex items-center justify-center gap-2 py-24 text-sm text-slate-500"><LoaderCircle class="size-4 animate-spin" /> Memuat detail…</div>
		{/if}
	</div>

	{#if r && actions}
		<div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">{@render actions(r, close)}</div>
	{/if}
</div>
