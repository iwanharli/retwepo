<script>
	import { Select } from 'bits-ui';
	import { Check, ChevronDown, Hash } from '@lucide/svelte';
	import { PLATFORMS } from '#lib/constants.js';
	import PlatformIcon from './PlatformIcon.svelte';

	/**
	 * Dropdown (Bits UI Select) untuk filter di halaman dan isian form.
	 * options: [[value, label, platform?]] — platform = ikon; name "platform" → ikon dari value, name "campaign*" → ikon #
	 * all:     label pilihan kosong (mis. "Semua platform"); tanpa ini tidak ada pilihan kosong (placeholder saja)
	 * variant: 'filter' (tersorot bila terisi) | 'form' (gaya input biasa); icon: ikon di depan bila pilihan tanpa ikon
	 * Nilai terkirim lewat input tersembunyi `name`; bisa bind:value; onchange dipanggil setelah memilih.
	 */
	let { name, value = $bindable(''), all = null, placeholder = 'Pilih…', options, label = all ?? placeholder, onchange = null, variant = 'filter', icon: Icon = null, id = undefined, required = false } = $props();
	const ALL = '__all'; // Bits UI tidak memakai '' sebagai pilihan
	const isCampaign = $derived(/^campaign/.test(name));
	let current = $state('');
	$effect.pre(() => {
		current = String(value ?? '') || (all ? ALL : '');
	});
	const items = $derived([
		...(all ? [{ value: ALL, label: all }] : []),
		...options.map(([v, l, p]) => ({ value: String(v), label: isCampaign ? String(l).replace(/^#/, '') : l, platform: p ?? (name === 'platform' ? v : null) }))
	]);
	const picked = $derived(items.find((i) => i.value === current) ?? null);
	const filled = $derived(Boolean(current) && current !== ALL);
	// wajib tapi kosong saat dikirim → bingkai merah + fokus ke dropdown (bukan gelembung browser di input tersembunyi)
	let invalid = $state(false);
	let triggerEl = $state(null);
	function oninvalid(e) {
		e.preventDefault();
		invalid = true;
		triggerEl?.focus();
	}
	function pick(v) {
		invalid = false;
		value = v === ALL ? '' : v;
		onchange?.();
	}
	const trigger = $derived(
		variant === 'form'
			? 'h-10 rounded-lg border-slate-200 bg-white text-slate-900 shadow-xs hover:border-slate-300 focus-visible:border-brand-500 focus-visible:ring-4 focus-visible:ring-brand-500/10 data-[state=open]:border-brand-500 data-[state=open]:ring-4 data-[state=open]:ring-brand-500/10'
			: `h-10 min-w-40 flex-1 basis-0 rounded-xl shadow-sm focus-visible:ring-2 focus-visible:ring-brand-500/30 data-[state=open]:ring-2 data-[state=open]:ring-brand-500/20 ${filled ? 'border-brand-300 bg-brand-50 font-medium text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}`
	);
</script>

{#snippet mark(item)}
	{#if item?.platform && PLATFORMS[item.platform]}<PlatformIcon platform={item.platform} size={18} class="shrink-0 rounded-full" />
	{:else if isCampaign && item && item.value !== ALL}<Hash class="size-4 shrink-0 text-violet-500" />
	{:else if Icon}<Icon class="size-4 shrink-0 text-slate-400" />{/if}
{/snippet}

<!-- nilai untuk form; `required` tetap divalidasi browser -->
<input class="sr-only" tabindex="-1" aria-hidden="true" {name} value={filled ? current : ''} {required} {oninvalid} />
<Select.Root type="single" bind:value={current} onValueChange={pick} {items}>
	<Select.Trigger bind:ref={triggerEl} {id} aria-label={label} aria-invalid={invalid || undefined} class="flex w-full items-center gap-2 border px-3 text-left text-sm transition outline-none {trigger} {invalid ? '!border-rose-400 ring-4 ring-rose-500/10' : ''}">
		{@render mark(picked)}
		<span class="min-w-0 flex-1 truncate {picked ? '' : 'text-slate-400'}">{picked?.label ?? placeholder}</span>
		<ChevronDown class="size-4 shrink-0 opacity-50" />
	</Select.Trigger>
	<Select.Portal>
		<Select.Content
			sideOffset={6}
			class="z-[70] max-h-[min(22rem,var(--bits-select-content-available-height))] w-[var(--bits-select-anchor-width)] min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg data-[state=open]:animate-in"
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
{#if invalid}<p class="mt-1 text-xs text-rose-600">Wajib dipilih</p>{/if}
