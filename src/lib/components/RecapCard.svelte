<script>
	import { Link2, CornerDownRight, Clock, Eye, Play } from '@lucide/svelte';
	import { BRAND_PATHS } from '#lib/brand-icons.js';
	import { youtubeId } from '#lib/embed.js';
	import { fmtDate, PLATFORMS } from '#lib/constants.js';
	import PlatformIcon from './PlatformIcon.svelte';
	import Thumb from './Thumb.svelte';
	import UrlIssueBadge from './UrlIssueBadge.svelte';
	import TypeBadge from './TypeBadge.svelte';
	import EditedBadge from './EditedBadge.svelte';
	import DeletedNotice from './DeletedNotice.svelte';
	import DuplicateBadge from './DuplicateBadge.svelte';
	import IssueBadges from './IssueBadges.svelte';
	import EngagementStrip from './EngagementStrip.svelte';
	/** href: link ke halaman detail rekap */
	let { r, owner = null, href = null } = $props();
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
<!-- seluruh kartu membuka drawer detail (data-href ditangani RecapDrawer) -->
<article data-href={href} class="group flex flex-col overflow-hidden rounded-2xl border bg-white {href ? 'cursor-pointer' : ''} shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/[0.07] {r.deletedAt ? 'border-rose-200' : 'border-slate-200/80 hover:border-brand-200'}">
	<!-- akun & pemilik (tidak dipotong); kanan: tipe + waktu posting -->
	<div class="flex items-start gap-3 p-4 pb-3">
		<PlatformIcon platform={r.platform} size={38} />
		<div class="min-w-0 flex-1">
			{#if href}
				<a {href} class="text-sm leading-snug font-semibold break-all text-slate-900 hover:text-brand-600">@{r.username}</a>
			{:else}
				<div class="text-sm leading-snug font-semibold break-all text-slate-900">@{r.username}</div>
			{/if}
			<div class="mt-0.5 text-xs text-slate-500">
				{PLATFORMS[r.platform]?.label}{#if owner} · oleh <b class="font-medium text-slate-700">{owner}</b>{/if}
			</div>
		</div>
		<div class="flex shrink-0 flex-col items-end gap-1">
			<TypeBadge type={r.type} />
			<span class="flex items-center gap-1 text-[11px] whitespace-nowrap text-slate-400"><Clock class="size-3" />{fmtDate(at, true)}</span>
			<EditedBadge at={edited} compact />
		</div>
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
			<span class="relative flex items-center gap-1.5 rounded-full bg-slate-950/30 px-2.5 py-1 text-xs font-medium ring-1 ring-white/30">
				<Eye class="size-3.5" /> Lihat postingan asli
			</span>
		</a>
	{/if}

	{#if r.deletedAt || r.dupCount || r.engState || r.issues}
		<div class="space-y-2 px-4 pt-3">
			{#if r.issues}<IssueBadges issues={r.issues} repeatOf={r.repeatOf} weakCaption={r.weakCaption} />{/if}
			{#if r.engState}<EngagementStrip {r} />{/if}
			{#if r.dupCount}<div><DuplicateBadge count={r.dupCount} /></div>{/if}
			{#if r.deletedAt}<DeletedNotice {r} compact />{/if}
		</div>
	{/if}

	<!-- footer: link postingan (dan target panel) -->
	{#if r.url || target}
		<div class="mt-4 space-y-1.5 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs">
			{#if r.url}
				<a href={r.url} target="_blank" rel="noopener noreferrer" class="flex items-start gap-1.5 text-brand-600 hover:underline">
					<Link2 class="mt-px size-3.5 shrink-0" /><span class="flex-1 break-all">{host(r.url)}</span><UrlIssueBadge url={r.url} platform={r.platform} username={r.username} />
				</a>
			{/if}
			{#if target}
				<a href={target} target="_blank" rel="noopener noreferrer" class="flex items-start gap-1.5 text-slate-500 hover:text-slate-700 hover:underline">
					<CornerDownRight class="mt-px size-3.5 shrink-0" /><span class="break-all">target: {host(target)}</span>
				</a>
			{/if}
		</div>
	{:else}
		<div class="pb-4"></div>
	{/if}
</article>
