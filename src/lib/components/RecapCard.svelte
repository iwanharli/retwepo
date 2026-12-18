<script>
	import { Link2, CornerDownRight, Clock, Eye } from '@lucide/svelte';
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
		<a href={href ?? `/uploads/${shot}`} target={href ? undefined : '_blank'} class="relative mx-4 block overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-900/[0.06]">
			<Thumb path={shot} alt="screenshot" natural dim={Boolean(r.deletedAt)} class="transition-transform duration-500 group-hover:scale-[1.02]" />
			<!-- bayangan bawah: tanda screenshot panjang dipotong -->
			<span class="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-900/10 to-transparent"></span>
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
