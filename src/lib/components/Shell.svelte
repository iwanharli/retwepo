<script>
	import { page, navigating } from '$app/state';
	import { beforeNavigate, afterNavigate } from '$app/navigation';
	import PageSkeleton from './PageSkeleton.svelte';
	import {
		LayoutDashboard,
		Plus,
		History,
		Link2,
		UserRound,
		ChartColumn,
		Users,
		UserPlus,
		BadgeCheck,
		ScrollText,
		Bell,
		ShieldCheck,
		Images,
		Menu,
		X,
		PanelLeftClose,
		PanelLeftOpen,
		Megaphone,
		Send,
		FileSpreadsheet,
		ScanSearch
	} from '@lucide/svelte';
	import { untrack, setContext } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import UserMenu from './UserMenu.svelte';
	import NotificationBell from './NotificationBell.svelte';

	/** sidebarCollapsed: nilai awal dari cookie (dibaca di server agar tidak berkedip) */
	let { user, nav, children, badges = {}, inbox = null, sidebarCollapsed = false } = $props();
	let open = $state(false); // drawer di layar kecil
	// nilai awal saja (dari cookie); setelah itu diatur sendiri lewat toggleCollapsed
	let collapsed = $state(untrack(() => sidebarCollapsed)); // mode ikon di desktop

	function toggleCollapsed() {
		collapsed = !collapsed;
		document.cookie = `sidebar=${collapsed ? 'collapsed' : 'expanded'}; path=/; max-age=31536000; samesite=lax`;
	}

	function onKeydown(e) {
		// Ctrl/⌘ + B untuk ciutkan / buka sidebar
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
			e.preventDefault();
			toggleCollapsed();
		}
	}

	// SvelteKit hanya mengatur scroll jendela; area gulir di bawah topbar (layar lebar) diatur dengan aturan yang sama:
	// halaman baru mulai dari atas, tombol kembali memulihkan posisi, link data-sveltekit-reset="false" tidak bergeser
	let scroller = $state();
	const positions = new Map();
	beforeNavigate(({ from }) => from && scroller && positions.set(from.url.href, scroller.scrollTop));
	afterNavigate(({ type, to, event, shallow }) => {
		if (!scroller || shallow || type === 'enter') return;
		if (type === 'popstate') scroller.scrollTop = positions.get(to?.url.href) ?? 0;
		else if (!event?.target?.closest?.('[data-sveltekit-reset="false"]')) scroller.scrollTop = 0;
		// supaya Spasi / Page Down langsung menggulir isi
		if (document.activeElement === document.body) scroller.focus({ preventScroll: true });
	});

	const ICONS = {
		dashboard: LayoutDashboard,
		add: Plus,
		history: History,
		accounts: Link2,
		profile: UserRound,
		stats: ChartColumn,
		users: Users,
		userPlus: UserPlus,
		badgeCheck: BadgeCheck,
		logs: ScrollText,
		campaign: Megaphone,
		announce: Send,
		export: FileSpreadsheet,
		bell: Bell,
		verify: ShieldCheck,
		gallery: Images,
		analysis: ScanSearch
	};

	// warna tiap kelompok menu: judul, garis, kotak ikon, dan item aktif
	const TONES = {
		indigo: { text: 'text-indigo-300', line: 'from-indigo-400/40', icon: 'bg-indigo-400/15 text-indigo-300 group-hover:bg-indigo-400/25', active: 'from-indigo-500 to-violet-500 shadow-indigo-500/30' },
		sky: { text: 'text-sky-300', line: 'from-sky-400/40', icon: 'bg-sky-400/15 text-sky-300 group-hover:bg-sky-400/25', active: 'from-sky-600 to-blue-600 shadow-sky-500/30' },
		amber: { text: 'text-amber-300', line: 'from-amber-400/40', icon: 'bg-amber-400/15 text-amber-300 group-hover:bg-amber-400/25', active: 'from-amber-600 to-orange-600 shadow-amber-500/30' },
		pink: { text: 'text-pink-300', line: 'from-pink-400/40', icon: 'bg-pink-400/15 text-pink-300 group-hover:bg-pink-400/25', active: 'from-pink-600 to-fuchsia-600 shadow-pink-500/30' },
		emerald: { text: 'text-emerald-300', line: 'from-emerald-400/40', icon: 'bg-emerald-400/15 text-emerald-300 group-hover:bg-emerald-400/25', active: 'from-emerald-600 to-teal-600 shadow-emerald-500/30' }
	};
	// daftar menu datar → kelompok { section, tone, items }
	const groups = $derived.by(() => {
		const out = [];
		for (const i of nav) {
			if (i.section) out.push({ ...i, items: [] });
			else if (!i.cta) out.at(-1).items.push(i);
		}
		return out;
	});

	const cta = $derived(nav.find((i) => i.cta));

	// ---- loading antar halaman: kerangka (skeleton) sesuai halaman tujuan.
	// Ditunda sebentar agar navigasi cepat tidak berkedip; pada halaman yang sama (mis. ganti filter)
	// konten lama cukup diredupkan.
	let slow = $state(false);
	$effect(() => {
		if (!navigating.to) return void (slow = false);
		const t = setTimeout(() => (slow = true), 120);
		return () => clearTimeout(t);
	});
	const targetRoute = $derived(navigating.to?.route.id ?? null);
	const sameRoute = $derived(targetRoute !== null && targetRoute === page.route.id);

	// item aktif = href terpanjang yang cocok dengan path sekarang
	const current = $derived(
		nav
			.filter((i) => i.href && (page.url.pathname === i.href || page.url.pathname.startsWith(i.href + '/')))
			.sort((a, b) => b.href.length - a.href.length)[0]
	);
	const CurIcon = $derived(ICONS[current?.icon] ?? null);
	// baris kedua topbar bila halaman tidak punya deskripsi: nama seksi menu
	const section = $derived(nav.slice(0, nav.indexOf(current)).findLast((i) => i.section)?.section ?? (user.role === 'admin' ? 'Admin' : 'Retwepo'));
	// diisi PageHeader halaman aktif (judul, deskripsi, ikon, tag, tombol aksi)
	const topbar = $state({ route: null });
	setContext('topbar', topbar);
	const top = $derived(topbar.route === page.route.id ? topbar : {});
	const TopIcon = $derived(top.icon ?? CurIcon);
</script>

<svelte:window onkeydown={onKeydown} />

<!-- layar lebar: hanya <main> yang bergulir, jadi scrollbar ada di bawah topbar dan ruangnya selalu tersedia (halaman tidak bergeser) -->
<div class="flex min-h-screen flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden transition-[padding] duration-200 {collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}">
	<!-- Sidebar -->
	<aside
		class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-hidden [backface-visibility:hidden] isolate will-change-transform border-r border-white/5 bg-gradient-to-b from-[#0d1024] to-[#12132e] text-slate-300 transition-[transform,width] duration-200 lg:translate-x-0 {open
			? 'translate-x-0 shadow-2xl'
			: '-translate-x-full'} {collapsed ? 'lg:w-[72px]' : ''}"
		data-collapsed={collapsed}
	>
		<!-- cahaya lembut di balik logo: gradasi biasa, tanpa filter blur yang berat saat halaman digulir -->
		<div class="pointer-events-none absolute -top-40 -left-36 size-96 bg-[radial-gradient(closest-side,rgb(99_102_241/0.3),transparent)]"></div>

		<div class="relative flex h-16 shrink-0 items-center gap-3 px-5 {collapsed ? 'lg:justify-center lg:px-0' : ''}">
			<img src="/logo.svg" alt="" class="size-9 shrink-0" />
			<div class="leading-tight {collapsed ? 'lg:hidden' : ''}">
				<div class="text-base font-bold tracking-tight text-white">Retwepo</div>
				<div class="text-[11px] text-slate-400">Rekap sosial media</div>
			</div>
			<button class="ml-auto flex size-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" onclick={() => (open = false)} aria-label="Tutup menu">
				<X class="size-5" />
			</button>
		</div>

		<div class="relative mx-4 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"></div>

		<Tooltip.Provider delayDuration={0}>
			<nav class="relative flex-1 overflow-x-hidden overflow-y-auto px-3 pb-6">
				{#each groups as g, gi (g.section)}
					{@const tone = TONES[g.tone]}
					<div class="flex items-center gap-2.5 px-2 pt-5 pb-1.5 {collapsed ? 'lg:hidden' : ''}">
						<span class="text-[11px] font-semibold tracking-wide whitespace-nowrap {tone.text}">{g.section}</span>
						<span class="h-px flex-1 bg-gradient-to-r {tone.line} to-transparent"></span>
					</div>
					{#if collapsed}<div class="hidden lg:block {gi ? 'mx-3 my-2.5 h-px bg-white/10' : 'h-3'}"></div>{/if}
					{#each g.items as item (item.href)}
						{@const Icon = ICONS[item.icon]}
						{@const active = current?.href === item.href}
						<Tooltip.Root disabled={!collapsed}>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<a
										{...props}
										href={item.href}
										onclick={() => (open = false)}
										aria-current={active ? 'page' : undefined}
										aria-label={item.label}
										class="group relative mb-0.5 flex h-10.5 items-center gap-3 rounded-xl px-1.5 text-sm font-medium transition-colors duration-150 {active
											? `bg-gradient-to-r text-white shadow-lg ${tone.active}`
											: 'text-slate-300 hover:bg-white/[0.06] hover:text-white'} {collapsed ? 'lg:justify-center lg:px-0' : ''}"
									>
										<span class="flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors {active ? 'bg-white/20 text-white' : tone.icon}">
											<Icon class="size-[18px]" />
										</span>
										<span class="flex-1 whitespace-nowrap {collapsed ? 'lg:hidden' : ''}">{item.label}</span>
										{#if badges[item.href]}
											<span class="mr-1.5 rounded-full px-2 py-0.5 text-xs font-bold {active ? 'bg-white text-slate-900' : 'bg-amber-400 text-amber-950'} {collapsed ? 'lg:hidden' : ''}">{badges[item.href]}</span>
											{#if collapsed}<span class="absolute top-1 right-1.5 hidden size-2.5 rounded-full bg-amber-400 ring-2 ring-[#0d1024] lg:block"></span>{/if}
										{/if}
									</a>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Portal>
								<Tooltip.Content side="right" sideOffset={12} class="z-50 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-xl ring-1 ring-white/10">
									{item.label}{badges[item.href] ? ` · ${badges[item.href]}` : ''}
								</Tooltip.Content>
							</Tooltip.Portal>
						</Tooltip.Root>
					{/each}
				{/each}
			</nav>

			<!-- Tombol utama: Tambah Rekap -->
			{#if cta}
				{@const CtaIcon = ICONS[cta.icon]}
				<div class="relative shrink-0 p-3 pt-2">
					<div class="mb-3 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"></div>
					<Tooltip.Root disabled={!collapsed}>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<a
									{...props}
									href={cta.href}
									onclick={() => (open = false)}
									aria-label={cta.label}
									aria-current={current?.href === cta.href ? 'page' : undefined}
									class="group relative flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-brand-500 via-violet-500 to-fuchsia-500 px-4 text-[15px] font-semibold text-white shadow-lg shadow-fuchsia-500/30 ring-1 ring-white/20 transition hover:shadow-xl hover:shadow-fuchsia-500/40 hover:brightness-110 aria-[current=page]:ring-2 aria-[current=page]:ring-white/60 {collapsed
										? 'lg:size-12 lg:px-0'
										: ''}"
								>
									<!-- kilau yang bergerak saat hover -->
									<span class="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-white/25 opacity-0 transition-all duration-700 group-hover:left-full group-hover:opacity-100"></span>
									<CtaIcon class="relative size-5 shrink-0 transition group-hover:rotate-90" />
									<span class="relative whitespace-nowrap {collapsed ? 'lg:hidden' : ''}">{cta.label}</span>
								</a>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Portal>
							<Tooltip.Content side="right" sideOffset={12} class="z-50 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-xl ring-1 ring-white/10">
								{cta.label}
							</Tooltip.Content>
						</Tooltip.Portal>
					</Tooltip.Root>
				</div>
			{/if}
		</Tooltip.Provider>
	</aside>

	{#if open}
		<button class="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm lg:hidden" aria-label="Tutup menu" onclick={() => (open = false)}></button>
	{/if}

	<main bind:this={scroller} id="scroller" tabindex="-1" class="relative w-full px-4 py-6 outline-none lg:min-h-0 lg:flex-1 lg:overflow-x-hidden lg:overflow-y-auto lg:px-8 lg:py-8 lg:[scrollbar-gutter:stable]">
		{#if slow && !sameRoute}
			<PageSkeleton route={targetRoute} />
		{:else}
			<div class="transition-opacity duration-200 {slow && sameRoute ? 'pointer-events-none opacity-50' : ''}">{@render children()}</div>
		{/if}
	</main>
	<!-- Header: di DOM setelah <main> agar judul dari PageHeader sudah terisi saat SSR; tampil di atas via order-first -->
	<!-- tanpa backdrop-blur: efek kaca pada header sticky membuat sidebar (fixed) berkedip saat scroll di Chrome -->
	<header class="sticky top-0 z-20 order-first flex h-16 shrink-0 items-center gap-3 border-b border-slate-200/70 bg-white/95 px-4 shadow-[0_1px_12px_-4px] shadow-slate-900/[0.06] lg:px-8">
		<button class="btn btn-ghost btn-icon lg:hidden" onclick={() => (open = true)} aria-label="Buka menu"><Menu /></button>
		<button
			class="btn btn-ghost btn-icon -ml-2 hidden text-slate-500 lg:inline-flex"
			onclick={toggleCollapsed}
			aria-label={collapsed ? 'Buka sidebar' : 'Ciutkan sidebar'}
			title="{collapsed ? 'Buka' : 'Ciutkan'} sidebar (Ctrl/⌘ + B)"
		>
			{#if collapsed}<PanelLeftOpen />{:else}<PanelLeftClose />{/if}
		</button>
		<span class="hidden h-6 w-px bg-slate-200 lg:block"></span>
		<div class="flex min-w-0 items-center gap-3">
			{#if TopIcon}
				<span class="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-md shadow-brand-500/30 ring-1 ring-white/20 sm:flex">
					<TopIcon class="size-[18px]" />
				</span>
			{/if}
			<div class="min-w-0 leading-tight">
				<div class="flex min-w-0 items-center gap-2">
					<svelte:element this={top.title ? 'h1' : 'div'} class="truncate text-[15px] font-semibold tracking-tight text-slate-900 sm:text-base">{top.title || current?.label || ''}</svelte:element>
					{#if top.tag}<span class="truncate rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">#{top.tag}</span>{/if}
				</div>
				<p class="mt-0.5 truncate text-xs {top.description ? 'text-slate-500' : 'font-medium tracking-wide text-slate-400 uppercase'}" title={top.description || null}>{top.description || section}</p>
			</div>
		</div>
		{#if top.actions}<div class="ml-auto hidden shrink-0 items-center gap-2 md:flex">{@render top.actions()}</div>{/if}
		<div class="{top.actions ? 'md:ml-0' : ''} ml-auto flex shrink-0 items-center gap-1.5">
			{#if inbox}<NotificationBell {inbox} />{/if}
			<UserMenu {user} />
		</div>
	</header>

	<!-- garis progres navigasi -->
	{#if navigating.to}
		<div class="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-gradient-to-r from-brand-500 via-violet-500 to-fuchsia-500" style="animation: nav-progress 8s cubic-bezier(0.1, 0.7, 0.2, 1) forwards"></div>
	{/if}

</div>
