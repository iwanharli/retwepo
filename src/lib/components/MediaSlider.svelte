<script>
	import { ChevronLeft, ChevronRight, ImageOff } from '@lucide/svelte';

	/**
	 * Slider foto/video postingan: geser (sentuh/trackpad), panah, titik & penghitung.
	 * Tinggi mengikuti rasio media paling tegak (dibatasi), tidak lebih tinggi dari maxH.
	 * items: [{ kind: 'image' | 'video', src, poster?, width?, height? }]
	 */
	let { items, maxH = 'min(60vh, 560px)', onbroken = null } = $props();

	let track = $state();
	let idx = $state(0);
	let broken = $state(new Set());

	// rasio wadah: media paling tegak, dibatasi 4:5 (tidak terlalu tinggi) s/d 16:9
	const ratio = $derived(Math.min(16 / 9, Math.max(4 / 5, Math.min(...items.map((i) => (i.width && i.height ? i.width / i.height : 16 / 9))))));

	function go(i) {
		const n = (i + items.length) % items.length;
		track?.scrollTo({ left: n * track.clientWidth, behavior: 'smooth' });
	}
	function onscroll() {
		const n = Math.round(track.scrollLeft / track.clientWidth);
		if (n === idx) return;
		idx = n;
		// video yang digeser keluar berhenti
		track.querySelectorAll('video').forEach((v, k) => k !== n && v.pause());
	}
	const fail = (src) => {
		broken = new Set([...broken, src]);
		onbroken?.(src);
	};
</script>

<div class="group/slider relative">
<div class="relative overflow-hidden rounded-2xl bg-black ring-1 ring-white/10" style:aspect-ratio={ratio} style:max-height={maxH}>
	<div bind:this={track} {onscroll} class="scroll-none flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
		{#each items as item, k (item.src)}
			<div class="flex h-full w-full shrink-0 snap-center items-center justify-center" aria-hidden={k !== idx}>
				{#if broken.has(item.src)}
					<div class="flex flex-col items-center gap-2 text-sm text-slate-400"><ImageOff class="size-7" /> Media tidak bisa dimuat</div>
				{:else if item.kind === 'image'}
					<img src={item.src} alt="Media {k + 1}" loading={k ? 'lazy' : 'eager'} class="max-h-full max-w-full object-contain" onerror={() => fail(item.src)} />
				{:else}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video src={item.src} poster={item.poster} controls playsinline preload="metadata" class="max-h-full max-w-full" onerror={() => fail(item.src)}></video>
				{/if}
			</div>
		{/each}
	</div>

	{#if items.length > 1}
		<span class="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">{idx + 1}/{items.length}</span>
		<button type="button" onclick={() => go(idx - 1)} aria-label="Media sebelumnya"
			class="absolute top-1/2 left-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white opacity-0 ring-1 ring-white/20 backdrop-blur transition group-hover/slider:opacity-100 hover:bg-black/75 focus-visible:opacity-100"><ChevronLeft class="size-5" /></button>
		<button type="button" onclick={() => go(idx + 1)} aria-label="Media berikutnya"
			class="absolute top-1/2 right-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white opacity-0 ring-1 ring-white/20 backdrop-blur transition group-hover/slider:opacity-100 hover:bg-black/75 focus-visible:opacity-100"><ChevronRight class="size-5" /></button>
	{/if}
</div>
	{#if items.length > 1}
		<div class="mt-2.5 flex justify-center gap-1.5">
			{#each items as _, k}
				<button type="button" onclick={() => go(k)} aria-label="Media {k + 1}" class="h-1.5 rounded-full transition-all {k === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/70'}"></button>
			{/each}
		</div>
	{/if}
</div>
