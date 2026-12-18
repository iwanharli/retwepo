<script>
	import { Select } from 'bits-ui';
	import { Check, ChevronDown, Hash } from '@lucide/svelte';
	import { PLATFORMS } from '#lib/constants.js';
	import PlatformIcon from './PlatformIcon.svelte';

	/**
	 * Dropdown filter langsung di halaman (Bits UI Select).
	 * options: [[value, label, platform?]] — platform = ikon (untuk name="platform" otomatis dari value)
	 * value '' = semua (label `all`); nilai terkirim lewat input tersembunyi `name`; onchange dipanggil setelah memilih
	 */
	let { name, value = '', all, options, label = all, onchange = null } = $props();
	const ALL = '__all'; // Bits UI tidak memakai '' sebagai pilihan
	let current = $state(ALL);
	$effect.pre(() => {
		current = String(value ?? '') || ALL;
	});
	const items = $derived([
		{ value: ALL, label: all },
		...options.map(([v, l, p]) => ({ value: String(v), label: name === 'campaign' ? String(l).replace(/^#/, '') : l, platform: p ?? (name === 'platform' ? v : null) }))
	]);
	const picked = $derived(items.find((i) => i.value === current) ?? items[0]);
</script>

{#snippet mark(item)}
	{#if item.platform && PLATFORMS[item.platform]}<PlatformIcon platform={item.platform} size={18} class="shrink-0 rounded-full" />
	{:else if name === 'campaign' && item.value !== ALL}<Hash class="size-4 shrink-0 text-violet-500" />{/if}
{/snippet}

<input type="hidden" {name} value={current === ALL ? '' : current} />
<Select.Root type="single" bind:value={current} onValueChange={() => onchange?.()} {items}>
	<Select.Trigger
		aria-label={label}
		class="flex h-10 min-w-40 flex-1 basis-0 items-center gap-2 rounded-xl border px-3 text-left text-sm shadow-sm transition outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 data-[state=open]:ring-2 data-[state=open]:ring-brand-500/20 {current !== ALL
			? 'border-brand-300 bg-brand-50 font-medium text-brand-700'
			: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}"
	>
		{@render mark(picked)}
		<span class="min-w-0 flex-1 truncate">{picked.label}</span>
		<ChevronDown class="size-4 shrink-0 opacity-50" />
	</Select.Trigger>
	<Select.Portal>
		<Select.Content
			sideOffset={6}
			class="z-50 max-h-[min(22rem,var(--bits-select-content-available-height))] w-[var(--bits-select-anchor-width)] min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg data-[state=open]:animate-in"
		>
			<Select.Viewport class="scroll-thin">
				{#each items as item (item.value)}
					<Select.Item
						value={item.value}
						label={item.label}
						class="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none select-none data-highlighted:bg-slate-100 data-selected:font-medium data-selected:text-brand-700"
					>
						{#snippet children({ selected })}
							{@render mark(item)}
							<span class="min-w-0 flex-1 truncate">{item.label}</span>
							{#if selected}<Check class="size-4 shrink-0" />{/if}
						{/snippet}
					</Select.Item>
				{/each}
			</Select.Viewport>
		</Select.Content>
	</Select.Portal>
</Select.Root>
