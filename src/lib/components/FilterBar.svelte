<script>
	import { setContext, untrack, tick } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import { page } from '$app/state';
	import { Search, SlidersHorizontal, FunnelX, CalendarDays, X } from '@lucide/svelte';
	import DateInput from './DateInput.svelte';

	/**
	 * Filter standar semua halaman: bar ringkas (cari + tombol Filter + chip filter aktif)
	 * dengan panel samping (drawer) berisi tanggal & dropdown.
	 *
	 * dates:     { from, to, allowAll } — pilihan cepat + rentang tanggal
	 * search:    { value, placeholder, name = 'q' }
	 * managed:   nama parameter dropdown di `children` (untuk hitung filter aktif & Reset)
	 * uncounted: bagian dari `managed` yang bukan filter (mis. urutan)
	 * chips:     snippet chip filter tambahan (mis. user/akun dari halaman lain)
	 * children:  dropdown filter (FilterSelect) — tampil di drawer
	 * inline:    snippet filter yang tampil langsung di halaman (menerima fungsi submit); kuncinya di `inlineKeys`
	 * quickDates: tombol periode cepat (Hari ini, 7 hari, …) langsung di halaman; rentang custom tetap di drawer
	 * drawer:    false = tanpa drawer: rentang custom diisi langsung di halaman (dua isian tanggal), filter lain lewat `inline`
	 * Parameter lain di URL (tab, status, view, sort, …) otomatis ikut terbawa.
	 */
	let { dates = null, search = null, managed = [], uncounted = [], chips = null, children = null, dateChildren = null, inline = null, inlineKeys = [], quickDates = false, drawer = true } = $props();
	let formEl = $state();
	// terapkan filter langsung (dipakai filter di halaman & tombol periode cepat)
	async function submit() {
		await tick();
		formEl?.requestSubmit();
	}

	// FilterSelect mendaftarkan diri (sinkron, saat dibuat) agar nilainya bisa tampil sebagai chip di bar.
	// Drawer dirender lebih dulu di markup supaya pendaftaran selesai sebelum bar dirender (juga di server).
	const selects = {};
	setContext('filterbar', { register: (name, info) => (selects[name] = info) });

	const searchName = $derived(search?.name ?? 'q');
	const own = $derived([...managed, ...(search ? [searchName] : []), ...(dates ? ['from', 'to'] : []), 'page']);
	// parameter lain yang ikut terbawa (status kosong tetap dibawa: artinya "Semua")
	const kept = $derived([...page.url.searchParams].filter(([k, v]) => !own.includes(k) && (v !== '' || k === 'status')));
	const hasDrawer = $derived(drawer && Boolean(dates || children || chips));

	// ---- filter aktif → chip
	const params = $derived(page.url.searchParams);
	// daftar chip disusun saat bar dirender (setelah dropdown di drawer mendaftar) — sengaja bukan $derived
	const valuesOf = (k) => params.getAll(k).flatMap((v) => v.split(',')).filter(Boolean);
	function activeSelects() {
		return managed
			.filter((k) => !uncounted.includes(k) && !inlineKeys.includes(k))
			.flatMap((k) => {
				const s = selects[k];
				const vals = s?.multiple ? valuesOf(k) : params.get(k) ? [params.get(k)] : [];
				return vals.map((v) => ({ key: k, value: s?.multiple ? v : null, label: s?.options.find(([o]) => String(o) === v)?.[1] ?? v }));
			});
	}
	// jumlah filter aktif dihitung langsung dari URL (tidak bergantung pada pendaftaran dropdown)
	const activeCount = $derived(managed.filter((k) => !uncounted.includes(k)).reduce((n, k) => n + valuesOf(k).length, 0) + (search && params.get(searchName) ? 1 : 0));
	function without(...keys) {
		const u = new URLSearchParams(page.url.search);
		for (const k of [...keys, 'page']) u.delete(k);
		const q = u.toString();
		return q ? `?${q}` : page.url.pathname;
	}
	// reset dropdown & pencarian; tanggal dan parameter lain tetap
	const resetHref = $derived(without(...managed.filter((k) => !uncounted.includes(k)), ...(search ? [searchName] : [])));

	// ---- pilihan cepat tanggal (WIB)
	const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
	const today = ymd(new Date());
	const startOf = (n) => ymd(new Date(Date.now() - (n - 1) * 86400000));
	const PRESETS = $derived([['Hari ini', 1], ['7 hari', 7], ['30 hari', 30], ['90 hari', 90], ...(dates?.allowAll ? [['Semua', 0]] : [])]);
	const activePreset = $derived.by(() => {
		if (!dates) return null;
		if (!dates.from && !dates.to) return dates.allowAll ? 0 : null;
		if (dates.to !== today) return null;
		return PRESETS.find(([, n]) => n && dates.from === startOf(n))?.[1] ?? null;
	});
	const fmt = (d) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
	const periodLabel = $derived.by(() => {
		if (!dates) return '';
		if (activePreset !== null) return PRESETS.find(([, n]) => n === activePreset)?.[0] === 'Semua' ? 'Semua waktu' : PRESETS.find(([, n]) => n === activePreset)?.[0];
		return `${dates.from ? fmt(dates.from) : 'awal'} – ${dates.to ? fmt(dates.to) : 'sekarang'}`;
	});

	// ---- drawer
	let open = $state(false);
	// tanggal di drawer: pilihan cepat hanya mengisi kolom, diterapkan saat "Tampilkan hasil"
	let fromV = $state(untrack(() => dates?.from ?? ''));
	let toV = $state(untrack(() => dates?.to ?? ''));
	$effect.pre(() => {
		fromV = dates?.from ?? '';
		toV = dates?.to ?? '';
	});
	function setPreset(n) {
		fromV = n ? startOf(n) : '';
		toV = n ? today : '';
	}
	const draftPreset = $derived.by(() => {
		if (!fromV && !toV) return dates?.allowAll ? 0 : null;
		if (toV !== today) return null;
		return PRESETS.find(([, n]) => n && fromV === startOf(n))?.[1] ?? null;
	});
	function onkeydown(e) {
		if (open && e.key === 'Escape') open = false;
	}
	// satu chip per filter; nilai banyak diringkas: "Platform: X, Instagram +2"
	function activeGroups() {
		const groups = {};
		for (const a of activeSelects()) (groups[a.key] ??= []).push(a.label);
		return Object.entries(groups).map(([key, labels]) => ({
			key,
			label: labels.length > 1 ? `${selects[key]?.all?.replace(/^Semua /, '').replace(/^./, (c) => c.toUpperCase()) ?? key}: ${labels.slice(0, 2).join(', ')}${labels.length > 2 ? ` +${labels.length - 2}` : ''}` : labels[0]
		}));
	}
	// filter di halaman → bar dua baris penuh dengan teks lebih besar
	const twoRows = $derived(Boolean((dates && quickDates) || inline));
	const chipCls = 'inline-flex h-7 items-center gap-1 rounded-full bg-brand-50 pr-2 pl-2.5 text-xs font-medium text-brand-700 hover:bg-brand-100';
</script>

<svelte:window {onkeydown} />

<!-- terapkan = drawer ditutup (halaman tidak dimuat ulang, jadi state `open` tetap) -->
<form method="GET" class="mb-5" bind:this={formEl} onsubmit={() => (open = false)}>
	{#each kept as [k, v]}<input type="hidden" name={k} value={v} />{/each}

	<!-- drawer: tetap di dalam form (disembunyikan saat tertutup) agar semua isian ikut terkirim -->
	{#if hasDrawer}
		{#if open}
			<button type="button" class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px]" transition:fade={{ duration: 180 }} onclick={() => (open = false)} aria-label="Tutup filter"></button>
		{/if}
		<div
			role="dialog"
			aria-modal="true"
			aria-label="Filter"
			class="fixed inset-y-0 right-0 z-50 flex w-full max-w-[26rem] flex-col overflow-hidden bg-slate-50 shadow-2xl transition-transform duration-300 ease-out sm:inset-y-3 sm:right-3 sm:rounded-2xl {open ? 'translate-x-0' : 'pointer-events-none translate-x-[110%]'}"
			inert={!open}
		>
			<!-- kepala -->
			<div class="relative flex items-start gap-3 overflow-hidden bg-gradient-to-br from-brand-600 to-violet-700 px-5 py-5 text-white">
				<div class="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10"></div>
				<span class="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25"><SlidersHorizontal class="size-5" /></span>
				<div class="relative min-w-0 flex-1">
					<h2 class="text-lg font-semibold">Filter data</h2>
					<p class="text-xs text-white/75">{activeCount ? `${activeCount} filter aktif` : 'Atur data yang ingin ditampilkan'}</p>
				</div>
				<button type="button" class="relative -mt-1 -mr-1 flex size-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white" onclick={() => (open = false)} aria-label="Tutup"><X class="size-5" /></button>
			</div>

			<div class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
				{#if dates}
					<section class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
						<h3 class="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900"><span class="flex size-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><CalendarDays class="size-4" /></span>Periode</h3>
						<div class="grid grid-cols-3 gap-1.5">
							{#each PRESETS as [lbl, n]}
								{@const on = draftPreset === n}
								<button type="button" onclick={() => setPreset(n)} class="rounded-lg px-2 py-2 text-center text-[13px] font-medium transition {on ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/30' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">{lbl}</button>
							{/each}
						</div>
						<div class="mt-3 grid grid-cols-2 gap-2">
							<div><span class="mb-1 block text-xs font-medium text-slate-500">Dari</span><DateInput name="from" label="Dari tanggal" bind:value={fromV} active={draftPreset === null} /></div>
							<div><span class="mb-1 block text-xs font-medium text-slate-500">Sampai</span><DateInput name="to" label="Sampai tanggal" bind:value={toV} active={draftPreset === null} /></div>
						</div>
						{#if dateChildren}
							<div class="mt-4 border-t border-slate-100 pt-3">{@render dateChildren()}</div>
						{/if}
					</section>
				{/if}
				{#if children}
					<section class="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
						<h3 class="flex items-center gap-2 text-sm font-semibold text-slate-900"><span class="flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600"><SlidersHorizontal class="size-4" /></span>Saring data</h3>
						{@render children()}
					</section>
				{/if}
				{#if chips}
					<section class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
						<h3 class="mb-2 text-sm font-semibold text-slate-900">Dari halaman lain</h3>
						<div class="flex flex-wrap gap-1.5">{@render chips()}</div>
					</section>
				{/if}
			</div>

			<!-- kaki -->
			<div class="flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3.5">
				{#if activeCount}<a href={resetHref} class="btn btn-ghost h-11 text-slate-500 hover:text-rose-600"><FunnelX /> Reset</a>{/if}
				<button class="btn btn-primary h-11 flex-1 text-[15px] shadow-md shadow-brand-600/25">Tampilkan hasil</button>
			</div>
		</div>
	{/if}

	<!-- bar ringkas; dengan filter di halaman jadi dua baris penuh: cari · periode · Filter / dropdown · chip · Reset -->
	<div class="flex flex-wrap items-center gap-2">
		{#if search}
			<div class="relative min-w-48 flex-1 sm:min-w-56 {twoRows ? '' : 'sm:max-w-md'}">
				<Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
				<input class="input {twoRows ? 'h-10 text-sm' : 'h-9'} bg-white pl-9 {search.value ? 'border-brand-400 ring-2 ring-brand-500/15' : ''}" name={searchName} value={search.value ?? ''} placeholder={search.placeholder} aria-label="Cari" />
			</div>
		{/if}
		{#if search && !hasDrawer}<button class="btn btn-secondary"><Search /> Cari</button>{/if}
		{#if dates && quickDates}
			<!-- HP: periode turun ke baris sendiri, tombol Filter tetap di samping kolom cari -->
			<div class="scroll-none flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200 max-sm:order-last max-sm:w-full" role="group" aria-label="Periode">
				{#each PRESETS as [lbl, n]}
					<button type="button" onclick={() => { setPreset(n); submit(); }} class="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition {activePreset === n ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}">{lbl}</button>
				{/each}
				{#if hasDrawer}
					<button type="button" onclick={() => (open = true)} title="Pilih rentang tanggal" class="inline-flex shrink-0 items-center gap-1.5 rounded-lg whitespace-nowrap px-3 py-1.5 text-sm font-medium transition {activePreset === null ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}"><CalendarDays class="size-4" />{activePreset === null ? periodLabel : 'Tanggal…'}</button>
				{/if}
			</div>
			{#if !hasDrawer}
				<!-- tanpa drawer: rentang custom langsung di sini; tanggal lengkap = langsung diterapkan -->
				<div class="flex items-center gap-2 max-sm:order-last max-sm:w-full">
					<div class="w-40 max-sm:flex-1"><DateInput name="from" label="Dari tanggal" bind:value={fromV} active={activePreset === null} onchange={(v) => v && submit()} /></div>
					<span class="text-slate-400">–</span>
					<div class="w-40 max-sm:flex-1"><DateInput name="to" label="Sampai tanggal" bind:value={toV} active={activePreset === null} onchange={(v) => v && submit()} /></div>
				</div>
			{/if}
		{/if}
		{#if hasDrawer}
			<!-- angka di tombol: hanya filter yang ada di drawer -->
			{@const n = activeCount - (search && params.get(searchName) ? 1 : 0) - inlineKeys.reduce((m, k) => m + valuesOf(k).length, 0)}
			<button type="button" class="btn {twoRows ? 'h-10 text-sm' : 'h-9'} bg-white ring-1 {n ? 'text-brand-700 ring-brand-300' : 'text-slate-700 ring-slate-200'} shadow-sm hover:bg-slate-50" onclick={() => (open = true)} aria-expanded={open}>
				<SlidersHorizontal /> Filter{#if n}<span class="-mr-1 rounded-full bg-brand-600 px-1.5 text-[11px] leading-5 text-white">{n}</span>{/if}
			</button>
		{/if}
		{#if dates && !quickDates}
			<button type="button" class="inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900" onclick={() => (open = true)} title="Ubah periode">
				<CalendarDays class="size-3.5 text-slate-400" />{periodLabel}
			</button>
		{/if}
		{#if !inline}{@render tail()}{/if}
	</div>
	{#if inline}
		<!-- filter utama langsung di halaman: berubah = langsung diterapkan -->
		<div class="mt-2 flex flex-wrap items-center gap-2">
			{@render inline(submit)}
			{@render tail()}
		</div>
	{/if}
</form>

{#snippet tail()}
	{#each activeGroups() as g (g.key)}
		<a href={without(g.key)} class={chipCls} title="Hapus filter {g.label}">{g.label}<X class="size-3 opacity-60" /></a>
	{/each}
	{#if chips}{@render chips()}{/if}
	{#if activeCount}
		<a href={resetHref} class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-sm text-slate-500 hover:bg-white hover:text-rose-600"><FunnelX class="size-4" />Reset</a>
	{/if}
{/snippet}
