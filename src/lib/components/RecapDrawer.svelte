<script>
	import { fade } from 'svelte/transition';
	import { page } from '$app/state';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto, preloadData } from '$app/navigation';
	import { X, LoaderCircle, Maximize } from '@lucide/svelte';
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

	async function onclick(e) {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		// link detail, atau seluruh kartu (data-href) selama yang diklik bukan link/tombol lain di dalamnya
		const a = /** @type {Element} */ (e.target).closest('a[href], button, [data-href]');
		if (!a || a.tagName === 'BUTTON' || a.getAttribute('target')) return;
		const path = new URL(a.getAttribute('href') ?? a.getAttribute('data-href'), location.href).pathname;
		if (/^(.*)\/\d+$/.exec(path)?.[1] !== detailBase) return;
		e.preventDefault();
		loadingHref = path;
		const res = await preloadData(path);
		if (loadingHref !== path) return; // ditutup sebelum selesai memuat
		loadingHref = null;
		if (res.type === 'loaded' && res.status === 200) goto(path, { shallow: true, state: { recap: { r: res.data.r, history: res.data.history } } });
		else goto(path);
	}

	function close() {
		if (data) history.back();
		loadingHref = null;
	}

	function onkeydown(e) {
		// Escape milik dialog/lightbox di atas panel ditangani komponen itu sendiri
		if (open && e.key === 'Escape' && !document.querySelector('[role=alertdialog],[data-dialog-content]')) close();
	}
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div {onclick}>{@render children()}</div>

{#if r && stage.current}<MediaStage {r} right={700} />{/if}

{#if open}
	<button type="button" class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px]" transition:fade={{ duration: 180 }} onclick={close} aria-label="Tutup detail"></button>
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
		{#if r}<a {href} class="btn btn-ghost btn-icon" title="Buka halaman penuh" aria-label="Buka halaman penuh"><Maximize /></a>{/if}
		<button type="button" class="btn btn-ghost btn-icon -mr-2" onclick={close} aria-label="Tutup"><X /></button>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
		{#if r}
			<RecapDetail {r} history={data.history} ownerHref={showOwner ? adminUserHref(r.userId, r.userStatus) : null} compact media={!stage.current} />
		{:else if open}
			<div class="flex items-center justify-center gap-2 py-24 text-sm text-slate-500"><LoaderCircle class="size-4 animate-spin" /> Memuat detail…</div>
		{/if}
	</div>

	{#if r && actions}
		<div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">{@render actions(r, close)}</div>
	{/if}
</div>
