<script>
	import { TriangleAlert } from '@lucide/svelte';
	import { RECAP_ISSUES } from '#lib/constants.js';
	/** issues: kunci RECAP_ISSUES — alasan rekap perlu diperiksa; repeatOf: ID rekap pertama dengan postingan yang sama; weakCaption: isi caption yang lemah */
	let { issues, repeatOf = null, weakCaption = null } = $props();
</script>

<div class="flex flex-wrap gap-1.5">
	{#each issues as k (k)}
		{@const first = k === 'repeat' && repeatOf ? `/admin/recaps/${repeatOf}` : null}
		<svelte:element this={first ? 'a' : 'span'} href={first} class="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-amber-800 ring-1 ring-amber-200 {first ? 'hover:bg-amber-100' : ''}" title={first ? 'Buka rekap pertama dengan postingan ini' : RECAP_ISSUES[k].desc}>
			<TriangleAlert class="size-3" /> {RECAP_ISSUES[k].label}{first ? ` · lihat #${repeatOf}` : ''}
		</svelte:element>
	{/each}
	{#if issues.includes('weakcap')}
		<p class="line-clamp-2 w-full text-xs break-words text-slate-500">{weakCaption ? `“${weakCaption}”` : 'Caption kosong'}</p>
	{/if}
</div>
