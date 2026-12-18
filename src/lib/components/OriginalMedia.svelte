<script module>
	// yang sudah dimuat disimpan selama aplikasi terbuka: rekap yang dibuka lagi langsung tampil tanpa memuat ulang
	const memo = new Map(); // endpoint → hasil (selain error)
	const heights = new Map(); // src iframe → tinggi terukur (tidak melompat saat dibuka lagi)
	function load(u, set) {
		if (memo.has(u)) {
			set(memo.get(u));
			return;
		}
		let live = true;
		fetch(u)
			.then((r) => (r.ok ? r.json() : { state: 'error' }))
			.catch(() => ({ state: 'error' }))
			.then((d) => {
				if (d.state !== 'error') memo.set(u, d);
				if (live) set(d);
			});
		return () => (live = false);
	}
</script>

<script>
	import { ExternalLink, LoaderCircle, MessageCircle, Repeat2, Heart, Eye, Link2Off, SearchX, Lock, CloudOff, RefreshCw } from '@lucide/svelte';
	import { PLATFORMS, fmtNum, fmtDate } from '#lib/constants.js';
	import { embedFor, youtubeId, isShareLink } from '#lib/embed.js';
	import MediaSlider from './MediaSlider.svelte';

	/**
	 * Media asli postingan rekap (latar gelap). Tingginya mengikuti isi, dibatasi wadah (wadah = flex kolom
	 * dengan tinggi/maks. tinggi); isi yang lebih panjang digulir dengan scrollbar tipis.
	 * X → thread dari fxtwitter (post induk bila membalas, slider foto/video), cadangan embed resmi X;
	 * platform lain → player / embed resmi; link share pendek diurai dulu ke URL aslinya.
	 * Apa pun yang gagal tampil sebagai keterangan rapi + tombol ke sumbernya.
	 */
	let { platform, url } = $props();

	const label = $derived(PLATFORMS[platform]?.label ?? 'sumber');
	const SLOW_MS = 12000;

	let attempt = $state(0); // "Coba lagi" → muat ulang

	// link share → URL asli
	let resolved = $state(null); // { state, url } | null
	$effect(() => {
		const u = url;
		attempt;
		resolved = null;
		if (!isShareLink(u)) return;
		return load(`/app/media/resolve?u=${encodeURIComponent(u)}`, (d) => (resolved = d));
	});
	const sharing = $derived(isShareLink(url));
	const realUrl = $derived(sharing ? resolved?.url : url);
	const embed = $derived(realUrl ? embedFor(platform, realUrl) : null);

	// cek di server: X → isi post; YouTube → video masih ada & boleh disematkan
	let check = $state(null);
	const checkUrl = $derived(embed?.kind === 'x' ? `/app/media/x/${embed.id}` : platform === 'youtube' && embed ? `/app/media/youtube/${youtubeId(realUrl)}` : null);
	$effect(() => {
		const u = checkUrl;
		attempt;
		check = null;
		if (!u) return;
		return load(u, (d) => (check = d));
	});

	const status = $derived(
		sharing && !resolved
			? 'checking'
			: sharing && resolved.state !== 'ok'
				? resolved.state === 'notfound' ? 'notfound' : 'failed'
				: !embed
					? 'none'
					: checkUrl && !check ? 'checking' : (check?.state ?? 'ok')
	);
	// iframe: embed platform; X hanya bila fxtwitter gagal
	const frame = $derived(
		['checking', 'none', 'notfound', 'blocked', 'failed'].includes(status)
			? null
			: embed.kind === 'iframe'
				? embed
				: status === 'error'
					? { src: `https://platform.twitter.com/embed/Tweet.html?id=${embed.id}&theme=dark&dnt=true`, height: 600, maxW: 550 }
					: null
	);
	const post = $derived(status === 'ok' && embed?.kind === 'x' ? check?.post : null);
	let badAvatar = $state(new Set()); // avatar yang gagal dimuat → inisial

	// ---- iframe: tinggi dari laporan embed (Instagram, Threads), error player TikTok, lama dimuat
	let frameEl = $state();
	let loaded = $state(false);
	let slow = $state(false);
	let measured = $state(null);
	let failed = $state(false);
	$effect(() => {
		attempt;
		if (!frame) return;
		loaded = slow = failed = false;
		const src = frame.src;
		measured = heights.get(src) ?? null;
		const t = setTimeout(() => (slow = true), SLOW_MS);
		// selisih kecil diabaikan agar tinggi tidak berganti-ganti terus
		const measure = (h) => {
			h = Math.ceil(h);
			if (measured == null || Math.abs(h - measured) > 8) heights.set(src, (measured = h));
		};
		const onmessage = (e) => {
			if (!frameEl || e.source !== frameEl.contentWindow) return;
			let d = e.data;
			if (typeof d === 'number' || (typeof d === 'string' && /^\d+$/.test(d))) d = { type: 'MEASURE', details: { height: Number(d) } }; // Threads: tinggi saja
			else if (typeof d === 'string') {
				try {
					d = JSON.parse(d);
				} catch {
					return;
				}
			}
			if (d?.type === 'MEASURE' && d.details?.height > 100) measure(d.details.height); // Instagram, Threads
			const x = d?.['twttr.embed'];
			if (x?.method === 'twttr.private.resize' && x.params?.[0]?.height > 100) measure(x.params[0].height); // embed resmi X
			if (d?.['x-tiktok-player'] && (d.type === 'onError' || d.type === 'onPlayerError')) failed = true;
		};
		window.addEventListener('message', onmessage);
		return () => {
			clearTimeout(t);
			window.removeEventListener('message', onmessage);
		};
	});

	// teks balasan X diawali @mention yang dibalas — disembunyikan seperti di X
	const body = (p) => (p.replyingTo ? p.text.replace(/^(?:@\w+\s+)+/, '') : p.text);
	const ago = (p) => [p.author.handle && `@${p.author.handle}`, p.createdAt && fmtDate(p.createdAt, true)].filter(Boolean).join(' · ');

	const NOTICES = $derived({
		none: { icon: Link2Off, tone: 'text-slate-300', title: 'Pratinjau tidak tersedia' },
		notfound: { icon: SearchX, tone: 'text-rose-300', title: 'Postingan tidak ditemukan', text: 'Mungkin sudah dihapus pemiliknya atau URL-nya salah.' },
		blocked: { icon: Lock, tone: 'text-amber-300', title: 'Tidak bisa ditampilkan di sini', text: 'Postingan ini privat atau pemiliknya mematikan fitur sematan.' },
		failed: { icon: CloudOff, tone: 'text-amber-300', title: 'Pratinjau gagal dimuat', text: `${label} menolak menampilkan postingan ini sekarang. Coba lagi, atau lihat langsung di sumbernya.` },
		slow: { icon: CloudOff, tone: 'text-amber-300', title: 'Pratinjau lama dimuat', text: 'Layanan sedang lambat atau postingan dibatasi. Coba lagi, atau lihat langsung di sumbernya.' }
	});
</script>

{#snippet source(cls = '')}
	<a href={url} target="_blank" rel="noopener noreferrer" class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/15 hover:bg-white/20 {cls}">
		<ExternalLink class="size-3.5" /> Buka di {label}
	</a>
{/snippet}

{#snippet notice(kind, overlay = false)}
	{@const n = NOTICES[kind]}
	<div class="flex flex-col items-center justify-center gap-3 bg-[#05080d] p-8 text-center {overlay ? 'absolute inset-0 z-10' : 'min-h-80'}">
		<span class="flex size-16 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10 {n.tone}"><n.icon class="size-7" strokeWidth={1.6} /></span>
		<div class="text-base font-semibold">{n.title}</div>
		<p class="max-w-xs text-sm text-slate-400">
			{kind === 'none' ? (url ? `Format URL ini tidak bisa ditampilkan langsung. Lihat di ${label}.` : 'Rekap ini tidak menyertakan URL postingan.') : n.text}
		</p>
		<div class="mt-1 flex flex-wrap justify-center gap-2">
			{#if kind === 'slow' || kind === 'failed'}
				<button type="button" class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-200" onclick={() => attempt++}>
					<RefreshCw class="size-3.5" /> Coba lagi
				</button>
			{/if}
			{#if url}{@render source()}{/if}
		</div>
	</div>
{/snippet}

{#snippet avatar(p, size)}
	{#if p.author.avatar && !badAvatar.has(p.author.avatar)}
		<img src={p.author.avatar} alt="" class="{size} shrink-0 rounded-full bg-white/10 object-cover" onerror={() => (badAvatar = new Set([...badAvatar, p.author.avatar]))} />
	{:else}
		<span class="flex {size} shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-semibold uppercase">{(p.author.name ?? p.author.handle ?? '?')[0]}</span>
	{/if}
{/snippet}

<!-- satu post X: kolom avatar (+ garis ke balasan) & isi -->
{#snippet tweet(p, isParent)}
	<div class="flex gap-3">
		<div class="flex flex-col items-center">
			{@render avatar(p, isParent ? 'size-9' : 'size-10')}
			{#if isParent}<span class="mt-1.5 w-0.5 flex-1 rounded-full bg-white/15"></span>{/if}
		</div>
		<div class="min-w-0 flex-1 {isParent ? 'pb-5' : ''}">
			<div class="flex min-w-0 items-baseline gap-1.5 text-sm">
				<b class="truncate">{p.author.name ?? '—'}</b><span class="truncate text-slate-400">{ago(p)}</span>
			</div>
			{#if !isParent && p.replyingTo}<div class="text-xs text-slate-400">Membalas <span class="text-sky-400">@{p.replyingTo}</span></div>{/if}
			{#if body(p)}<p class="mt-1 text-[15px] leading-relaxed break-words whitespace-pre-line {isParent ? 'line-clamp-6 text-slate-300' : ''}">{body(p)}</p>{/if}
			{#if p.items.length}<div class="mt-3"><MediaSlider items={p.items} maxH={isParent ? 'min(40vh, 360px)' : 'min(60vh, 560px)'} /></div>{/if}
			{#if p.quote}
				<div class="mt-3 rounded-2xl p-3.5 ring-1 ring-white/15">
					<div class="flex items-center gap-2 text-sm">
						{@render avatar(p.quote, 'size-5')}
						<b class="truncate">{p.quote.author.name}</b><span class="truncate text-slate-400">@{p.quote.author.handle}</span>
					</div>
					{#if p.quote.text}<p class="mt-1.5 line-clamp-4 text-sm whitespace-pre-line text-slate-300">{p.quote.text}</p>{/if}
					{#if p.quote.items.length}<div class="mt-2"><MediaSlider items={p.quote.items} maxH="min(30vh, 280px)" /></div>{/if}
				</div>
			{/if}
		</div>
	</div>
{/snippet}

<div class="flex min-h-0 w-full flex-col overflow-hidden bg-[#05080d] text-slate-100">
	{#if status === 'checking'}
		<div class="flex min-h-80 items-center justify-center gap-2 text-sm text-slate-400"><LoaderCircle class="size-4 animate-spin" /> Memuat postingan asli…</div>
	{:else if status === 'none' || status === 'notfound' || status === 'blocked' || status === 'failed'}
		{@render notice(status)}
	{:else if frame}
		<!-- ruang scrollbar tetap: lebar tak berubah saat scrollbar muncul, agar embed tidak mengukur ulang bolak-balik (bergetar) -->
		<div class="scroll-thin relative min-h-0 overflow-y-auto [scrollbar-gutter:stable]">
			{#if !loaded}<div class="absolute inset-0 flex min-h-80 items-center justify-center gap-2 text-sm text-slate-400"><LoaderCircle class="size-4 animate-spin" /> Memuat postingan asli…</div>{/if}
			{#key attempt}
				<iframe
					bind:this={frameEl}
					src={frame.src}
					title="Postingan asli di {label}"
					class="mx-auto block w-full border-0 transition-opacity duration-300 {loaded ? 'opacity-100' : 'opacity-0'}"
					style:max-width="{frame.maxW}px"
					style:aspect-ratio={frame.ratio ?? null}
					style:height={frame.ratio ? null : `${measured ?? frame.height}px`}
					scrolling={measured ? 'no' : null}
					allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
					allowfullscreen
					referrerpolicy="strict-origin-when-cross-origin"
					onload={() => (loaded = true)}
				></iframe>
			{/key}
			{#if failed}{@render notice('failed', true)}{:else if slow && !loaded}{@render notice('slow', true)}{/if}
		</div>
		<!-- isi embed tidak bisa dibaca (beda domain): selalu sediakan jalan ke sumbernya -->
		<div class="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5 text-xs text-slate-400">
			<span>Tidak tampil dengan benar?</span>
			{@render source()}
		</div>
	{:else if post}
		<div class="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
			<span class="text-xs font-medium tracking-wide text-slate-400 uppercase">{post.parent ? 'Utas balasan' : 'Postingan'} di {label}</span>
			{@render source()}
		</div>
		<article class="scroll-thin min-h-0 overflow-y-auto px-5 pt-4">
			{#if post.parent}{@render tweet(post.parent, true)}{/if}
			{@render tweet(post, false)}
			<footer class="flex flex-wrap gap-x-5 gap-y-1 py-4 pl-[52px] text-sm text-slate-400">
				{#each [[MessageCircle, post.stats.replies, 'balasan'], [Repeat2, post.stats.retweets, 'repost'], [Heart, post.stats.likes, 'suka'], [Eye, post.stats.views, 'dilihat']] as [Icon, n, what]}
					{#if n !== null}<span class="flex items-center gap-1.5" title="{fmtNum(n)} {what}"><Icon class="size-4" />{fmtNum(n)}</span>{/if}
				{/each}
			</footer>
		</article>
	{/if}
</div>
