<script>
	import { ExternalLink, LoaderCircle, ChevronLeft, ChevronRight, MessageCircle, Repeat2, Heart, Eye, Link2Off, CornerDownRight } from '@lucide/svelte';
	import { PLATFORMS, fmtNum, fmtDate } from '#lib/constants.js';
	import { embedFor } from '#lib/embed.js';

	/**
	 * Media asli postingan rekap, mengisi penuh wadahnya (latar gelap):
	 * X → kartu post dari fxtwitter (foto/video bisa diputar), cadangan embed resmi X;
	 * platform lain → player / embed resmi platform.
	 */
	let { platform, url } = $props();

	const embed = $derived(embedFor(platform, url));
	const label = $derived(PLATFORMS[platform]?.label ?? 'sumber');

	// ---- X via fxtwitter
	let x = $state(null); // { ok, post } | null saat memuat
	let loaded = $state(false); // iframe selesai dimuat
	let idx = $state(0);
	$effect(() => {
		const id = embed?.kind === 'x' ? embed.id : null;
		x = null;
		idx = 0;
		loaded = false;
		if (!id) return;
		let live = true;
		fetch(`/app/media/x/${id}`)
			.then((r) => (r.ok ? r.json() : { ok: false }))
			.catch(() => ({ ok: false }))
			.then((d) => live && (x = d));
		return () => (live = false);
	});
	const post = $derived(x?.post);
	const item = $derived(post?.items[Math.min(idx, post.items.length - 1)]);
	const step = (d) => (idx = (idx + d + post.items.length) % post.items.length);
</script>

{#snippet source()}
	<a href={url} target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/15 hover:bg-white/20">
		<ExternalLink class="size-3.5" /> Buka di {label}
	</a>
{/snippet}

{#snippet loading()}
	<div class="absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-400"><LoaderCircle class="size-4 animate-spin" /> Memuat postingan asli…</div>
{/snippet}

<div class="relative h-full w-full overflow-hidden bg-[#05080d] text-slate-100">
	{#if !embed}
		<div class="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
			<span class="flex size-14 items-center justify-center rounded-full bg-white/5 text-slate-400 ring-1 ring-white/10"><Link2Off class="size-6" /></span>
			<div class="font-semibold">Pratinjau tidak tersedia</div>
			<p class="max-w-xs text-sm text-slate-400">{url ? `Format URL ini tidak bisa ditampilkan langsung. Lihat di ${label}.` : 'Rekap ini tidak menyertakan URL postingan.'}</p>
			{#if url}{@render source()}{/if}
		</div>
	{:else if embed.kind === 'iframe'}
		{#if !loaded}{@render loading()}{/if}
		<div class="relative flex h-full items-center justify-center">
			<iframe
				src={embed.src}
				title="Postingan asli di {label}"
				class={embed.tall ? 'h-full w-full max-w-[480px]' : 'aspect-video w-full'}
				allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
				allowfullscreen
				loading="lazy"
				referrerpolicy="strict-origin-when-cross-origin"
				onload={() => (loaded = true)}
			></iframe>
		</div>
	{:else if !x}
		{@render loading()}
	{:else if !x.ok}
		<!-- fxtwitter gagal / tweet tidak ada: embed resmi X -->
		{#if !loaded}{@render loading()}{/if}
		<iframe onload={() => (loaded = true)} src="https://platform.twitter.com/embed/Tweet.html?id={embed.id}&theme=dark&dnt=true" title="Postingan asli di X" class="relative mx-auto block h-full w-full max-w-[550px]" loading="lazy"></iframe>
	{:else}
		<article class="flex h-full flex-col overflow-y-auto">
			<header class="flex items-center gap-3 px-5 pt-5">
				{#if post.author.avatar}<img src={post.author.avatar} alt="" class="size-11 rounded-full bg-white/10" />{/if}
				<div class="min-w-0 flex-1">
					<div class="truncate font-semibold">{post.author.name ?? '—'}</div>
					<div class="truncate text-sm text-slate-400">@{post.author.handle}{post.createdAt ? ` · ${fmtDate(post.createdAt, true)}` : ''}</div>
				</div>
				{@render source()}
			</header>
			{#if post.replyingTo}<div class="flex items-center gap-1 px-5 pt-3 text-xs text-slate-400"><CornerDownRight class="size-3.5" /> Membalas @{post.replyingTo}</div>{/if}
			{#if post.text}<p class="px-5 pt-3 text-[15px] leading-relaxed break-words whitespace-pre-line">{post.text}</p>{/if}

			{#if item}
				<div class="relative mx-5 mt-4 flex min-h-64 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
					{#key item.src}
						{#if item.kind === 'image'}
							<img src={item.src} alt="Media postingan" class="max-h-full max-w-full object-contain" />
						{:else}
							<!-- svelte-ignore a11y_media_has_caption -->
							<video src={item.src} poster={item.poster} controls playsinline preload="metadata" class="max-h-full max-w-full"></video>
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
						{#if post.quote.author.avatar}<img src={post.quote.author.avatar} alt="" class="size-5 rounded-full" />{/if}
						<b class="truncate">{post.quote.author.name}</b><span class="truncate text-slate-400">@{post.quote.author.handle}</span>
					</div>
					{#if post.quote.text}<p class="mt-1.5 line-clamp-4 text-sm whitespace-pre-line text-slate-300">{post.quote.text}</p>{/if}
					{#if post.quote.items[0]?.kind === 'image'}<img src={post.quote.items[0].src} alt="" class="mt-2 max-h-48 rounded-xl object-cover" />{/if}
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
