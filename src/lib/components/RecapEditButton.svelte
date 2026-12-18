<script>
	import { SquarePen, Lock } from '@lucide/svelte';
	import { isRecapLocked } from '#lib/constants.js';
	/** Tombol edit rekap milik user; diganti label "Terkunci" bila periodenya sudah ditutup untuk pembayaran */
	let { r, label = 'Edit', size = 'btn-sm' } = $props();
</script>

{#if isRecapLocked(r.postedAt)}
	<span class="flex items-center gap-1 px-1 text-xs text-slate-500" title="Periode sudah ditutup untuk pembayaran"><Lock class="size-3.5" /> Terkunci</span>
{:else}
	<a href="/app/recaps/{r.id}/edit" class="btn btn-soft-brand {size}"><SquarePen /> {label}</a>
{/if}
