<script>
	import { Link2, ImageIcon, Minus, SearchX } from '@lucide/svelte';
	import { GONE_REASONS, fmtDate, fmtCompact, fmtNum } from '#lib/constants.js';
	import PlatformTag from './PlatformTag.svelte';
	import UrlIssueBadge from './UrlIssueBadge.svelte';
	import Thumb from './Thumb.svelte';
	import TypeBadge from './TypeBadge.svelte';
	import CampaignBadge from './CampaignBadge.svelte';
	import EditedBadge from './EditedBadge.svelte';
	import DeletedNotice from './DeletedNotice.svelte';
	import DuplicateBadge from './DuplicateBadge.svelte';
	import IssueBadges from './IssueBadges.svelte';
	import SortTh from './SortTh.svelte';
	/** detailBase: awalan URL detail, mis. "/app/recaps" */
	/** sort: { key, dir } urutan aktif (judul kolom bisa diklik) */
	let { rows, showOwner = false, actions = null, detailBase = null, sort = null } = $props();
</script>

<div class="card overflow-x-auto p-0">
	<table class="table table-cards md:min-w-[900px]">
		<thead>
			<tr>
				<th class="w-20">Bukti</th>
				<SortTh key="account" label="Akun" {sort} class="w-56" />
				{#if showOwner}<SortTh key="user" label="User" {sort} class="w-44" />{/if}
				<SortTh key="url" label="URL" {sort} />
				<SortTh key="note" label="Catatan" {sort} class="hidden w-56 2xl:table-cell" />
				<SortTh key="views" label="Views" {sort} defaultDir="desc" align="right" class="w-24" />
				<SortTh key="likes" label="Likes" {sort} defaultDir="desc" align="right" class="w-24" />
				<SortTh key="posted" label="Waktu posting" {sort} defaultDir="desc" class="w-40" />
				{#if actions}<th class="w-44 text-right">Aksi</th>{/if}
			</tr>
		</thead>
		<tbody>
			{#each rows as r (r.id)}
				<tr class={r.deletedAt ? 'bg-rose-50/30' : 'hover:bg-slate-50/70'}>
					<td data-label="Bukti">
						{#if r.screenshotPath}
							<a href={detailBase ? `${detailBase}/${r.id}` : `/uploads/${r.screenshotPath}`} target={detailBase ? undefined : '_blank'} class="block size-12 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
								<Thumb path={r.screenshotPath} />
							</a>
						{:else}
							<a href={detailBase ? `${detailBase}/${r.id}` : undefined} class="flex size-12 items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-300"><ImageIcon class="size-4" /></a>
						{/if}
					</td>
					<td data-label="">
						<PlatformTag platform={r.platform} username={r.username} />
						<div class="mt-1 ml-7 flex flex-wrap gap-1.5"><CampaignBadge name={r.campaign} /><TypeBadge type={r.type} /></div>
						{#if r.issues}<div class="mt-1.5 ml-7"><IssueBadges issues={r.issues} repeatOf={r.repeatOf} weakCaption={r.weakCaption} /></div>{/if}
					</td>
					{#if showOwner}<td class="whitespace-nowrap" data-label="User">{r.nickname ?? r.email}</td>{/if}
					<td class="max-w-52" data-label="URL">
						{#if r.url}
							<a href={r.url} target="_blank" rel="noopener noreferrer" class="flex items-center gap-1.5 text-brand-600 hover:underline">
								<Link2 class="size-3.5 shrink-0" /><span class="truncate">{r.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
								<UrlIssueBadge url={r.url} platform={r.platform} username={r.username} />
							</a>
						{:else}<Minus class="size-4 text-slate-300" />{/if}
					</td>
					<td class="hidden max-w-44 truncate text-slate-600 2xl:table-cell" data-label="Catatan">{r.note ?? ''}</td>
					{#if r.engState === 'notfound'}
						<td colspan="2" class="text-right" data-label="Engagement"><span class="inline-flex items-center gap-1 text-xs font-medium text-rose-600" title={GONE_REASONS[r.engReason ?? 'unknown']?.desc}><SearchX class="size-3.5" /> {r.engReason ? GONE_REASONS[r.engReason]?.label : 'Tidak ditemukan'}</span></td>
					{:else}
						{#each [r.views, r.likes] as v, i (i)}
							<td class="text-right tabular-nums {v === null || v === undefined ? 'text-slate-300' : 'font-medium'}" data-label={i ? 'Likes' : 'Views'} title={v === null || v === undefined ? '' : fmtNum(v)}>{v === null || v === undefined ? '—' : fmtCompact(v)}</td>
						{/each}
					{/if}
					<td class="whitespace-nowrap text-slate-500" data-label="Waktu posting">
						{#if detailBase}<a href="{detailBase}/{r.id}" class="hover:text-brand-600 hover:underline">{fmtDate(r.postedAt, true)}</a>{:else}{fmtDate(r.postedAt, true)}{/if}
						{#if r.editedAt}<div class="mt-0.5"><EditedBadge at={r.editedAt} compact /></div>{/if}
						{#if r.dupCount}<div class="mt-1"><DuplicateBadge count={r.dupCount} /></div>{/if}
						{#if r.deletedAt}<div class="mt-1.5 max-w-60 whitespace-normal"><DeletedNotice {r} compact /></div>{/if}
					</td>
					{#if actions}<td data-cell="actions"><div class="flex flex-wrap items-center justify-end gap-1.5">{@render actions(r)}</div></td>{/if}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
