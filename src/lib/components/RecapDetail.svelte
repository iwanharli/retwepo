<script>
	import {
		ArrowLeft,
		Link2,
		CornerDownRight,
		ExternalLink,
		CalendarClock,
		Clock,
		StickyNote,
		ImageOff,
		Maximize2,
		Wallet,
		Download,
		Eye,
		Hash,
		Megaphone,
		Image,
		Activity,
		TriangleAlert,
		Copy,
		Quote
	} from '@lucide/svelte';
	import { page } from '$app/state';
	import { PLATFORMS, ACCOUNT_STATUS, ENGAGEMENT_PLATFORMS, fmtDate } from '#lib/constants.js';
	import PlatformIcon from './PlatformIcon.svelte';
	import UrlIssueBadge from './UrlIssueBadge.svelte';
	import TypeBadge from './TypeBadge.svelte';
	import CampaignBadge from './CampaignBadge.svelte';
	import EditedBadge from './EditedBadge.svelte';
	import Badge from './Badge.svelte';
	import Avatar from './Avatar.svelte';
	import Lightbox from './Lightbox.svelte';
	import RecapHistory from './RecapHistory.svelte';
	import DeletedNotice from './DeletedNotice.svelte';
	import DuplicateBadge from './DuplicateBadge.svelte';
	import OriginalMedia from './OriginalMedia.svelte';
	import CopyButton from './CopyButton.svelte';
	import EngagementPanel from './EngagementPanel.svelte';

	/**
	 * Tampilan detail satu rekap.
	 * r: hasil getRecap(); backHref: tujuan tombol kembali
	 * ownerHref: link ke detail pemilik (admin); actions: tombol aksi (snippet)
	 * engagementUrl: endpoint ambil ulang engagement (admin)
	 * ctx: konteks dari getRecapContext (+ shot: info screenshot); link: URL detail untuk disalin (default URL halaman ini)
	 * compact: satu kolom, untuk drawer (tanpa tombol kembali); media=false: screenshot & postingan asli tampil di luar (panggung drawer)
	 */
	let { r, history = null, ctx = null, link = null, engagementUrl = null, backHref = null, backLabel = 'Kembali', ownerHref = null, actions = null, compact = false, media = true } = $props();

	let lightbox = $state(false);
	const p = $derived(PLATFORMS[r.platform]);
	const pretty = (u) => u?.replace(/^https?:\/\/(www\.)?/, '');
	const shareLink = $derived(link ?? page.url.origin + page.url.pathname);

	// jeda antara waktu posting dan waktu dicatat; >= 2 hari ditandai (rekap telat)
	const lagMin = $derived(Math.round((new Date(r.createdAt) - new Date(r.postedAt)) / 60000));
	const lagText = $derived.by(() => {
		const m = Math.abs(lagMin);
		const t = m < 60 ? `${m} menit` : m < 2880 ? `${Math.round(m / 60)} jam` : `${Math.round(m / 1440)} hari`;
		return lagMin < 0 ? `${t} sebelum waktu posting` : m <= 1 ? 'langsung saat posting' : `${t} setelah posting`;
	});

	// periode kampanye (tanggal WIB); rekap di luar periode diberi peringatan
	const postedDay = $derived(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(r.postedAt)));
	const outOfPeriod = $derived((r.campaignStart && postedDay < r.campaignStart) || (r.campaignEnd && postedDay > r.campaignEnd));
	const period = $derived(
		r.campaignStart || r.campaignEnd ? `${r.campaignStart ? fmtDate(r.campaignStart) : '…'} – ${r.campaignEnd ? fmtDate(r.campaignEnd) : 'sekarang'}` : null
	);
	const kb = (b) => (b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);
</script>

{#if backHref || actions}
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		{#if backHref}<a href={backHref} class="btn btn-ghost -ml-3"><ArrowLeft /> {backLabel}</a>{/if}
		{#if actions}<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>{/if}
	</div>
{/if}

{#if r.deletedAt}<DeletedNotice {r} />{/if}

<div class="grid gap-6 {compact ? '' : 'xl:grid-cols-5'}">
	{#if media}
	<div class="space-y-6 {compact ? '' : 'xl:col-span-3'}">
	<!-- Bukti screenshot (tanpa screenshot: kartu tidak ditampilkan, cukup keterangan di kartu postingan asli) -->
	{#if r.screenshotPath}
	<section class="card overflow-hidden p-0">
		<div class="card-header">
			<div class="card-title">Bukti screenshot</div>
			{#if r.screenshotPath}
				<div class="flex gap-1.5">
					<button class="btn btn-ghost btn-sm" onclick={() => (lightbox = true)}><Maximize2 /> Perbesar</button>
					<a href="/uploads/{r.screenshotPath}" download="rekap-{r.id}.webp" class="btn btn-ghost btn-sm"><Download /> Unduh</a>
				</div>
			{/if}
		</div>
		{#if r.screenshotPath}
			<button
				class="group relative block w-full cursor-zoom-in bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] bg-[length:20px_20px]"
				onclick={() => (lightbox = true)}
				aria-label="Buka screenshot layar penuh"
			>
				<img src="/uploads/{r.screenshotPath}" alt="Screenshot rekap" class="mx-auto {compact ? 'max-h-[55vh]' : 'max-h-[75vh]'} w-auto max-w-full object-contain" />
				<span
					class="absolute inset-0 flex items-center justify-center bg-slate-900/0 opacity-0 transition group-hover:bg-slate-900/30 group-hover:opacity-100"
				>
					<span class="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium text-slate-800 shadow-lg">
						<Maximize2 class="size-4" /> Lihat layar penuh
					</span>
				</span>
			</button>
			<Lightbox
				bind:open={lightbox}
				src="/uploads/{r.screenshotPath}"
				alt="Screenshot rekap @{r.username}"
				title="@{r.username} · {p.label}"
				subtitle={fmtDate(r.postedAt, true)}
				download="rekap-{r.id}.webp"
			/>
		{/if}
	</section>
	{/if}

	<!-- Postingan asli (embed platform / fxtwitter) -->
	<section class="card overflow-hidden p-0">
		<div class="card-header">
			<div class="card-title">Postingan asli</div>
			{#if !r.screenshotPath}<span class="flex items-center gap-1.5 text-xs text-slate-400"><ImageOff class="size-3.5" /> Tanpa screenshot bukti</span>{/if}
		</div>
		<div class="flex max-h-[80vh] flex-col"><OriginalMedia platform={r.platform} url={r.url} /></div>
	</section>
	</div>
	{/if}

	<!-- Informasi -->
	<aside class="space-y-6 {compact ? '' : 'xl:col-span-2'}">
		<section class="card p-0">
			<div class="flex flex-wrap items-center gap-4 border-b border-slate-100 p-5">
				<PlatformIcon platform={r.platform} size={48} class="rounded-xl" />
				<div class="min-w-40 flex-1">
					<a href={p.profile(r.username)} target="_blank" rel="noopener" class="flex items-center gap-1.5 text-lg font-semibold hover:text-brand-600">
						<span class="truncate">@{r.username}</span><ExternalLink class="size-4 shrink-0 text-slate-400" />
					</a>
					<div class="flex items-center gap-2 text-sm text-slate-500">
						{p.label}
						{#if r.accountStatus && r.accountStatus !== 'approved'}<Badge cls={ACCOUNT_STATUS[r.accountStatus].cls}>akun {ACCOUNT_STATUS[r.accountStatus].label.toLowerCase()}</Badge>{/if}
					</div>
				</div>
				<div class="flex flex-col items-end gap-1.5 max-sm:w-full max-sm:items-start">
					<span class="flex items-center gap-1.5"><CampaignBadge name={r.campaign} /><TypeBadge type={r.type} /></span>
					<DuplicateBadge count={r.dupCount} />
				</div>
			</div>

			<dl class="divide-y divide-slate-100 text-sm">
				<div class="flex gap-3 px-5 py-3.5">
					<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><CalendarClock class="size-4" /> Waktu posting</dt>
					<dd>
						<div class="font-medium">{fmtDate(r.postedAt, true)} WIB</div>
						{#if outOfPeriod}<div class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700"><TriangleAlert class="size-3.5" /> Di luar periode kampanye #{r.campaign}</div>{/if}
					</dd>
				</div>
				<div class="flex gap-3 px-5 py-3.5">
					<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><Link2 class="size-4" /> URL {r.type === 'reply' ? 'panel' : 'postingan'}</dt>
					<dd class="min-w-0">
						{#if r.url}
							<div class="flex items-start gap-2">
								<a href={r.url} target="_blank" rel="noopener noreferrer" class="inline-flex min-w-0 items-center gap-1.5 pt-0.5 text-brand-600 hover:underline">
									<span class="break-all">{pretty(r.url)}</span><ExternalLink class="size-3.5 shrink-0" />
								</a>
								<CopyButton text={r.url} />
							</div>
							<UrlIssueBadge url={r.url} platform={r.platform} username={r.username} full />
						{:else}<span class="text-slate-400">Tidak diisi</span>{/if}
					</dd>
				</div>
				{#if r.type === 'reply'}
					<div class="flex gap-3 px-5 py-3.5">
						<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><CornerDownRight class="size-4" /> Postingan target</dt>
						<dd class="min-w-0">
							{#if r.targetUrl}
								<div class="flex items-start gap-2">
									<a href={r.targetUrl} target="_blank" rel="noopener noreferrer" class="inline-flex min-w-0 items-center gap-1.5 pt-0.5 text-brand-600 hover:underline">
										<span class="break-all">{pretty(r.targetUrl)}</span><ExternalLink class="size-3.5 shrink-0" />
									</a>
									<CopyButton text={r.targetUrl} label="Salin link target" />
								</div>
							{:else}<span class="text-slate-400">Tidak diisi</span>{/if}
						</dd>
					</div>
				{/if}
				<div class="flex gap-3 px-5 py-3.5">
					<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><StickyNote class="size-4" /> Catatan</dt>
					<dd class="whitespace-pre-line {r.note ? '' : 'text-slate-400'}">{r.note ?? 'Tidak ada catatan'}</dd>
				</div>
				<div class="flex gap-3 px-5 py-3.5">
					<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><Clock class="size-4" /> Dicatat</dt>
					<dd>
						{fmtDate(r.createdAt, true)}
						<div class="mt-0.5 text-xs {lagMin >= 2880 || lagMin < 0 ? 'font-medium text-amber-700' : 'text-slate-500'}">{lagText}</div>
						{#if r.editedAt}<div class="mt-1.5"><EditedBadge at={r.editedAt} /></div>{/if}
					</dd>
				</div>
				<div class="flex gap-3 px-5 py-3.5">
					<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><Megaphone class="size-4" /> Kampanye</dt>
					<dd>
						<div class="flex flex-wrap items-center gap-1.5 font-medium">
							#{r.campaign}
							{#if r.campaignActive === false}<Badge cls="bg-slate-200 text-slate-600">ditutup</Badge>{/if}
						</div>
						<div class="mt-0.5 text-xs text-slate-500">{period ? `Periode ${period}` : 'Tanpa periode'}</div>
					</dd>
				</div>
				{#if ctx?.shot}
					<div class="flex gap-3 px-5 py-3.5">
						<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><Image class="size-4" /> Screenshot</dt>
						<dd>
							<div>{ctx.shot.width} × {ctx.shot.height} px · {kb(ctx.shot.bytes)}</div>
							<div class="mt-0.5 text-xs text-slate-500">diunggah {fmtDate(ctx.shot.at, true)}</div>
						</dd>
					</div>
				{/if}
				{#if ctx}
					<div class="flex gap-3 px-5 py-3.5">
						<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><Activity class="size-4" /> Aktivitas</dt>
						<dd class="space-y-0.5">
							<div>Akun ini: <b>{ctx.accountTotal}</b> rekap · <b>{ctx.accountDay}</b> di hari yang sama</div>
							<div class="text-slate-500">Pemilik: <b class="text-slate-700">{ctx.userDay}</b> rekap di hari yang sama</div>
						</dd>
					</div>
				{/if}
				<div class="flex gap-3 px-5 py-3.5">
					<dt class="flex w-36 shrink-0 items-center gap-2 text-slate-500"><Hash class="size-4" /> ID rekap</dt>
					<dd class="flex items-center gap-2"><span class="font-mono">#{r.id}</span><CopyButton text={shareLink} label="Salin link detail rekap" /></dd>
				</div>
			</dl>
		</section>

		{#if ctx?.caption}
			<!-- caption dibaca dari platform saat engagement diambil (teks di gambar tidak dibaca) -->
			<section class="card p-0">
				<div class="card-header">
					<div class="card-title"><Quote /> Caption</div>
					<div class="flex items-center gap-2 text-xs text-slate-500">
						dibaca {fmtDate(ctx.caption.at, true)}
						{#if ctx.caption.text}<CopyButton text={ctx.caption.text} label="Salin caption" />{/if}
					</div>
				</div>
				{#if ctx.caption.text}
					<p class="max-h-72 overflow-y-auto px-5 py-4 text-sm leading-relaxed break-words whitespace-pre-line text-slate-800">{ctx.caption.text}</p>
				{:else}
					<p class="px-5 py-4 text-sm text-slate-400">Postingan ini tanpa caption.</p>
				{/if}
			</section>
		{/if}

		{#if r.url && ENGAGEMENT_PLATFORMS.includes(r.platform)}<EngagementPanel {r} metrics={ctx?.metrics ?? []} refreshUrl={engagementUrl} />{/if}

		{#if ctx?.dups?.length}
			<!-- URL sama di rekap lain (admin) -->
			<section class="card p-0">
				<div class="card-header">
					<div class="card-title flex items-center gap-2"><Copy class="size-4 text-orange-500" /> URL sama di {r.dupCount} rekap lain</div>
					{#if !r.isDup}<span class="text-xs font-medium text-emerald-700">Rekap ini yang pertama</span>{/if}
				</div>
				<ul class="divide-y divide-slate-100 text-sm">
					{#each ctx.dups as d, i (d.id)}
						<li>
							<a href="/admin/recaps/{d.id}" class="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
								<PlatformIcon platform={d.platform} size={28} class="rounded-lg" />
								<div class="min-w-0 flex-1">
									<div class="truncate font-medium">@{d.username} <span class="font-normal text-slate-500">· {d.nickname ?? d.email}</span></div>
									<div class="text-xs text-slate-500">#{d.id} · posting {fmtDate(d.postedAt, true)} · dicatat {fmtDate(d.createdAt, true)}</div>
								</div>
								{#if r.isDup && i === 0}<Badge cls="bg-emerald-100 text-emerald-700">pertama</Badge>{/if}
							</a>
						</li>
					{/each}
				</ul>
				{#if r.dupCount > ctx.dups.length}<div class="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">dan {r.dupCount - ctx.dups.length} rekap lainnya</div>{/if}
			</section>
		{/if}

		{#if history}<RecapHistory {history} />{/if}

		{#if ownerHref}
			<!-- Pemilik (admin) -->
			<section class="card p-0">
				<div class="card-header"><div class="card-title">Pemilik rekap</div></div>
				<div class="flex flex-wrap items-center gap-3 p-5">
					<Avatar user={{ nickname: r.nickname, email: r.email, avatarUrl: r.avatarUrl }} size={44} />
					<div class="min-w-0 flex-1">
						<div class="font-medium">{r.nickname ?? '—'}</div>
						<div class="truncate text-sm text-slate-500">{r.email}</div>
					</div>
					{#if r.ewalletNumber}
						<div class="text-right text-xs text-slate-500">
							<div class="flex items-center justify-end gap-1"><Wallet class="size-3.5" />{r.ewalletProvider}</div>
							<div class="font-mono text-sm text-slate-700">{r.ewalletNumber}</div>
						</div>
					{/if}
				</div>
				<div class="border-t border-slate-100 px-5 py-3"><a href={ownerHref} class="btn btn-soft-brand btn-sm shrink-0 w-full justify-center" title="Lihat detail"><Eye /> Detail user</a></div>
			</section>
		{/if}
	</aside>
</div>
