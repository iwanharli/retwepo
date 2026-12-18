<script>
	import {
		ExternalLink,
		LoaderCircle,
		ChevronLeft,
		ChevronRight,
		MessageCircle,
		Repeat2,
		Heart,
		Eye,
		Link2Off,
		CornerDownRight,
		SearchX,
		Lock,
		CloudOff,
		RefreshCw,
		ImageOff
	} from '@lucide/svelte';
	import { PLATFORMS, fmtNum, fmtDate } from '#lib/constants.js';
	import { embedFor, youtubeId } from '#lib/embed.js';

	/**
	 * Media asli postingan rekap, mengisi penuh wadahnya (latar gelap):
	 * X → kartu post dari fxtwitter (foto/video bisa diputar), cadangan embed resmi X;
	 * platform lain → player / embed resmi platform.
	 * Apa pun yang gagal tampil sebagai keterangan rapi + tombol ke sumbernya, bukan halaman error platform.
	 */
	let { platform, url } = $props();

	const embed = $derived(embedFor(platform, url));
	const label = $derived(PLATFORMS[platform]?.label ?? 'sumber');
	const SLOW_MS = 12000;

	// cek dulu di server (X: isi post; YouTube: video masih ada & boleh di-embed)
	let check = $state(null); // { state, post? } | null saat memuat
	let attempt = $state(0); // naik saat "Coba lagi" → iframe dimuat ulang
	let loaded = $state(false);
	let slow = $state(false);
	let idx = $state(0);
	let broken = $state(new Set()); // src media / avatar yang gagal dimuat

	const checkUrl = $derived(embed?.kind === 'x' ? `/app/media/x/${embed.id}` : platform === 'youtube' && embed ? `/app/media/youtube/${youtubeId(url)}` : null);

	$effect(() => {
		const u = checkUrl;
		attempt;
		check = null;
		idx = 0;
		broken = new Set();
		if (!u) return;
		let live = true;
		fetch(u)
			.then((r) => (r.ok ? r.json() : { state: 'error' }))
			.catch(() => ({ state: 'error' }))
			.then((d) => live && (check = d));
		return () => (live = false);
	});

	// iframe yang tak kunjung selesai dimuat → keterangan "lama dimuat"
	$effect(() => {
		attempt;
		if (!frame) return;
		loaded = false;
		slow = false;
		const t = setTimeout(() => (slow = true), SLOW_MS);
		return () => clearTimeout(t);
	});

	const status = $derived(!embed ? 'none' : checkUrl && !check ? 'checking' : (check?.state ?? 'ok'));
	// iframe dipakai: platform embed; X hanya bila fxtwitter gagal
	const frame = $derived(
		!embed || ['checking', 'notfound', 'blocked'].includes(status)
			? null
			: embed.kind === 'iframe'
				? embed
				: status === 'error'
					? { src: `https://platform.twitter.com/embed/Tweet.html?id=${embed.id}&theme=dark&dnt=true`, tall: true }
					: null
	);
	const post = $derived(status === 'ok' && embed?.kind === 'x' ? check?.post : null);
	const item = $derived(post?.items[Math.min(idx, post.items.length - 1)]);
	const step = (d) => (idx = (idx + d + post.items.length) % post.items.length);
	const fail = (src) => (broken = new Set([...broken, src]));

	const NOTICES = {
		none: { icon: Link2Off, tone: 'text-slate-300', title: 'Pratinjau tidak tersedia' },
		notfound: { icon: SearchX, tone: 'text-rose-300', title: 'Postingan tidak ditemukan', text: 'Mungkin sudah dihapus pemiliknya atau URL-nya salah.' },
		blocked: { icon: Lock, tone: 'text-amber-300', title: 'Tidak bisa ditampilkan di sini', text: 'Postingan ini privat atau pemiliknya mematikan fitur sematan.' },
		slow: { icon: CloudOff, tone: 'text-amber-300', title: 'Pratinjau lama dimuat', text: 'Layanan sedang lambat atau postingan dibatasi. Coba lagi, atau lihat langsung di sumbernya.' }
	};
</script>

{#snippet source(cls = '')}
	<a href={url} target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/15 hover:bg-white/20 {cls}">
		<ExternalLink class="size-3.5" /> Buka di {label}
	</a>
{/snippet}

{#snippet loading()}
	<div class="absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-400"><LoaderCircle class="size-4 animate-spin" /> Memuat postingan asli…</div>
{/snippet}

{#snippet notice(kind)}
	{@const n = NOTICES[kind]}
	<div class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#05080d] p-6 text-center">
		<span class="flex size-16 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10 {n.tone}"><n.icon class="size-7" strokeWidth={1.6} /></span>
		<div class="text-base font-semibold">{n.title}</div>
		<p class="max-w-xs text-sm text-slate-400">
			{kind === 'none' ? (url ? `Format URL ini tidak bisa ditampilkan langsung. Lihat di ${label}.` : 'Rekap ini tidak menyertakan URL postingan.') : n.text}
		</p>
		<div class="mt-1 flex flex-wrap justify-center gap-2">
			{#if kind === 'slow'}
				<button type="button" class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-200" onclick={() => attempt++}>
					<RefreshCw class="size-3.5" /> Coba lagi
				</button>
			{/if}
			{#if url}{@render source()}{/if}
		</div>
	</div>
{/snippet}

<div class="relative flex h-full w-full flex-col overflow-hidden bg-[#05080d] text-slate-100">
	{#if status === 'none' || status === 'notfound' || status === 'blocked'}
		{@render notice(status)}
	{:else if status === 'checking'}
		{@render loading()}
	{:else if frame}
		<div class="relative flex min-h-0 flex-1 items-center justify-center">
			{#if !loaded}{@render loading()}{/if}
			{#key attempt}
				<iframe
					src={frame.src}
					title="Postingan asli di {label}"
					class="relative {frame.tall ? 'h-full w-full max-w-[480px]' : 'aspect-video w-full'} transition-opacity duration-300 {loaded ? 'opacity-100' : 'opacity-0'}"
					allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
					allowfullscreen
					referrerpolicy="strict-origin-when-cross-origin"
					onload={() => (loaded = true)}
				></iframe>
			{/key}
			{#if slow && !loaded}{@render notice('slow')}{/if}
		</div>
		<!-- isi embed tidak bisa dibaca (beda domain): selalu sediakan jalan ke sumbernya -->
		<div class="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5 text-xs text-slate-400">
			<span>Tidak tampil dengan benar?</span>
			{@render source()}
		</div>
	{:else if post}
		<article class="flex h-full flex-col overflow-y-auto">
			<header class="flex items-center gap-3 px-5 pt-5">
				{#if post.author.avatar && !broken.has(post.author.avatar)}
					<img src={post.author.avatar} alt="" class="size-11 rounded-full bg-white/10" onerror={() => fail(post.author.avatar)} />
				{:else}
					<span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 font-semibold uppercase">{(post.author.name ?? post.author.handle ?? '?')[0]}</span>
				{/if}
				<div class="min-w-0 flex-1">
					<div class="truncate font-semibold">{post.author.name ?? '—'}</div>
					<div class="truncate text-sm text-slate-400">@{post.author.handle}{post.createdAt ? ` · ${fmtDate(post.createdAt, true)}` : ''}</div>
				</div>
				{@render source('shrink-0')}
			</header>
			{#if post.replyingTo}<div class="flex items-center gap-1 px-5 pt-3 text-xs text-slate-400"><CornerDownRight class="size-3.5" /> Membalas @{post.replyingTo}</div>{/if}
			{#if post.text}<p class="px-5 pt-3 text-[15px] leading-relaxed break-words whitespace-pre-line">{post.text}</p>{/if}

			{#if item}
				<div class="relative mx-5 mt-4 flex min-h-64 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
					{#key item.src}
						{#if broken.has(item.src)}
							<div class="flex flex-col items-center gap-2 p-6 text-center text-sm text-slate-400">
								<ImageOff class="size-8" /> Media tidak bisa dimuat — mungkin sudah dihapus.
								{@render source('mt-1')}
							</div>
						{:else if item.kind === 'image'}
							<img src={item.src} alt="Media postingan" class="max-h-full max-w-full object-contain" onerror={() => fail(item.src)} />
						{:else}
							<!-- svelte-ignore a11y_media_has_caption -->
							<video src={item.src} poster={item.poster} controls playsinline preload="metadata" class="max-h-full max-w-full" onerror={() => fail(item.src)}></video>
						{/if}
					{/key}
					{#if post.items.length > 1}
						<button type="button" class="absolute top-1/2 left-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 ring-1 ring-white/20 hover:bg-black/80" onclick={() => step(-1)} aria-label="Media sebelumnya"><ChevronLeft class="size-5" /></button>
						<button type="button" class="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 ring-1 ring-white/20 hover:bg-black/80" onclick={() => step(1)} aria-label="Media berikutnya"><ChevronRight class="size-5" /></button>
						<span class="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs">{idx + 1} / {post.items.length}</span>
					{/if}
				</div>
			{/if}

			{#if post.quote}
				<div class="mx-5 mt-4 rounded-2xl p-3.5 ring-1 ring-white/15">
					<div class="flex items-center gap-2 text-sm">
						{#if post.quote.author.avatar && !broken.has(post.quote.author.avatar)}<img src={post.quote.author.avatar} alt="" class="size-5 rounded-full" onerror={() => fail(post.quote.author.avatar)} />{/if}
						<b class="truncate">{post.quote.author.name}</b><span class="truncate text-slate-400">@{post.quote.author.handle}</span>
					</div>
					{#if post.quote.text}<p class="mt-1.5 line-clamp-4 text-sm whitespace-pre-line text-slate-300">{post.quote.text}</p>{/if}
					{#if post.quote.items[0]?.kind === 'image' && !broken.has(post.quote.items[0].src)}<img src={post.quote.items[0].src} alt="" class="mt-2 max-h-48 rounded-xl object-cover" onerror={() => fail(post.quote.items[0].src)} />{/if}
				</div>
			{/if}

			<footer class="mt-auto flex flex-wrap gap-x-5 gap-y-1 px-5 py-4 text-sm text-slate-400">
				{#each [[MessageCircle, post.stats.replies, 'balasan'], [Repeat2, post.stats.retweets, 'repost'], [Heart, post.stats.likes, 'suka'], [Eye, post.stats.views, 'dilihat']] as [Icon, n, what]}
					{#if n !== null}<span class="flex items-center gap-1.5" title="{fmtNum(n)} {what}"><Icon class="size-4" />{fmtNum(n)}</span>{/if}
				{/each}
			</footer>
		</article>
	{/if}
</div>
