<script>
	import { ChevronDown, CircleCheck } from '@lucide/svelte';
	import { CAPTION_SCOPES, fmtNum, fmtDate } from '#lib/constants.js';
	import PlatformTag from './PlatformTag.svelte';
	import PlatformIcon from './PlatformIcon.svelte';
	import EmptyState from './EmptyState.svelte';
	/** caption: { scope, scopes, found, groups } dari reviewRecaps; near: kelompok mirip (tampilkan persentase & caption tiap rekap) */
	let { caption, near = false, scopeHref } = $props();
	const tabs = $derived([null, ...Object.keys(CAPTION_SCOPES).filter((k) => caption.scopes[k])]);
	const all = $derived(Object.values(caption.scopes).reduce((a, b) => a + b, 0));
</script>

{#if all}
	<div class="scroll-none mb-3 flex gap-1.5 overflow-x-auto p-0.5" role="group" aria-label="Cakupan">
		{#each tabs as k (k)}
			{@const on = caption.scope === k}
			<a
				href={scopeHref(k)}
				data-sveltekit-reset="false"
				aria-current={on ? 'true' : undefined}
				title={k ? CAPTION_SCOPES[k].desc : undefined}
				class="flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium ring-1 transition {on ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200 hover:text-slate-900'}"
			>
				{k ? CAPTION_SCOPES[k].label : 'Semua kelompok'}
				<span class="text-xs tabular-nums opacity-70">{fmtNum(k ? caption.scopes[k] : all)}</span>
			</a>
		{/each}
	</div>
{/if}

<p class="mb-4 text-xs text-slate-500">
	Huruf besar, tanda baca, emoji, tagar, dan link diabaikan. Dibandingkan dengan semua caption yang pernah terbaca, jadi satu kelompok bisa memuat rekap di luar filter. Caption user yang sama di platform berbeda dianggap wajar dan tidak dihitung di kartu.
	{#if caption.found > caption.groups.length}Ditampilkan {fmtNum(caption.groups.length)} dari {fmtNum(caption.found)} kelompok; persempit dengan filter.{/if}
</p>

<div class="space-y-3">
	{#each caption.groups as g (g.items[0].id)}
		{@const s = CAPTION_SCOPES[g.scope]}
		<details class="group card p-0">
			<summary class="flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
				<span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-700 tabular-nums">{fmtNum(g.items.length)}×</span>
				<span class="min-w-0 flex-1">
					<span class="line-clamp-2 text-sm break-words whitespace-pre-line text-slate-900 group-open:line-clamp-none">{g.caption}</span>
					<span class="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
						<span class="rounded-md px-1.5 py-0.5 font-medium ring-1 {s.cls}" title={s.desc}>{s.label}</span>
						<span>{fmtNum(g.users)} user · {fmtNum(g.accounts)} akun</span>
						<span class="flex items-center gap-1">{#each new Set(g.items.map((r) => r.platform)) as p (p)}<PlatformIcon platform={p} size={16} />{/each}</span>
					</span>
				</span>
				<ChevronDown class="mt-1 size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
			</summary>
			<ul class="max-h-[28rem] divide-y divide-slate-100 overflow-auto border-t border-slate-100">
				{#each g.items as r, i (r.id)}
					<li class="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-sm">
						<a href="/admin/social/{r.accountId}" class="min-w-0 hover:underline"><PlatformTag platform={r.platform} username={r.username} /></a>
						<a href="/admin/members/{r.userId}" class="truncate text-slate-600 hover:text-brand-600 hover:underline">{r.owner}</a>
						<span class="ml-auto text-xs whitespace-nowrap text-slate-500">{fmtDate(r.postedAt, true)}</span>
						{#if near}<span class="w-20 text-right text-xs font-semibold text-slate-700 tabular-nums" title="Kemiripan dengan caption pertama">{i ? `${Math.floor(r.sim * 100)}% mirip` : 'Pertama'}</span>{/if}
						<a href="/admin/recaps/{r.id}" class="btn btn-soft-brand btn-sm">Lihat rekap</a>
						{#if near && i}<p class="line-clamp-3 w-full text-xs break-words text-slate-500" title={r.caption}>{r.caption}</p>{/if}
					</li>
				{/each}
			</ul>
		</details>
	{:else}
		<EmptyState icon={CircleCheck} title="Tidak ada caption yang {near ? 'mirip' : 'sama'}" description="Belum ditemukan pada periode dan filter ini. Caption dibaca bertahap, jadi hasilnya bisa bertambah." />
	{/each}
</div>
