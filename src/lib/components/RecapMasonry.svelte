<script>
	/**
	 * Kartu rekap disusun masonry. Tiap kartu masuk ke kolom yang perkiraan tingginya paling pendek
	 * (kartu bergambar ≈ 2,6× kartu tanpa gambar). Dihitung berurutan, jadi data tambahan dari
	 * infinite scroll tidak menggeser kartu lama. Sebelum terukur (render server) dipakai 3 kolom;
	 * layar kecil tetap 1 kolom lewat CSS. card: snippet satu kartu.
	 */
	let { rows, card } = $props();
	let width = $state(0);
	// jumlah kolom dari lebar area kartu: kartu minimal ±320px, maksimal 4 kolom
	const cols = $derived(!width ? 3 : Math.max(1, Math.min(4, Math.floor((width + 20) / 340))));
	const lanes = $derived.by(() => {
		const out = Array.from({ length: cols }, () => []);
		const h = Array(cols).fill(0);
		for (const [i, r] of rows.entries()) {
			const c = h.indexOf(Math.min(...h));
			out[c].push({ r, i });
			h[c] += (r.screenshotPath ?? r.screenshot_path) ? 2.6 : r.url ? (r.platform === 'youtube' ? 1.9 : 1.5) : 1;
		}
		return out;
	});
</script>

<div bind:clientWidth={width} class="flex items-start gap-4 lg:gap-5 {width ? '' : 'max-sm:flex-col'}">
	{#each lanes as lane, c (c)}
		<div class="flex min-w-0 flex-1 flex-col gap-4 lg:gap-5 {width ? '' : 'max-sm:w-full'}">
			<!-- data-order: urutan asli, dipakai navigasi sebelumnya/berikutnya di RecapDrawer -->
			{#each lane as { r, i } (r.id)}<div class="contents" data-order={i}>{@render card(r)}</div>{/each}
		</div>
	{/each}
</div>
