<script>
	import { Copy, Check } from '@lucide/svelte';
	/** Tombol kecil salin teks ke clipboard; ikon jadi centang sebentar setelah berhasil */
	let { text, label = 'Salin link' } = $props();
	let done = $state(false);
	async function copy() {
		await navigator.clipboard.writeText(text);
		done = true;
		setTimeout(() => (done = false), 1500);
	}
</script>

<button type="button" onclick={copy} class="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-slate-400 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-700 {done ? 'text-emerald-600 ring-emerald-200' : ''}" title={done ? 'Tersalin' : label} aria-label={label}>
	{#if done}<Check class="size-3.5" />{:else}<Copy class="size-3.5" />{/if}
</button>
