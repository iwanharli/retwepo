<script>
	import { EWALLETS, PLATFORMS, PLATFORM_KEYS } from '#lib/constants.js';
	import FilterTabs from './FilterTabs.svelte';
	import FilterBar from './FilterBar.svelte';
	import FilterSelect from './FilterSelect.svelte';
	import PickSelect from './PickSelect.svelte';

	/**
	 * tabs: [[status, label]] — status 'all' = semua; counts: jumlah per status
	 * campaigns: bila diisi (User Terverifikasi), filter lengkap ikut tampil; nilainya ditangani USER_FILTERS di server/users.js
	 */
	let { f, tabs, counts, campaigns = null, placeholder = 'Cari nama, email, e-wallet, username sosmed…' } = $props();

	const count = (st) => (st !== 'all' ? (counts[st] ?? 0) : Object.values(counts).reduce((a, b) => a + b, 0));
	const hasAll = $derived(tabs.some(([st]) => st === 'all'));
	const INLINE = ['activity', 'platform', 'ewallet', 'campaign'];
	const ACTIVITY = [['today', 'Sudah rekap hari ini'], ['notoday', 'Belum rekap hari ini'], ['week', 'Aktif 7 hari terakhir'], ['idle7', 'Tidak aktif > 7 hari'], ['idle30', 'Tidak aktif > 30 hari'], ['never', 'Belum pernah rekap']];
</script>

<FilterTabs current={f.status ?? (hasAll ? 'all' : null)} items={tabs.map(([st, label]) => ({ value: st, label, count: count(st), alert: st === 'pending' ? 'amber' : undefined }))} />
{#if campaigns}
	<FilterBar search={{ value: f.q, placeholder }} managed={[...INLINE, 'volume', 'holder', 'joined', 'role']} inline={main} inlineKeys={INLINE}>
		<FilterSelect name="volume" value={f.volume ?? ''} all="Semua jumlah" label="Rekap 30 hari terakhir" options={[['0', 'Tanpa rekap'], ['low', '1–29 rekap'], ['mid', '30–99 rekap'], ['high', '100+ rekap']]} />
		<FilterSelect name="holder" value={f.holder ?? ''} all="Semua hasil" label="Cek nama e-wallet" options={[['found', 'Nama ditemukan'], ['not_found', 'Nomor tidak ditemukan'], ['unchecked', 'Belum dicek']]} />
		<FilterSelect name="joined" value={f.joined ?? ''} all="Semua waktu" label="Waktu daftar" options={[['week', 'Daftar 7 hari terakhir'], ['month', 'Daftar 30 hari terakhir'], ['older', 'Daftar > 30 hari lalu']]} />
		<FilterSelect name="role" value={f.role ?? ''} all="Semua peran" options={[['user', 'Member'], ['admin', 'Admin']]} />
	</FilterBar>
{:else}
	<FilterBar search={{ value: f.q, placeholder }} />
{/if}

{#snippet main(submit)}
	<PickSelect name="activity" value={f.activity ?? ''} all="Semua aktivitas" label="Aktivitas" onchange={submit} options={ACTIVITY} />
	<PickSelect name="platform" value={f.platform ?? ''} all="Semua platform" label="Platform akun aktif" onchange={submit} options={[...PLATFORM_KEYS.map((k) => [k, PLATFORMS[k].label]), ['none', 'Tanpa akun aktif']]} />
	<PickSelect name="ewallet" value={f.ewallet ?? ''} all="Semua e-wallet" label="E-wallet" onchange={submit} options={[...EWALLETS.map((e) => [e, e]), ['none', 'Belum diisi']]} />
	<PickSelect name="campaign" value={String(f.campaign ?? '')} all="Semua kampanye" label="Pernah rekap di kampanye" onchange={submit} options={campaigns.map((c) => [c.id, c.name])} />
{/snippet}
