<script>
	import { page } from '$app/state';
	import { ScanSearch, CircleCheck, UserRoundX, SearchX, CopyCheck, MessageCircle, AtSign, CalendarClock, Files, Diff, TextSearch } from '@lucide/svelte';
	import RecapFeed from '#lib/components/RecapFeed.svelte';
	import RecapFilters from '#lib/components/RecapFilters.svelte';
	import ViewToggle from '#lib/components/ViewToggle.svelte';
	import Flash from '#lib/components/Flash.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import SuspendedAccounts from '#lib/components/SuspendedAccounts.svelte';
	import CaptionGroups from '#lib/components/CaptionGroups.svelte';
	import { RECAP_ISSUES, GONE_REASONS, fmtNum } from '#lib/constants.js';

	let { data, form } = $props();
	const ICONS = { nopost: UserRoundX, gone: SearchX, repeat: CopyCheck, comment: MessageCircle, username: AtSign, late: CalendarClock, samecap: Files, nearcap: Diff, weakcap: TextSearch };
	const SECTIONS = [false, true].map((caption) => Object.entries(RECAP_ISSUES).filter(([, it]) => !!it.caption === caption));

	// klik kartu yang sedang aktif = kembali ke semua alasan
	function href(key) {
		const u = new URLSearchParams(page.url.search);
		u.delete('reason');
		u.delete('scope');
		if (data.issue === key) u.delete('issue');
		else u.set('issue', key);
		return `?${u}`;
	}
	// penyebab postingan hilang (& akun tertentu); filter lain tetap
	function reasonHref(reason, account = null) {
		const u = new URLSearchParams(page.url.search);
		u.set('issue', 'gone');
		if (reason) u.set('reason', reason);
		else u.delete('reason');
		if (account) u.set('account', account);
		return `?${u}`;
	}
	function scopeHref(scope) {
		const u = new URLSearchParams(page.url.search);
		if (scope) u.set('scope', scope);
		else u.delete('scope');
		return `?${u}`;
	}
	const goneView = $derived(data.issue === 'gone');
	const reasonTabs = $derived([null, ...Object.keys(GONE_REASONS).filter((k) => data.reasons[k])]);
</script>

<svelte:head><title>Analisis · Admin Retwepo</title></svelte:head>

<PageHeader title="Analisis" description="{fmtNum(data.flagged)} dari {fmtNum(data.checked)} rekap perlu diperiksa" icon={ScanSearch} />

<RecapFilters f={data.f} campaigns={data.campaigns} filterAccount={data.filterAccount} placeholder="Cari nama user, email, username sosmed, URL, catatan…" />
<Flash {form} />

{#each SECTIONS as items, i (i)}
	{#if i}
		<div class="mb-2 flex flex-wrap items-baseline gap-x-3">
			<h2 class="text-sm font-semibold text-slate-900">Caption</h2>
			<p class="text-xs text-slate-500">Terbaca {fmtNum(data.caption.read)} dari {fmtNum(data.caption.total)} postingan. Teks di dalam gambar tidak dibaca.</p>
		</div>
	{/if}
	<div class="mb-4 grid gap-3 {i ? 'sm:grid-cols-3' : 'grid-cols-2 md:grid-cols-3 2xl:grid-cols-6'}">
		{#each items as [key, it] (key)}
			{@const Icon = ICONS[key]}
			{@const on = data.issue === key}
			{@const n = data.counts[key]}
			<a
				href={href(key)}
				data-sveltekit-reset="false"
				aria-current={on ? 'true' : undefined}
				class="rounded-2xl border p-4 shadow-card transition hover:border-brand-300 {on ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-200/80 bg-white'}"
			>
				<div class="flex items-center justify-between">
					<Icon class="size-4.5 {n ? 'text-amber-600' : 'text-slate-300'}" />
					<span class="text-xl font-semibold tabular-nums {n ? 'text-slate-900' : 'text-slate-300'}">{fmtNum(n)}</span>
				</div>
				<div class="mt-2 text-sm leading-snug font-medium text-slate-800">{it.label}</div>
				<div class="mt-0.5 text-xs text-slate-500">{it.desc}</div>
			</a>
		{/each}
	</div>
{/each}

{#if goneView && data.counts.gone}
	<div class="scroll-none mb-4 flex gap-1.5 overflow-x-auto p-0.5" role="group" aria-label="Penyebab">
		{#each reasonTabs as k (k)}
			{@const on = data.reason === k}
			<a
				href={reasonHref(k)}
				data-sveltekit-reset="false"
				aria-current={on ? 'true' : undefined}
				title={k ? GONE_REASONS[k].desc : undefined}
				class="flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium ring-1 transition {on ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200 hover:text-slate-900'}"
			>
				{k ? GONE_REASONS[k].label : 'Semua penyebab'}
				<span class="text-xs tabular-nums opacity-70">{fmtNum(k ? data.reasons[k] : data.counts.gone)}</span>
			</a>
		{/each}
	</div>
{/if}

{#if data.suspended.length && (!data.issue || goneView) && [null, 'suspended'].includes(data.reason) && !data.f.account}
	<SuspendedAccounts accounts={data.suspended} open={goneView} recapsHref={(id) => reasonHref('suspended', id)} />
{/if}

{#if data.caption.groups}
	<CaptionGroups caption={data.caption} near={data.issue === 'nearcap'} {scopeHref} />
{:else}
	<div class="mb-4 flex items-center justify-between gap-4">
		<p class="text-xs text-slate-500">Tanda ini bahan pemeriksaan, belum tentu pelanggaran. Satu rekap bisa punya beberapa alasan, dan tetap dihitung sampai Anda menghapusnya.</p>
		<ViewToggle view={data.view} />
	</div>

	<RecapFeed list={data.list} feedUrl="/admin/analysis/feed" detailBase="/admin/recaps" sort={data.sort} view={data.view} showOwner canDelete>
		{#snippet empty()}
			<EmptyState icon={CircleCheck} title="Tidak ada yang perlu diperiksa" description="Semua rekap pada periode dan filter ini terlihat wajar." />
		{/snippet}
	</RecapFeed>
{/if}
