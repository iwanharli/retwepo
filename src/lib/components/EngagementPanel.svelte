<script>
	import { Eye, Heart, Repeat2, MessageCircle, RefreshCw, SearchX, TrendingUp } from '@lucide/svelte';
	import { GONE_REASONS, fmtNum, fmtDate } from '#lib/constants.js';

	/**
	 * Engagement rekap di detail: angka terakhir, grafik pertumbuhan, dan (admin) tombol perbarui.
	 * r: rekap (engState, views, likes, reposts, replies, engAt); metrics: riwayat dari recap_metrics;
	 * refreshUrl: endpoint POST ambil ulang (admin saja)
	 */
	let { r, metrics = [], refreshUrl = null } = $props();

	let fresh = $state(null); // hasil tombol perbarui: { latest, history }
	let busy = $state(false);
	let err = $state('');
	$effect(() => {
		r.id;
		fresh = null;
		err = '';
	});
	const e = $derived(fresh?.latest ?? r);
	const hist = $derived(fresh?.history ?? metrics);

	const items = $derived([
		[Eye, 'Views', e.views],
		[Heart, 'Likes', e.likes],
		...(['youtube', 'instagram'].includes(r.platform) ? [] : [[Repeat2, ['tiktok', 'facebook'].includes(r.platform) ? 'Share' : 'Repost', e.reposts]]),
		[MessageCircle, ['youtube', 'instagram', 'tiktok', 'facebook'].includes(r.platform) ? 'Komentar' : 'Balasan', e.replies]
	]);

	// grafik views (atau likes bila views tidak tersedia)
	const key = $derived(hist.some((m) => m.views !== null) ? 'views' : 'likes');
	const pts = $derived(hist.filter((m) => m[key] !== null));
	const path = $derived.by(() => {
		if (pts.length < 2) return null;
		const t0 = new Date(pts[0].at).getTime();
		const span = new Date(pts.at(-1).at).getTime() - t0 || 1;
		// skala min–maks agar pertumbuhan kecil di angka besar tetap terlihat
		const vals = pts.map((m) => m[key]);
		const min = Math.min(...vals);
		const range = Math.max(...vals) - min || 1;
		return pts.map((m, i) => `${i ? 'L' : 'M'}${(((new Date(m.at).getTime() - t0) / span) * 300).toFixed(1)},${(56 - ((m[key] - min) / range) * 50).toFixed(1)}`).join(' ');
	});
	const growth = $derived(pts.length >= 2 ? pts.at(-1)[key] - pts[0][key] : null);

	async function refresh() {
		busy = true;
		err = '';
		try {
			const res = await fetch(refreshUrl, { method: 'POST' });
			if (res.ok) fresh = await res.json();
			else err = (await res.json().catch(() => null))?.message ?? 'Gagal memperbarui';
		} catch {
			err = 'Gagal memperbarui';
		}
		busy = false;
	}
</script>

<section class="card p-0">
	<div class="card-header">
		<div class="card-title">Engagement</div>
		{#if refreshUrl}
			<button type="button" class="btn btn-ghost btn-sm" onclick={refresh} disabled={busy} title="Ambil ulang engagement sekarang">
				<RefreshCw class={busy ? 'animate-spin' : ''} /> Perbarui
			</button>
		{/if}
	</div>
	<div class="space-y-4 p-5">
		{#if e.engState === 'notfound'}
			<div class="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
				<SearchX class="size-4 shrink-0" />
				<span>Postingan tidak ditemukan. {#if e.engReason}<b>{GONE_REASONS[e.engReason]?.label}:</b> {GONE_REASONS[e.engReason]?.desc.toLowerCase()}.{:else}Platform tidak memberi alasan (bisa dihapus, privat, atau URL salah).{/if}</span>
			</div>
		{/if}
		{#if e.engState === 'nopost'}
			<p class="text-sm text-slate-500">Link ini menuju profil atau komentar, bukan postingan, jadi engagement-nya tidak bisa diambil.</p>
		{:else if e.engState === 'blocked'}
			<p class="text-sm text-slate-500">{e.engReason === 'private' ? 'Postingan atau akunnya privat.' : 'Postingan tidak bisa dibaca saat dicek (privat, dihapus, atau embed dimatikan).'} Dicoba lagi otomatis.</p>
		{:else if e.engAt}
			<dl class="grid gap-2 {items.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}">
				{#each items as [Icon, label, v] (label)}
					<div class="rounded-xl bg-slate-50 px-3 py-2.5">
						<dt class="flex items-center gap-1.5 text-xs text-slate-500"><Icon class="size-3.5" /> {label}</dt>
						<dd class="mt-0.5 text-lg font-semibold tabular-nums">{v === null || v === undefined ? '—' : fmtNum(v)}</dd>
					</div>
				{/each}
			</dl>
			{#if path}
				<div>
					<div class="mb-1 flex items-center justify-between text-xs text-slate-500">
						<span>Pertumbuhan {key}</span>
						{#if growth}<span class="flex items-center gap-1 font-medium text-emerald-600"><TrendingUp class="size-3.5" /> +{fmtNum(growth)}</span>{/if}
					</div>
					<svg viewBox="0 0 300 60" class="h-16 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
						<path d="{path} L300,60 L0,60 Z" class="fill-brand-500/10" />
						<path d={path} class="fill-none stroke-brand-500" stroke-width="2" vector-effect="non-scaling-stroke" />
					</svg>
					<div class="flex justify-between text-[11px] text-slate-400"><span>{fmtDate(pts[0].at, true)}</span><span>{fmtDate(pts.at(-1).at, true)}</span></div>
				</div>
			{/if}
			<p class="text-xs text-slate-500">Diperbarui {fmtDate(e.engAt, true)} · diambil berkala sampai 30 hari setelah posting</p>
		{:else}
			<p class="text-sm text-slate-500">Belum diambil. Engagement diambil otomatis beberapa saat setelah rekap dicatat.</p>
		{/if}
		{#if err}<p class="text-xs text-rose-600">{err}</p>{/if}
	</div>
</section>
