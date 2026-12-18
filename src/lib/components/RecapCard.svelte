<script>
	import { Link2, CornerDownRight, Clock, Eye, Play } from '@lucide/svelte';
	import { BRAND_PATHS } from '#lib/brand-icons.js';
	import { youtubeId } from '#lib/embed.js';
	import { fmtDate, PLATFORMS } from '#lib/constants.js';
	import PlatformIcon from './PlatformIcon.svelte';
	import Thumb from './Thumb.svelte';
	import UrlIssueBadge from './UrlIssueBadge.svelte';
	import TypeBadge from './TypeBadge.svelte';
	import CampaignBadge from './CampaignBadge.svelte';
	import EditedBadge from './EditedBadge.svelte';
	import DeletedNotice from './DeletedNotice.svelte';
	import DuplicateBadge from './DuplicateBadge.svelte';
	/** href: link ke halaman detail rekap */
	let { r, owner = null, href = null, children = null } = $props();
	const shot = $derived(r.screenshotPath ?? r.screenshot_path);
	const at = $derived(r.postedAt ?? r.posted_at);
	const target = $derived(r.targetUrl ?? r.target_url);
	const edited = $derived(r.editedAt ?? r.edited_at);
	// warna platform untuk bingkai screenshot / banner kartu tanpa screenshot
	const c = $derived(PLATFORMS[r.platform]?.color ?? '#64748b');
	const yt = $derived(r.platform === 'youtube' ? youtubeId(r.url) : null);
	const host = (u) => {
		try {
			const x = new URL(u);
			return x.host.replace(/^www\./, '') + x.pathname;
		} catch {
			return u;
		}
	};
</script>

<!-- tinggi kartu mengikuti isi (screenshot rasio asli) — disusun masonry oleh RecapFeed -->
<article class="group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/[0.07] {r.deletedAt ? 'border-rose-200' : 'border-slate-200/80 hover:border-brand-200'}">
	<!-- akun & pemilik: tidak dipotong, boleh turun baris -->
	<div class="flex items-start gap-3 p-4 pb-3">
		<PlatformIcon platform={r.platform} size={38} />
		<div class="min-w-0 flex-1">
			<div class="text-sm leading-snug font-semibold break-all text-slate-900">@{r.username}</div>
			<div class="mt-0.5 text-xs text-slate-500">
				{PLATFORMS[r.platform]?.label}{#if owner} · oleh <b class="font-medium text-slate-700">{owner}</b>{/if}
			</div>
		</div>
		<TypeBadge type={r.type} />
	</div>

	{#if shot}
		<!-- screenshot "muncul" dari bingkai gradien warna platform -->
		<a
			href={href ?? `/uploads/${shot}`}
			target={href ? undefined : '_blank'}
			class="relative mx-4 block overflow-hidden rounded-xl px-3 pt-3"
			style="background:linear-gradient(140deg,color-mix(in srgb,{c} 34%,white),color-mix(in srgb,{c} 9%,white) 75%)"
		>
			<span class="block overflow-hidden rounded-t-lg bg-white shadow-[0_8px_24px_-6px] shadow-slate-900/25 ring-1 ring-slate-900/10">
				<Thumb path={shot} alt="screenshot" natural dim={Boolean(r.deletedAt)} class="transition-transform duration-500 group-hover:scale-[1.02]" />
			</span>
			<!-- bayangan bawah: tanda screenshot panjang dipotong -->
			<span class="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-900/10 to-transparent"></span>
		</a>
	{:else if r.url}
		<!-- tanpa screenshot: banner warna platform (YouTube: thumbnail videonya) -->
		<a
			href={href ?? r.url}
			target={href ? undefined : '_blank'}
			class="relative mx-4 flex items-end overflow-hidden rounded-xl p-3.5 text-white {yt ? 'aspect-video' : 'h-24'}"
			style="background:linear-gradient(135deg,{c},color-mix(in srgb,{c} 50%,#6d28d9))"
		>
			{#if yt}
				<img src="https://i.ytimg.com/vi/{yt}/hqdefault.jpg" alt="" loading="lazy" class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] {r.deletedAt ? 'opacity-50 grayscale' : ''}" />
				<span class="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent"></span>
				<span class="absolute top-1/2 left-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 shadow-lg ring-4 ring-white/25 transition group-hover:scale-110"><Play class="size-5 translate-x-px fill-white" /></span>
			{:else}
				<svg viewBox="0 0 24 24" fill="#fff" class="absolute -right-4 -bottom-6 size-32 rotate-[-12deg] opacity-15 transition-transform duration-500 group-hover:rotate-0" aria-hidden="true"><path d={BRAND_PATHS[r.platform]} /></svg>
				<span class="absolute inset-0 opacity-20" style="background-image:radial-gradient(#fff 1px,transparent 1px);background-size:14px 14px"></span>
			{/if}
			<span class="relative flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium ring-1 ring-white/30 backdrop-blur-sm">
				<Eye class="size-3.5" /> Lihat postingan asli
			</span>
		</a>
	{/if}

	<div class="flex-1 space-y-2.5 px-4 pt-3 pb-4">
		{#if r.campaign || r.dupCount}
			<div class="flex flex-wrap items-center gap-1.5">
				{#if r.campaign}<CampaignBadge name={r.campaign} />{/if}
				{#if r.dupCount}<DuplicateBadge count={r.dupCount} />{/if}
			</div>
		{/if}
		{#if r.deletedAt}<DeletedNotice {r} compact />{/if}
		{#if r.url}
			<a href={r.url} target="_blank" rel="noopener noreferrer" class="flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-brand-600 ring-1 ring-slate-100 transition hover:bg-brand-50 hover:ring-brand-100">
				<Link2 class="mt-px size-3.5 shrink-0" /><span class="flex-1 break-all">{host(r.url)}</span><UrlIssueBadge url={r.url} platform={r.platform} username={r.username} />
			</a>
		{/if}
		{#if target}
			<a href={target} target="_blank" rel="noopener noreferrer" class="flex items-start gap-1.5 px-1 text-xs text-slate-500 hover:text-slate-700 hover:underline">
				<CornerDownRight class="mt-px size-3.5 shrink-0" /><span class="break-all">target: {host(target)}</span>
			</a>
		{/if}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs text-slate-500">
		<span class="flex items-center gap-2">
			{#if href}
				<a {href} class="flex items-center gap-1 hover:text-brand-600 hover:underline"><Clock class="size-3.5" />{fmtDate(at, true)}</a>
			{:else}
				<span class="flex items-center gap-1"><Clock class="size-3.5" />{fmtDate(at, true)}</span>
			{/if}
			<EditedBadge at={edited} compact />
		</span>
		<div class="flex flex-wrap items-center justify-end gap-1.5">
			{#if children}
				{@render children()}
			{:else if href}
				<a {href} class="btn btn-secondary btn-sm"><Eye /> Detail</a>
			{/if}
		</div>
	</div>
</article>
