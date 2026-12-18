<script>
	import { Eye, Heart, Repeat2, MessageCircle, SearchX } from '@lucide/svelte';
	import { GONE_REASONS, fmtCompact, fmtNum } from '#lib/constants.js';
	/** Engagement terakhir rekap dalam satu baris kecil; r: baris rekap (engState, views, likes, reposts, replies) */
	let { r } = $props();
	const items = $derived(
		[
			[Eye, r.views, 'views'],
			[Heart, r.likes, 'likes'],
			[Repeat2, r.reposts, ['tiktok', 'facebook'].includes(r.platform) ? 'share' : 'repost'],
			[MessageCircle, r.replies, ['youtube', 'instagram', 'tiktok', 'facebook'].includes(r.platform) ? 'komentar' : 'balasan']
		].filter(([, v]) => v !== null && v !== undefined)
	);
</script>

{#if r.engState === 'notfound'}
	<div class="flex items-center gap-1.5 text-xs font-medium text-rose-600"><SearchX class="size-3.5" /> Postingan tidak ditemukan{#if r.engReason}<span class="font-normal" title={GONE_REASONS[r.engReason]?.desc}>· {GONE_REASONS[r.engReason]?.label.toLowerCase()}</span>{/if}</div>
{:else if r.engState === 'nopost'}
	<div class="text-xs text-slate-400">Engagement tidak tersedia (link bukan postingan)</div>
{:else if items.length}
	<div class="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-600 tabular-nums">
		{#each items as [Icon, v, label] (label)}
			<span class="flex items-center gap-1" title="{fmtNum(v)} {label}"><Icon class="size-3.5 text-slate-400" />{fmtCompact(v)}</span>
		{/each}
	</div>
{/if}
