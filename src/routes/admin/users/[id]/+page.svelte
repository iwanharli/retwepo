<script>
	import { toastResult } from '#lib/toast.svelte.js';
	import { enhance } from '$app/forms';
	import { invalidate, invalidateAll } from '$app/navigation';
	import { PLATFORMS, PLATFORM_KEYS, USER_STATUS, ACCOUNT_STATUS, fmtDate, fmtNum, fmtCompact } from '#lib/constants.js';
	import Badge from '#lib/components/Badge.svelte';
	import Stat from '#lib/components/Stat.svelte';
	import Chart from '#lib/components/Chart.svelte';
	import PlatformIcon from '#lib/components/PlatformIcon.svelte';
	import PlatformTag from '#lib/components/PlatformTag.svelte';
	import ProfileLink from '#lib/components/ProfileLink.svelte';
	import RecapCard from '#lib/components/RecapCard.svelte';
	import RecapMasonry from '#lib/components/RecapMasonry.svelte';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import RecapDrawer from '#lib/components/RecapDrawer.svelte';
	import RangeFilter from '#lib/components/RangeFilter.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import Flash from '#lib/components/Flash.svelte';
	import UserActions from '#lib/components/UserActions.svelte';
	import SortTh from '#lib/components/SortTh.svelte';
	import ActionDialog from '#lib/components/ActionDialog.svelte';
	import AddAccountDialog from '#lib/components/AddAccountDialog.svelte';
	import EditUserDialog from '#lib/components/EditUserDialog.svelte';
	import EwalletCheck from '#lib/components/EwalletCheck.svelte';
	import AccountSummary from '#lib/components/AccountSummary.svelte';
	import { Check, X, ShieldX, CalendarDays, FileText, Reply, Clock, Layers, ChevronDown, ChevronsUpDown, ChevronsDownUp } from '@lucide/svelte';

	let { data, form } = $props();
	// tujuan klik kartu statistik: Semua Rekap milik user ini
	const recapsHref = (extra = {}, all = false) =>
		`/admin/recaps?${new URLSearchParams({ user: String(data.u.id), from: all ? '' : data.range.from, to: all ? '' : data.range.to, ...extra })}`;
	const u = $derived(data.u);
	const st = $derived(data.stats);

	// tabel akun: diurutkan di sisi klien (datanya sedikit & dimuat sekaligus)
	let accSort = $state({ key: 'created_at', dir: 'asc' });
	const sortAccounts = (key, dir) => (accSort = { key, dir });
	const accounts = $derived.by(() => {
		const { key, dir } = accSort;
		const val = (a) => (key.endsWith('_at') ? (a[key] ? new Date(a[key]).getTime() : null) : typeof a[key] === 'string' ? a[key].toLowerCase() : a[key]);
		return st.perAccount.map((a) => ({ ...a, avg_views: a.views_n ? a.views / a.views_n : null })).sort((a, b) => {
			const x = val(a), y = val(b);
			if (x === y) return 0;
			if (x === null) return 1; // kosong selalu di akhir
			if (y === null) return -1;
			return (x < y ? -1 : 1) * (dir === 'asc' ? 1 : -1);
		});
	});

	// kolom engagement tabel akun (rekap periode ini)
	const ENG = [['views', 'Views'], ['likes', 'Likes'], ['reposts', 'Repost'], ['comments', 'Komentar'], ['avg_views', 'Views/rekap']];
	const eng = (v) => (v === null || v === undefined ? '—' : fmtCompact(v));

	// akun per platform; terbuka bila akunnya sedikit atau ada yang menunggu ditinjau, selain itu diringkas
	const groups = $derived(
		PLATFORM_KEYS.map((key) => {
			const list = accounts.filter((a) => a.platform === key);
			const sum = (k) => list.reduce((n, a) => n + (a[k] ?? 0), 0);
			// engagement grup: null bila tidak satu pun akunnya punya angka itu
			const eng = Object.fromEntries(ENG.map(([k]) => [k, list.some((a) => a[k] !== null) ? sum(k) : null]));
			const viewsN = sum('views_n');
			const last = Math.max(0, ...list.map((a) => (a.last_at ? new Date(a.last_at).getTime() : 0)));
			return {
				key, list, inRange: sum('in_range'), total: sum('total'), lastAt: last ? new Date(last) : null,
				...eng, avg_views: viewsN ? eng.views / viewsN : null,
				counts: Object.keys(ACCOUNT_STATUS).map((k) => [k, list.filter((a) => a.status === k).length]).filter(([, n]) => n)
			};
		}).filter((g) => g.list.length)
	);
	let toggled = $state({}); // pilihan admin per platform; tanpa pilihan = keadaan awal
	const isOpen = (g) => toggled[g.key] ?? (accounts.length <= 6 || g.list.some((a) => a.status === 'pending'));
	const allOpen = $derived(groups.every(isOpen));
	const toggleAll = () => (toggled = Object.fromEntries(groups.map((g) => [g.key, !allOpen])));

	const after = () => async ({ update }) => {
		await update();
		invalidate('app:pending');
	};
	// setujui: notifikasi dengan tombol Batalkan
	const approved = () => async ({ result, update }) => {
		if (result.type === 'success') {
			await invalidateAll();
			toastResult(result);
		} else await update();
	};

	const trend = $derived({
		tooltip: { trigger: 'axis' },
		legend: { top: 0 },
		grid: { left: 30, right: 10, top: 30, bottom: 24 },
		xAxis: { type: 'category', data: st.days.map((d) => d.slice(5)) },
		yAxis: { type: 'value', minInterval: 1 },
		series: [
			{ name: 'Postingan', type: 'bar', stack: 't', data: st.series.post, itemStyle: { color: '#6366f1' } },
			{ name: 'Panel', type: 'bar', stack: 't', data: st.series.reply, itemStyle: { color: '#38bdf8' } }
		]
	});
</script>

<svelte:head><title>{u.nickname ?? u.email} · Admin Retwepo</title></svelte:head>

{#if ['approved', 'suspended'].includes(u.status)}
	<a href="/admin/members" class="text-sm text-slate-500 hover:underline">← User terverifikasi</a>
{:else}
	<a href="/admin/users" class="text-sm text-slate-500 hover:underline">← Pendaftaran user</a>
{/if}

<div class="mt-2 mb-6 flex flex-wrap items-start justify-between gap-4">
	<div class="flex items-center gap-4">
		{#if u.avatarUrl}
			<img src={u.avatarUrl} alt="" class="h-14 w-14 rounded-full" referrerpolicy="no-referrer" />
		{:else}
			<div class="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-xl font-bold text-indigo-700">
				{(u.nickname ?? u.email)[0].toUpperCase()}
			</div>
		{/if}
		<div>
			<h1 class="flex items-center gap-2 text-2xl font-bold">
				{u.nickname ?? '—'}
				<Badge cls={USER_STATUS[u.status].cls}>{USER_STATUS[u.status].label}</Badge>
				{#if u.role === 'admin'}<Badge cls="bg-indigo-100 text-indigo-700">admin</Badge>{/if}
			</h1>
			<div class="text-sm text-slate-500">{u.email}</div>
			<div class="text-sm text-slate-500">
				{u.ewalletProvider ?? '-'} · <span class="font-mono">{u.ewalletNumber ?? '-'}</span>
			</div>
			<EwalletCheck {u} check={data.ewalletCheck} engine={data.ewalletEngine} canRecheck={u.id !== data.meId} />
		</div>
	</div>
	<div class="flex flex-wrap items-center gap-1.5">
		{#if u.status !== 'incomplete' && u.id !== data.meId}<EditUserDialog {u} />{/if}
		<UserActions {u} />
	</div>
</div>

<Flash {form} />

{#if u.statusNote}
	<div class="mb-4 rounded-lg bg-slate-100 px-4 py-2 text-sm">Catatan status: {u.statusNote}</div>
{/if}

<div class="mb-4 text-xs text-slate-500">
	Login pertama {fmtDate(u.createdAt, true)} · daftar {fmtDate(u.registeredAt, true)} ·
	ditinjau {fmtDate(u.reviewedAt, true)}{data.reviewer ? ` oleh ${data.reviewer}` : ''}
</div>

<!-- user terverifikasi: aktivitas & engagement dulu; pendaftar: akun yang harus diperiksa dulu -->
{#if ['approved', 'suspended'].includes(u.status)}
	{@render activity()}
	<div class="mt-6">{@render accountList()}</div>
{:else}
	{@render accountList()}
	<div class="mt-6">{@render activity()}</div>
{/if}

<div class="mt-6 mb-3 flex items-center justify-between">
	<h2 class="text-lg font-semibold">Rekap</h2>
	<a href="/admin/recaps?user={u.id}" class="text-sm text-indigo-600 hover:underline">Filter di galeri →</a>
</div>
{#if data.recent.rows.length}
	<RecapDrawer detailBase="/admin/recaps" showOwner>
		<RecapMasonry rows={data.recent.rows}>
			{#snippet card(r)}<RecapCard {r} href="/admin/recaps/{r.id}" />{/snippet}
		</RecapMasonry>
	</RecapDrawer>
	<Pagination current={data.recent.page} total={data.recent.total} perPage={data.recent.perPage} />
{:else}
	<div class="card text-center text-sm text-slate-500">Belum ada rekap.</div>
{/if}

{#snippet accountList()}
	<div class="card overflow-x-auto p-0">
		<div class="flex items-center justify-between gap-3 px-5 pt-4">
			<div class="font-semibold">Akun media sosial <span class="text-sm font-normal text-slate-500">· {fmtNum(accounts.length)} akun</span></div>
			<div class="flex flex-wrap items-center justify-end gap-1.5">
				{#if groups.length > 1}
					<button type="button" class="btn btn-ghost btn-sm" onclick={toggleAll}>{#if allOpen}<ChevronsDownUp /> Tutup semua{:else}<ChevronsUpDown /> Buka semua{/if}</button>
				{/if}
				{#if u.status === 'approved'}<AddAccountDialog user={{ ...u, accounts: st.perAccount.filter((a) => a.status === 'approved') }} triggerClass="btn btn-soft-brand btn-sm" />{/if}
			</div>
		</div>
		<table class="table table-cards table-compact mt-2 md:min-w-[1440px]">
			<thead>
				<tr>
					<SortTh key="username" label="Akun" sort={accSort} onsort={sortAccounts} />
					<SortTh key="status" label="Status" sort={accSort} onsort={sortAccounts} class="w-32" />
					<SortTh key="in_range" label="Rekap (periode / total)" sort={accSort} onsort={sortAccounts} defaultDir="desc" align="right" class="w-44" />
					{#each ENG as [key, label] (key)}
						<SortTh {key} {label} sort={accSort} onsort={sortAccounts} defaultDir="desc" align="right" class="w-24" />
					{/each}
					<SortTh key="last_at" label="Terakhir" sort={accSort} onsort={sortAccounts} defaultDir="desc" class="w-32" />
					<SortTh key="created_at" label="Diajukan" sort={accSort} onsort={sortAccounts} defaultDir="desc" class="w-32" />
					<th class="w-24"></th>
				</tr>
			</thead>
			<tbody>
				{#each groups as g (g.key)}
					{@const open = isOpen(g)}
					<tr class="relative bg-slate-50/70 hover:bg-slate-100/70">
						<td data-label="">
							<!-- tombol menutupi seluruh baris -->
							<button type="button" class="flex items-center gap-2.5 text-left font-medium text-slate-900 after:absolute after:inset-0" aria-expanded={open} onclick={() => (toggled = { ...toggled, [g.key]: !open })}>
								<ChevronDown class="size-4 shrink-0 text-slate-400 transition-transform {open ? '' : '-rotate-90'}" />
								<PlatformIcon platform={g.key} size={24} />
								<span>{PLATFORMS[g.key].label}</span>
								<span class="rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200">{fmtNum(g.list.length)}</span>
							</button>
						</td>
						<td data-label="Status"><div class="text-xs leading-snug text-slate-600">{g.counts.map(([k, n]) => `${fmtNum(n)} ${ACCOUNT_STATUS[k].label.toLowerCase()}`).join(', ')}</div></td>
						<td class="text-right font-medium" data-label="Rekap (periode / total)">{fmtNum(g.inRange)} / {fmtNum(g.total)}</td>
						{#each ENG as [key, label] (key)}<td class="text-right font-medium" data-label={label} title={g[key] === null ? 'Belum ada angka' : fmtNum(Math.round(g[key]))}>{eng(g[key])}</td>{/each}
						<td class="text-slate-500" data-label="Terakhir">{fmtDate(g.lastAt)}</td>
						<td class="max-md:!hidden" colspan="2"></td>
					</tr>
					{#each open ? g.list : [] as a (a.id)}
						<tr>
							<td data-label=""><div class="flex items-center gap-1 md:pl-6.5"><a href="/admin/social/{a.id}" class="min-w-0 hover:underline"><PlatformTag platform={a.platform} username={a.username} /></a><ProfileLink platform={a.platform} username={a.username} icon /></div></td>
							<td data-label="Status">
								<Badge cls={ACCOUNT_STATUS[a.status].cls}>{ACCOUNT_STATUS[a.status].label}</Badge>
								{#if a.status_note}<div class="text-xs text-slate-500">{a.status_note}</div>{/if}
							</td>
							<td class="text-right" data-label="Rekap (periode / total)">{fmtNum(a.in_range)} / {fmtNum(a.total)}</td>
							{#each ENG as [key, label] (key)}<td class="text-right text-slate-600" data-label={label} title={a[key] === null ? 'Belum ada angka' : fmtNum(Math.round(a[key]))}>{eng(a[key])}</td>{/each}
							<td class="text-slate-500" data-label="Terakhir">{fmtDate(a.last_at)}</td>
							<td class="text-slate-500" data-label="Diajukan">{fmtDate(a.created_at)}</td>
							<td class="text-right" data-cell="actions">
								<div class="flex flex-wrap justify-end gap-1.5">
										{#if a.status !== 'approved'}
										<form method="POST" action="?/approveAccount" use:enhance={approved}>
											<input type="hidden" name="id" value={a.id} /><button class="btn btn-success btn-sm" aria-label="Setujui akun" title="Setujui akun"><Check /></button>
										</form>
									{/if}
									{#if a.status !== 'rejected'}
										<ActionDialog
											action="rejectAccount"
											fields={{ id: a.id }}
											tone="danger"
											icon={ShieldX}
											title={a.status === 'approved' ? 'Cabut verifikasi akun?' : 'Tolak akun ini?'}
											description="Pemilik akun akan melihat alasan ini. Username yang ditolak bisa didaftarkan ulang."
											confirmLabel={a.status === 'approved' ? 'Cabut verifikasi' : 'Tolak akun'}
											note={{ label: 'Alasan', presets: ['Username tidak ditemukan', 'Akun bukan milik user ini', 'Akun sudah tidak dipakai'], hint: 'Ditampilkan kepada pemilik akun.' , required: true }}
											triggerClass="btn btn-soft-danger btn-sm"
											triggerLabel="Tolak akun"
										>
											{#snippet trigger()}<X />{/snippet}
											<AccountSummary accounts={[a]} />
										</ActionDialog>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				{/each}
			</tbody>
		</table>
	</div>
{/snippet}

{#snippet activity()}
	<h2 class="mb-3 text-lg font-semibold">Aktivitas</h2>
	<RangeFilter from={data.range.from} to={data.range.to} />

	<div class="grid grid-cols-2 gap-4 lg:grid-cols-5">
		<Stat label="Rekap periode" href={recapsHref()} desc="Rekap pada rentang tanggal terpilih" value={st.summary.in_range} icon={CalendarDays} tone="brand" hint="{data.range.days} hari" />
		<Stat label="Postingan" href={recapsHref({ type: 'post' })} desc="Konten yang diunggah sendiri" value={st.summary.posts} icon={FileText} tone="violet" />
		<Stat label="Panel" href={recapsHref({ type: 'reply' })} desc="Reply, like, retweet & share" value={st.summary.replies} icon={Reply} tone="sky" />
		<Stat label="Hari aktif" href={recapsHref()} desc="Hari dengan minimal 1 rekap" value="{st.summary.active_days} / {data.range.days}" icon={Clock} tone="emerald" />
		<Stat label="Total semua" href={recapsHref({}, true)} desc="Seluruh rekap user ini" value={st.summary.total} hint="pertama {fmtDate(st.summary.first_at)}" icon={Layers} tone="amber" />
	</div>

	<div class="mt-6"><EngagementSummary e={st.engagement} sub="{data.range.days} hari" goneHref={recapsHref({ evidence: 'gone' })} /></div>

	<div class="card mt-6">
		<Chart option={trend} height="260px" />
	</div>
{/snippet}
