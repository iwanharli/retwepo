<script>
	import { untrack } from 'svelte';
	import { Plus, X, AtSign } from '@lucide/svelte';
	import { PLATFORMS, PLATFORM_KEYS } from '#lib/constants.js';
	import PickSelect from './PickSelect.svelte';
	let { initial = [] } = $props();
	// nilai awal saja; setelah itu baris dikelola sendiri oleh komponen
	let rows = $state(untrack(() => (initial.length ? initial.map((r) => ({ ...r })) : [{ platform: 'twitter', username: '' }])));
</script>

<!-- wadah sempit (mis. kartu samping): platform di atas, username di bawahnya -->
<div class="space-y-2.5 @container">
	{#each rows as row, i (i)}
		<div class="flex flex-col gap-2 @md:flex-row {i ? 'border-t border-slate-100 pt-2.5 @md:border-0 @md:pt-0' : ''}">
			<div class="w-full shrink-0 @md:w-44"><PickSelect variant="form" name="platform" bind:value={row.platform} label="Platform" options={PLATFORM_KEYS.map((k) => [k, PLATFORMS[k].label])} /></div>
			<div class="flex min-w-0 flex-1 gap-2">
				<div class="relative min-w-0 flex-1">
					<AtSign class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
					<input class="input pl-9" name="username" placeholder="username atau URL profil" bind:value={row.username} autocomplete="off" />
				</div>
				{#if rows.length > 1}
					<button type="button" class="btn btn-ghost btn-icon h-10 shrink-0 text-slate-400 hover:text-rose-600" aria-label="Hapus baris" onclick={() => rows.splice(i, 1)}><X /></button>
				{/if}
			</div>
		</div>
	{/each}
	<button type="button" class="btn btn-soft-brand btn-sm" onclick={() => rows.push({ platform: 'instagram', username: '' })}>
		<Plus /> Tambah baris
	</button>
</div>
