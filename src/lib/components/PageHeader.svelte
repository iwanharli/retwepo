<script>
	// Judul & deskripsi halaman tampil di topbar (Shell). Di sini hanya tombol aksi untuk layar kecil;
	// di layar md+ aksi ikut tampil di topbar.
	import { getContext } from 'svelte';
	import { page } from '$app/state';

	let { title, description = '', icon = null, tag = null, actions = null } = $props();
	const top = getContext('topbar');
	// route: Shell hanya memakai isi ini selama halaman aktif masih route yang sama
	const route = page.route.id;
	const sync = () => Object.assign(top, { route, title, description, icon, tag, actions });
	// langsung saat init agar ikut ter-render di SSR (Shell merender header setelah konten)
	sync();
	$effect.pre(sync);
</script>

{#if actions}<div class="mb-4 flex flex-wrap items-center justify-end gap-2 md:hidden">{@render actions()}</div>{/if}
