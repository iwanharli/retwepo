<script>
	import { Eye, Heart, Repeat2, MessageCircle, SearchX, ChartNoAxesColumn } from '@lucide/svelte';
	import { ENGAGEMENT_LABEL, fmtNum, fmtCompact } from '#lib/constants.js';
	/**
	 * Ringkasan engagement dalam satu kartu (hasil engagementSummary di stats.js).
	 * e: { eligible, tracked, notfound, views, likes, reposts, replies }; sub: keterangan periode;
	 * goneHref: link daftar rekap yang postingannya tidak ditemukan (opsional)
	 */
	let { e, title = 'Engagement', sub = '', goneHref = null } = $props();
	const items = $derived([
		[Eye, 'Views', e.views, 'text-brand-600 bg-brand-50'],
		[Heart, 'Likes', e.likes, 'text-rose-600 bg-rose-50'],
		[Repeat2, 'Repost & share', e.reposts, 'text-emerald-600 bg-emerald-50'],
		[MessageCircle, 'Balasan & komentar', e.replies, 'text-amber-600 bg-amber-50']
	]);
</script>

{#if e?.eligible}
	<section class="card">
		<div class="mb-4 flex flex-wrap items-start justify-between gap-2">
			<div>
				<h2 class="flex items-center gap-2 text-sm font-semibold text-slate-900"><ChartNoAxesColumn class="size-4 text-slate-400" /> {title}</h2>
				<p class="mt-0.5 text-xs text-slate-500">{ENGAGEMENT_LABEL}{sub ? ` · ${sub}` : ''} · {fmtNum(e.tracked)} dari {fmtNum(e.eligible)} rekap terpantau</p>
			</div>
			{#if e.notfound}
				<svelte:element this={goneHref ? 'a' : 'span'} href={goneHref} class="flex items-center gap-1.5 rounded-md bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 ring-1 ring-rose-200 {goneHref ? 'hover:bg-rose-100' : ''}">
					<SearchX class="size-3.5" /> {fmtNum(e.notfound)} postingan tidak ditemukan
				</svelte:element>
			{/if}
		</div>
		<dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
			{#each items as [Icon, label, v, tone] (label)}
				<div class="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
					<span class="flex size-8 shrink-0 items-center justify-center rounded-lg {tone}"><Icon class="size-4" /></span>
					<div class="min-w-0">
						<dt class="truncate text-xs text-slate-500">{label}</dt>
						<dd class="text-lg font-semibold tabular-nums" title={fmtNum(v)}>{fmtCompact(v)}</dd>
					</div>
				</div>
			{/each}
		</dl>
	</section>
{/if}
