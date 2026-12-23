<script>
	import { enhance } from '$app/forms';
	import { Megaphone, Plus, Hash, Pencil, Lock, LockOpen, Images, LoaderCircle, CalendarRange, Eye, Heart, Repeat2, MessageCircle } from '@lucide/svelte';
	import { fmtDate, fmtNum, fmtCompact } from '#lib/constants.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Flash from '#lib/components/Flash.svelte';
	import Badge from '#lib/components/Badge.svelte';
	import ActionDialog from '#lib/components/ActionDialog.svelte';
	import DateInput from '#lib/components/DateInput.svelte';
	import PlatformIcon from '#lib/components/PlatformIcon.svelte';
	import { PLATFORMS } from '#lib/constants.js';

	let { data, form } = $props();
	let name = $state('');
	let busy = $state(false);
	let renameTo = $state({});
</script>

<svelte:head><title>Kelompok Kampanye · Admin Retwepo</title></svelte:head>

<PageHeader title="Kelompok Kampanye" description="Setiap rekap masuk ke satu kampanye. Kampanye yang ditutup tidak bisa dipilih untuk rekap baru, tapi rekap lamanya tetap tersimpan." icon={Megaphone} />

<Flash {form} />

<!-- tambah kampanye -->
<form
	method="POST"
	action="?/create"
	class="card mb-6 flex flex-wrap items-end gap-3 p-4 lg:p-5"
	use:enhance={() => {
		busy = true;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === 'success') name = '';
			await update({ reset: false });
		};
	}}
>
	<div class="min-w-64 flex-1">
		<label class="label" for="cname">Kampanye baru</label>
		<div class="relative">
			<Hash class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
			<input id="cname" name="name" class="input pl-9" maxlength="61" placeholder="NamaKampanye" bind:value={name} required />
		</div>
		<p class="hint">Huruf, angka, atau _ tanpa spasi — mis. EconomicFrontline</p>
		<label class="mt-2 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="notify" value="1" checked class="size-4 accent-brand-600" /> Beri tahu semua user lewat notifikasi</label>
	</div>
	<button class="btn btn-primary mb-12" disabled={busy || name.trim().length < 2}>
		{#if busy}<LoaderCircle class="animate-spin" />{:else}<Plus />{/if} Tambah kampanye
	</button>
</form>

<div class="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
	{#each data.campaigns as c (c.id)}
		<section class="card flex flex-col gap-4 {c.active ? '' : 'opacity-75'}">
			<div class="flex items-start justify-between gap-3">
				<div class="flex min-w-0 items-center gap-3">
					<span class="flex size-11 shrink-0 items-center justify-center rounded-xl {c.active ? 'bg-violet-50 text-violet-600' : 'bg-slate-100 text-slate-400'}"><Hash class="size-5" /></span>
					<div class="min-w-0">
						<h2 class="truncate text-lg font-semibold">#{c.name}</h2>
						<div class="text-xs text-slate-500">dibuat {fmtDate(c.created_at)}</div>
						<div class="mt-0.5 flex items-center gap-1 text-xs {c.starts_on || c.ends_on ? 'text-slate-600' : 'text-slate-400'}">
							<CalendarRange class="size-3.5" />
							{c.starts_on || c.ends_on ? `${c.starts_on ? fmtDate(c.starts_on) : '…'} – ${c.ends_on ? fmtDate(c.ends_on) : 'sekarang'}` : 'Tanpa periode'}
						</div>
					</div>
				</div>
				{#if c.active}<Badge cls="bg-emerald-100 text-emerald-700" dot>Aktif</Badge>{:else}<Badge cls="bg-slate-200 text-slate-600" dot>Ditutup</Badge>{/if}
			</div>

			<dl class="grid grid-cols-4 gap-3 rounded-xl bg-slate-50 p-3 text-center">
				<div><dt class="text-xs text-slate-500">Total rekap</dt><dd class="text-lg font-semibold">{fmtNum(c.total)}</dd></div>
				<div><dt class="text-xs text-slate-500">30 hari</dt><dd class="text-lg font-semibold">{fmtNum(c.month)}</dd></div>
				<div><dt class="text-xs text-slate-500">User</dt><dd class="text-lg font-semibold">{fmtNum(c.users)}</dd></div>
				<div><dt class="text-xs text-slate-500">Terakhir</dt><dd class="text-sm font-medium">{c.last_at ? fmtDate(c.last_at) : '—'}</dd></div>
			</dl>

			<div>
				<div class="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
					<span class="font-medium text-slate-700">Engagement</span>
					<span class="text-slate-500" title="Rekap ber-URL yang angkanya sudah terbaca dari platform">{fmtNum(c.tracked)} dari {fmtNum(c.with_url)} rekap ber-URL terbaca</span>
				</div>
				<dl class="grid grid-cols-2 gap-3 rounded-xl bg-violet-50/60 sm:grid-cols-4 p-3 text-center">
					{#each [[Eye, 'Views', c.views], [Heart, 'Likes', c.likes], [Repeat2, 'Repost/share', c.reposts], [MessageCircle, 'Komentar', c.eng_replies]] as [Icon, label, n] (label)}
						<div title={n === null ? 'Belum ada angka' : `${n.toLocaleString('id-ID')} ${label.toLowerCase()}`}>
							<dt class="flex items-center justify-center gap-1 text-xs text-slate-500"><Icon class="size-3.5" /><span class="truncate">{label}</span></dt>
							<dd class="text-lg font-semibold {n === null ? 'text-slate-300' : ''}">{n === null ? '—' : fmtCompact(n)}</dd>
						</div>
					{/each}
				</dl>
				{#if c.platforms.length}
					<div class="mt-2 overflow-x-auto">
						<table class="w-full text-xs">
							<thead class="text-slate-500">
								<tr>
									<th class="py-1.5 text-left font-medium">Platform</th>
									<th class="px-1.5 py-1.5 text-right font-medium" title="Rekap ber-URL yang engagement-nya sudah terambil / total rekap ber-URL">Terbaca</th>
									<th class="px-1.5 py-1.5 text-right font-medium">Views</th>
									<th class="px-1.5 py-1.5 text-right font-medium">Likes</th>
									<th class="px-1.5 py-1.5 text-right font-medium">Repost</th>
									<th class="py-1.5 pl-1.5 text-right font-medium">Komentar</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-slate-100">
								{#each c.platforms as p (p.platform)}
									<tr>
										<td class="py-1.5"><span class="flex items-center gap-1.5 font-medium text-slate-700"><PlatformIcon platform={p.platform} size={16} />{PLATFORMS[p.platform]?.short ?? p.platform}</span></td>
										<td class="px-1.5 py-1.5 text-right text-slate-500 tabular-nums">{fmtNum(p.tracked)}/{fmtNum(p.recaps)}</td>
										<td class="px-1.5 py-1.5 text-right font-medium tabular-nums" title={fmtNum(p.views)}>{fmtCompact(p.views)}</td>
										<td class="px-1.5 py-1.5 text-right tabular-nums" title={fmtNum(p.likes)}>{fmtCompact(p.likes)}</td>
										<td class="px-1.5 py-1.5 text-right tabular-nums" title={fmtNum(p.reposts)}>{['youtube', 'instagram'].includes(p.platform) ? '—' : fmtCompact(p.reposts)}</td>
										<td class="py-1.5 pl-1.5 text-right tabular-nums" title={fmtNum(p.replies)}>{fmtCompact(p.replies)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>

			<div class="mt-auto flex flex-wrap justify-end gap-1.5">
				<a href="/admin/recaps?campaign={c.id}&from=&to=" class="btn btn-soft-brand btn-sm"><Images /> Rekap</a>
				<ActionDialog
					action="rename"
					fields={{ id: c.id }}
					tone="brand"
					icon={Pencil}
					title="Ganti nama #{c.name}?"
					description="Nama baru langsung tampil di semua rekap kampanye ini."
					confirmLabel="Simpan nama"
					triggerClass="btn btn-secondary btn-sm"
				>
					{#snippet trigger()}<Pencil /> Ganti nama{/snippet}
					<label class="label" for="rn-{c.id}">Nama baru</label>
					<div class="relative">
						<Hash class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
						<input id="rn-{c.id}" name="name" class="input pl-9" maxlength="61" value={renameTo[c.id] ?? c.name} oninput={(e) => (renameTo[c.id] = e.currentTarget.value)} required />
					</div>
				</ActionDialog>
				<ActionDialog
					action="period"
					fields={{ id: c.id }}
					tone="brand"
					icon={CalendarRange}
					title="Periode #{c.name}"
					description="Rekap dengan waktu posting di luar periode ditandai di detail rekap. Kosongkan untuk tanpa batas."
					confirmLabel="Simpan periode"
					triggerClass="btn btn-secondary btn-sm"
				>
					{#snippet trigger()}<CalendarRange /> Periode{/snippet}
					<div class="grid grid-cols-2 gap-3">
						<div><label class="label" for="ps-{c.id}">Mulai</label><DateInput id="ps-{c.id}" name="startsOn" value={c.starts_on ?? ''} /></div>
						<div><label class="label" for="pe-{c.id}">Selesai</label><DateInput id="pe-{c.id}" name="endsOn" value={c.ends_on ?? ''} /></div>
					</div>
				</ActionDialog>
				{#if c.active}
					<ActionDialog
						action="toggle"
						fields={{ id: c.id }}
						tone="warning"
						icon={Lock}
						title="Tutup kampanye #{c.name}?"
						description="Kampanye tidak bisa dipilih untuk rekap baru. {fmtNum(c.total)} rekap yang sudah ada tetap tersimpan dan terhitung."
						confirmLabel="Tutup kampanye"
						note={{ label: 'Catatan', placeholder: 'Mis. periode kampanye selesai' }}
						triggerClass="btn btn-soft-danger btn-sm"
					>
						{#snippet trigger()}<Lock /> Tutup{/snippet}
						<label class="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="notify" value="1" checked class="size-4 accent-brand-600" /> Beri tahu semua user lewat notifikasi</label>
					</ActionDialog>
				{:else}
					<ActionDialog
						action="toggle"
						fields={{ id: c.id }}
						tone="success"
						icon={LockOpen}
						title="Buka kembali #{c.name}?"
						description="Kampanye bisa dipilih lagi di form rekap."
						confirmLabel="Buka kembali"
						triggerClass="btn btn-success btn-sm"
					>
						{#snippet trigger()}<LockOpen /> Buka kembali{/snippet}
						<label class="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="notify" value="1" checked class="size-4 accent-brand-600" /> Beri tahu semua user lewat notifikasi</label>
					</ActionDialog>
				{/if}
			</div>
		</section>
	{/each}
</div>
