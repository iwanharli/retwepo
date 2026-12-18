<script>
	import { fade } from 'svelte/transition';
	import { X, LoaderCircle, Maximize } from '@lucide/svelte';
	import { PLATFORMS } from '#lib/constants.js';
	import RecapDetail from './RecapDetail.svelte';

	/**
	 * Panel samping detail rekap (dibuka dari daftar lewat shallow routing).
	 * open: panel tampil; data: { r, history } atau null selama memuat
	 * href: URL halaman detail penuh; onclose: tutup panel
	 * ownerHref: link pemilik (admin); actions: tombol aksi (snippet, menerima r)
	 */
	let { open, data, href, onclose, ownerHref = null, actions = null } = $props();
	const r = $derived(data?.r);

	function onkeydown(e) {
		// Escape milik dialog/lightbox di atas panel ditangani komponen itu sendiri
		if (open && e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=alertdialog],[data-dialog-content]')) onclose();
	}
</script>

<svelte:window {onkeydown} />

{#if open}
	<button type="button" class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px]" transition:fade={{ duration: 180 }} onclick={onclose} aria-label="Tutup detail"></button>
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
		<button type="button" class="btn btn-ghost btn-icon -mr-2" onclick={onclose} aria-label="Tutup"><X /></button>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
		{#if r}
			<RecapDetail {r} history={data.history} {ownerHref} compact />
		{:else if open}
			<div class="flex items-center justify-center gap-2 py-24 text-sm text-slate-500"><LoaderCircle class="size-4 animate-spin" /> Memuat detail…</div>
		{/if}
	</div>

	{#if r && actions}
		<div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">{@render actions(r)}</div>
	{/if}
</div>
