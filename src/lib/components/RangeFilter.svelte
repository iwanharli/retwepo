<script>
	import { PLATFORMS, PLATFORM_KEYS } from '#lib/constants.js';
	import FilterBar from './FilterBar.svelte';
	import FilterSelect from './FilterSelect.svelte';
	import PickSelect from './PickSelect.svelte';

	/**
	 * Filter rentang tanggal (+ kampanye / platform opsional) dalam kartu filter standar.
	 * platforms / campaign: undefined = dropdown tidak ditampilkan; campaigns: pilihan kampanye
	 * children: dropdown tambahan, namanya didaftarkan di `extra`
	 * inline: semua filter langsung di halaman tanpa drawer (periode + tanggal, lalu kampanye & platform)
	 */
	let { from, to, platforms = undefined, campaign = undefined, campaigns = [], extra = [], search = null, children = null, inline = false } = $props();
	const managed = $derived([...(campaign !== undefined ? ['campaign'] : []), ...(platforms !== undefined ? ['platform'] : []), ...extra]);
</script>

{#snippet onPage(submit)}
	{#if campaign !== undefined}
		<PickSelect name="campaign" value={String(campaign ?? '')} all="Semua kampanye" label="Kampanye" onchange={submit} options={campaigns.map((c) => [c.id, c.name])} />
	{/if}
	{#if platforms !== undefined}
		<!-- beberapa platform sekaligus (mis. dari link halaman lain) tetap terjaga sebagai satu pilihan -->
		<PickSelect
			name="platform"
			value={platforms.join(',')}
			all="Semua platform"
			label="Platform"
			onchange={submit}
			options={[...(platforms.length > 1 ? [[platforms.join(','), `${platforms.length} platform`]] : []), ...PLATFORM_KEYS.map((k) => [k, PLATFORMS[k].label])]}
		/>
	{/if}
{/snippet}

{#if inline}
	<FilterBar dates={{ from, to }} {managed} {search} quickDates drawer={false} inline={managed.length ? onPage : null} inlineKeys={managed} />
{:else}
<FilterBar dates={{ from, to }} {managed} {search}>
	{#if campaign !== undefined}
		<FilterSelect name="campaign" value={campaign ?? ''} all="Semua kampanye" options={campaigns.map((c) => [c.id, `#${c.name}`])} />
	{/if}
	{#if platforms !== undefined}
		<FilterSelect name="platform" multiple value={platforms} all="Semua platform" options={PLATFORM_KEYS.map((k) => [k, PLATFORMS[k].label])} />
	{/if}
	{#if children}{@render children()}{/if}
</FilterBar>
{/if}
