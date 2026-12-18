<script>
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { Maximize2, X, PlaySquare, Image as ImageIcon } from '@lucide/svelte';
	import OriginalMedia from './OriginalMedia.svelte';

	/**
	 * Area kosong panggung tidak menangkap klik (pointer-events-none) agar klik di luar media menutup drawer lewat backdrop.
	 * Panggung media di kiri drawer detail (layar lebar): postingan asli & screenshot bukti,
	 * pilih lewat tab, bisa dibesarkan ke layar penuh. right: jarak dari tepi kanan layar (lebar drawer + celah).
	 */
	let { r, right } = $props();

	let tab = $state('asli');
	let wide = $state(false);
	$effect(() => {
		r.id;
		tab = 'asli';
		wide = false;
	});

	// Escape menutup layar penuh dulu, bukan drawer
	$effect(() => {
		if (!wide) return;
		const key = (e) => {
			if (e.key !== 'Escape') return;
			e.stopPropagation();
			wide = false;
		};
		window.addEventListener('keydown', key, true);
		return () => window.removeEventListener('keydown', key, true);
	});

	const tabs = $derived([['asli', 'Postingan asli', PlaySquare], ...(r.screenshotPath ? [['shot', 'Screenshot bukti', ImageIcon]] : [])]);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div
	class="fixed flex flex-col gap-3 {wide ? 'inset-0 z-[60] items-center bg-slate-950/95 p-6 backdrop-blur-sm' : 'pointer-events-none top-3 bottom-3 left-6 z-[55] items-end *:pointer-events-auto'}"
	style:right={wide ? null : `${right}px`}
	in:fly={{ x: 56, duration: 420, delay: 100, easing: cubicOut }}
	out:fade={{ duration: 150 }}
	onclick={(e) => wide && e.target === e.currentTarget && (wide = false)}
	aria-label="Media rekap"
	role="region"
>
	<div class="flex items-center gap-2" class:self-stretch={wide} class:justify-between={wide}>
		<div class="flex gap-1 rounded-full bg-slate-900/80 p-1 ring-1 ring-white/10 backdrop-blur">
			{#each tabs as [key, lbl, Icon]}
				<button type="button" onclick={() => (tab = key)} class="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition {tab === key ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}">
					<Icon class="size-3.5" />{lbl}
				</button>
			{/each}
		</div>
		<button type="button" class="flex size-9 items-center justify-center rounded-full bg-slate-900/80 text-white ring-1 ring-white/10 hover:bg-slate-800" onclick={() => (wide = !wide)} aria-label={wide ? 'Tutup layar penuh' : 'Layar penuh'} title={wide ? 'Tutup (Esc)' : 'Layar penuh'}>
			{#if wide}<X class="size-4" />{:else}<Maximize2 class="size-4" />{/if}
		</button>
	</div>

	<!-- tinggi mengikuti isi, maks. setinggi layar -->
	<div class="flex min-h-0 flex-col overflow-hidden rounded-[18px] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] ring-1 ring-white/10 {wide ? 'w-full max-w-4xl' : 'w-[min(480px,calc(100vw-760px))]'}">
		{#if tab === 'shot'}
			<div class="scroll-thin flex min-h-0 justify-center overflow-y-auto bg-[#05080d] p-2">
				<img src="/uploads/{r.screenshotPath}" alt="Screenshot bukti" class="h-auto max-w-full object-contain" />
			</div>
		{:else}
			<OriginalMedia platform={r.platform} url={r.url} />
		{/if}
	</div>
</div>
