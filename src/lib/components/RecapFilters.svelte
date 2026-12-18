<script>
	import { page } from '$app/state';
	import { UserRound, X } from '@lucide/svelte';
	import { PLATFORMS, PLATFORM_KEYS } from '#lib/constants.js';
	import FilterBar from './FilterBar.svelte';
	import FilterSelect from './FilterSelect.svelte';
	import PlatformIcon from './PlatformIcon.svelte';

	/**
	 * Filter halaman rekap (Riwayat Rekap user & Semua Rekap admin).
	 * accounts: daftar akun milik user (halaman user) → dropdown akun; tanpa ini → dropdown platform
	 * filterUser / filterAccount: filter dari halaman lain (?user= / ?account=), tampil sebagai chip
	 */
	let { f, campaigns = [], accounts = null, filterUser = null, filterAccount = null, placeholder = 'Cari URL, catatan, username…' } = $props();

	function without(key) {
		const u = new URLSearchParams(page.url.search);
		u.delete(key);
		u.delete('page');
		return '?' + u;
	}
	const HOURS = Array.from({ length: 24 }, (_, i) => i);
	const pad = (h) => String(h).padStart(2, '0');
	// jam bulat sebagai pilihan; nilai "HH:MM" (mis. dari halaman export) ditambahkan agar tetap terlihat & ikut terkirim
	const hourOptions = (v, label) => [...(typeof v === 'string' ? [[v, label(v.replace(':', '.'))]] : []), ...HOURS.map((h) => [h, label(pad(h))])];
	// dropdown filter di halaman; tersorot bila aktif
	const sel = (on) => `input h-9 w-auto min-w-36 flex-1 py-0 text-[13px] sm:max-w-52 sm:min-w-0 sm:flex-none ${on ? 'border-brand-400 bg-brand-50 font-medium text-brand-700' : 'bg-white'}`;
	const chipCls = 'inline-flex h-7 items-center gap-1.5 rounded-full bg-brand-50 pr-2 text-xs font-medium text-brand-700 hover:bg-brand-100';
</script>

<FilterBar
	dates={{ from: f.from, to: f.to, allowAll: true }}
	search={{ value: f.q, placeholder }}
	managed={[accounts ? 'account' : 'platform', 'campaign', 'type', 'evidence', 'hfrom', 'hto']}
	inline={mainFilters}
	inlineKeys={[accounts ? 'account' : 'platform', 'campaign', 'type']}
	quickDates
	dateChildren={dateFilters}
	chips={filterUser || filterAccount ? chips : null}
>
	<FilterSelect name="evidence" value={f.evidence ?? ''} all="Semua bukti" options={[['url', 'Ada URL'], ['shot', 'Ada screenshot'], ['dup', 'URL duplikat']]} />
</FilterBar>

{#snippet mainFilters(submit)}
	{#if accounts}
		<select name="account" value={String(f.account ?? '')} onchange={submit} class={sel(f.account)} aria-label="Akun">
			<option value="">Semua akun</option>
			{#each accounts as a}<option value={String(a.id)}>{PLATFORMS[a.platform].short} · @{a.username}</option>{/each}
		</select>
	{:else}
		<!-- beberapa platform sekaligus (mis. dari link halaman lain) tetap terjaga sebagai satu pilihan -->
		<select name="platform" value={f.platforms.join(',')} onchange={submit} class={sel(f.platforms.length)} aria-label="Platform">
			<option value="">Semua platform</option>
			{#if f.platforms.length > 1}<option value={f.platforms.join(',')}>{f.platforms.length} platform</option>{/if}
			{#each PLATFORM_KEYS as k}<option value={k}>{PLATFORMS[k].label}</option>{/each}
		</select>
	{/if}
	<select name="campaign" value={String(f.campaign ?? '')} onchange={submit} class={sel(f.campaign)} aria-label="Kampanye">
		<option value="">Semua kampanye</option>
		{#each campaigns as c}<option value={String(c.id)}>#{c.name}</option>{/each}
	</select>
	<select name="type" value={f.type ?? ''} onchange={submit} class={sel(f.type)} aria-label="Tipe">
		<option value="">Semua tipe</option>
		<option value="post">Postingan</option>
		<option value="reply">Panel</option>
	</select>
{/snippet}

{#snippet dateFilters()}
	<!-- jam posting WIB (UTC+7) dikelompokkan dekat filter tanggal -->
	<div>
		<div class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Jam posting (WIB)</div>
		<div class="grid grid-cols-2 gap-2">
			<FilterSelect variant="select" name="hfrom" value={f.hfrom ?? ''} all="Dari 00.00" label="Jam posting dari (WIB)" options={hourOptions(f.hfrom, (t) => `Dari ${t.length > 2 ? t : `${t}.00`}`)} />
			<FilterSelect variant="select" name="hto" value={f.hto ?? ''} all="s/d 23.59" label="Sampai (WIB)" options={hourOptions(f.hto, (t) => `s/d ${t.length > 2 ? t : `${t}.59`}`)} />
		</div>
		<p class="mt-1.5 text-xs text-slate-500">Rentang dapat melewati tengah malam.</p>
	</div>
{/snippet}

{#snippet chips()}
	{#if filterUser}
		<a href={without('user')} class="{chipCls} pl-2.5" title="Hapus filter user"><UserRound class="size-3.5" />{filterUser.nickname ?? filterUser.email}<X class="size-3.5 opacity-60" /></a>
	{/if}
	{#if filterAccount}
		<a href={without('account')} class="{chipCls} pl-1.5" title="Hapus filter akun"
			><PlatformIcon platform={filterAccount.platform} size={18} class="rounded-full" />@{filterAccount.username}<X class="size-3.5 opacity-60" /></a
		>
	{/if}
{/snippet}
