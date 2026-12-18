<script>
	import { Users, SearchX, Eye } from '@lucide/svelte';
	import { PLATFORMS, PLATFORM_KEYS, USER_STATUS, fmtDate, fmtNum, fmtCompact, daysAgoWib, daysAgoLabel } from '#lib/constants.js';
	import Badge from '#lib/components/Badge.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import PlatformIcon from '#lib/components/PlatformIcon.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import Flash from '#lib/components/Flash.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import UserActions from '#lib/components/UserActions.svelte';
	import UserListToolbar from '#lib/components/UserListToolbar.svelte';
	import CreateUserDialog from '#lib/components/CreateUserDialog.svelte';
	import SortTh from '#lib/components/SortTh.svelte';
	let { data, form } = $props();

	// tab Aktif: semua statusnya sama, kolom Status tidak perlu
	const showStatus = $derived(data.f.status !== 'approved');
	// akun aktif dikelompokkan per platform: tinggi baris tetap walau akunnya puluhan
	const byPlatform = (accounts) =>
		PLATFORM_KEYS.map((key) => ({ key, names: (accounts ?? []).filter((a) => a.status === 'approved' && a.platform === key).map((a) => `@${a.username}`) })).filter((g) => g.names.length);
</script>

<svelte:head><title>User Terverifikasi · Admin Retwepo</title></svelte:head>

<PageHeader title="User Terverifikasi" description="{fmtNum(data.total)} user sesuai tab & filter, beserta aktivitas rekapnya" icon={Users}>
	{#snippet actions()}
		<CreateUserDialog />
	{/snippet}
</PageHeader>

<UserListToolbar
	f={data.f}
	counts={data.counts}
	campaigns={data.campaigns}
	tabs={[['approved', 'Aktif'], ['suspended', 'Ditangguhkan'], ['all', 'Semua']]}
/>
<Flash {form} />

{#if data.rows.length}
	<div class="card overflow-x-auto p-0">
		<table class="table table-cards table-compact {showStatus ? 'md:min-w-[1080px]' : 'md:min-w-[900px]'}">
			<thead>
				<tr>
					<SortTh key="name" label="User" sort={data.f.sort} />
					<SortTh key="ewallet" label="E-wallet" sort={data.f.sort} class="w-36" />
					<SortTh key="accounts" label="Akun aktif" sort={data.f.sort} defaultDir="desc" class="hidden w-48 {showStatus ? 'min-[1800px]:table-cell' : 'min-[1440px]:table-cell'}" />
					<SortTh key="today" label="Hari ini" sort={data.f.sort} defaultDir="desc" align="right" class="w-24 whitespace-nowrap" />
					<SortTh key="week" label="7 hari" sort={data.f.sort} defaultDir="desc" align="right" class="hidden w-20 whitespace-nowrap {showStatus ? 'min-[1800px]:table-cell' : '2xl:table-cell'}" />
					<SortTh key="month" label="30 hari" sort={data.f.sort} defaultDir="desc" align="right" class="w-22 whitespace-nowrap" />
					<SortTh key="views" label="Views" sort={data.f.sort} defaultDir="desc" align="right" class="w-22 whitespace-nowrap" />
					<SortTh key="active" label="Hari aktif" sort={data.f.sort} defaultDir="desc" class="w-32 whitespace-nowrap" />
					<SortTh key="last" label="Terakhir" sort={data.f.sort} defaultDir="desc" class="w-28 whitespace-nowrap" />
					{#if showStatus}<SortTh key="status" label="Status" sort={data.f.sort} class="w-38" />{/if}
					<th class="w-24 text-right">Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as u (u.id)}
					{@const days = daysAgoWib(u.last_at)}
					<tr class="hover:bg-slate-50/70">
						<td data-label="">
							<a href="/admin/members/{u.id}" class="group flex min-w-0 items-center gap-2.5">
								<Avatar user={{ nickname: u.nickname, email: u.email, avatarUrl: u.avatar_url }} size={30} />
								<span class="min-w-0 leading-tight">
									<span class="flex items-center gap-1.5 font-medium text-slate-900 group-hover:text-brand-600">
										<span class="truncate">{u.nickname ?? '—'}</span>
										{#if u.role === 'admin'}<Badge cls="bg-brand-100 text-brand-700">admin</Badge>{/if}
									</span>
									<span class="block truncate text-xs text-slate-500" title={u.email}>{u.email}</span>
								</span>
							</a>
						</td>
						<td class="whitespace-nowrap" data-label="E-wallet">
							{#if u.ewallet_number}
								<div class="leading-tight">
									<div class="text-[13px] text-slate-800">{u.ewallet_number}</div>
									<div class="text-xs text-slate-500">{u.ewallet_provider}</div>
								</div>
							{:else}<span class="text-xs text-slate-400">Belum diisi</span>{/if}
						</td>
						<td class="hidden {showStatus ? 'min-[1800px]:table-cell' : 'min-[1440px]:table-cell'}" data-label="Akun aktif">
							<div class="flex items-center gap-1.5">
								{#each byPlatform(u.accounts) as g (g.key)}
									<span class="flex w-5.5 flex-col items-center gap-0.5" title="{g.names.length} akun {PLATFORMS[g.key].label}: {g.names.slice(0, 10).join(', ')}{g.names.length > 10 ? ', …' : ''}">
										<PlatformIcon platform={g.key} size={20} />
										{#if g.names.length > 1}<span class="text-[11px] leading-none font-medium text-slate-600">{g.names.length}</span>{/if}
									</span>
								{:else}<span class="text-slate-300">—</span>{/each}
							</div>
						</td>
						<td class="text-right" data-label="Hari ini">{#if u.today}<span class="font-semibold text-emerald-600">{fmtNum(u.today)}</span>{:else}<span class="text-slate-300">0</span>{/if}</td>
						<td class="hidden text-right text-slate-600 {showStatus ? 'min-[1800px]:table-cell' : '2xl:table-cell'}" data-label="7 hari">{fmtNum(u.week)}</td>
						<td class="text-right font-semibold" data-label="30 hari">{fmtNum(u.month)}</td>
						<td class="text-right {u.views === null ? 'text-slate-300' : 'text-slate-700'}" data-label="Views 30 hari" title={u.views === null ? 'Belum ada data views' : `${fmtNum(u.views)} views dari rekap 30 hari terakhir`}>{u.views === null ? '—' : fmtCompact(u.views)}</td>
						<td data-label="Hari aktif" title="{u.active_days} dari 30 hari terakhir ada rekapnya">
							<div class="flex items-center gap-2">
								<span class="h-1.5 w-12 overflow-hidden rounded-full bg-slate-100"><span class="block h-full rounded-full bg-brand-500" style="width:{Math.min(100, (u.active_days / 30) * 100)}%"></span></span>
								<span class="text-xs text-slate-600">{u.active_days}/30</span>
							</div>
						</td>
						<td class="whitespace-nowrap" data-label="Terakhir rekap">
							<span class="text-[13px] {days === null || days >= 7 ? 'text-rose-600' : 'text-slate-600'}" title={u.last_at ? fmtDate(u.last_at, true) : ''}>{days === null ? 'belum pernah' : daysAgoLabel(days)}</span>
						</td>
						{#if showStatus}
							<td data-label="Status">
								<div title={u.status_note ?? ''}>
									<Badge cls={USER_STATUS[u.status].cls} dot>{u.status === 'approved' ? 'Aktif' : USER_STATUS[u.status].label}</Badge>
									{#if u.status_note}<div class="mt-0.5 truncate text-xs text-slate-500">{u.status_note}</div>{/if}
								</div>
							</td>
						{/if}
						<td data-cell="actions"><div class="flex justify-end gap-1"><a href="/admin/members/{u.id}" class="btn btn-soft-brand btn-sm md:w-8 md:px-0" title="Lihat detail user" aria-label="Detail user"><Eye /><span class="md:hidden">Detail</span></a><UserActions {u} compact /></div></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<Pagination current={data.page} total={data.total} perPage={data.perPage} />
{:else}
	<EmptyState icon={SearchX} title="Tidak ada user" description="Tidak ada user terverifikasi yang cocok dengan pencarian atau filter." />
{/if}
