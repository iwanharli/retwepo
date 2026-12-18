<script>
	import RecapEditButton from '#lib/components/RecapEditButton.svelte';
	import RecapDetail from '#lib/components/RecapDetail.svelte';
	let { data } = $props();
</script>

<svelte:head><title>Rekap @{data.r.username} · Retwepo</title></svelte:head>

<RecapDetail r={data.r} history={data.history} ctx={data.ctx} backHref="/app/recaps" backLabel="Riwayat rekap">
	{#snippet actions()}
		{#if !data.r.deletedAt}<RecapEditButton r={data.r} label="Edit rekap" size="" />{/if}
	{/snippet}
</RecapDetail>
