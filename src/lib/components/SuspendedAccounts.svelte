<script>
	import { Ban, ChevronDown } from '@lucide/svelte';
	import { fmtNum, fmtDate } from '#lib/constants.js';
	import PlatformTag from './PlatformTag.svelte';
	/** accounts: hasil suspendedAccounts (server/issues-core.js); open: terbuka sejak awal; recapsHref(accountId): link daftar rekapnya */
	let { accounts, open = false, recapsHref } = $props();
</script>

<details class="group card mb-4 p-0" {open}>
	<summary class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
		<span class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600"><Ban class="size-4" /></span>
		<span class="min-w-0 flex-1">
			<span class="block text-sm font-semibold text-slate-900">{fmtNum(accounts.length)} akun ditangguhkan atau privat</span>
			<span class="block text-xs text-slate-500">Postingannya tidak bisa dilihat publik. X tidak membedakan keduanya; buka profilnya untuk memastikan.</span>
		</span>
		<ChevronDown class="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
	</summary>
	<div class="max-h-96 overflow-auto border-t border-slate-100">
		<table class="table table-cards table-compact md:min-w-[680px]">
			<thead>
				<tr>
					<th>Akun</th>
					<th class="w-44">Pemilik</th>
					<th class="w-32 text-right">Rekap hilang</th>
					<th class="w-44">Terakhir dicek</th>
					<th class="w-32"></th>
				</tr>
			</thead>
			<tbody>
				{#each accounts as a (a.accountId)}
					<tr class="hover:bg-slate-50/70">
						<td data-label=""><a href="/admin/social/{a.accountId}" class="hover:underline"><PlatformTag platform={a.platform} username={a.username} /></a></td>
						<td data-label="Pemilik"><a href="/admin/members/{a.userId}" class="text-slate-700 hover:text-brand-600 hover:underline">{a.owner}</a></td>
						<td class="text-right font-semibold" data-label="Rekap hilang" title="{fmtNum(a.lost)} dari {fmtNum(a.total)} postingan yang sudah dicek">{fmtNum(a.lost)}</td>
						<td class="whitespace-nowrap text-slate-500" data-label="Terakhir dicek">{fmtDate(a.checkedAt, true)}</td>
						<td class="text-right" data-cell="actions"><a href={recapsHref(a.accountId)} class="btn btn-soft-brand btn-sm">Lihat rekap</a></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</details>
