<script>
	import { DatePicker } from 'bits-ui';
	import { parseDate, parseDateTime } from '@internationalized/date';
	import { CalendarDays, ChevronLeft, ChevronRight } from '@lucide/svelte';

	/**
	 * Isian tanggal (Bits UI DatePicker): ketik per bagian (hari/bulan/tahun) atau pilih di kalender.
	 * value: 'YYYY-MM-DD' (atau 'YYYY-MM-DDTHH:mm' bila `time`) — sama dengan input date / datetime-local bawaan
	 * active: sorot bingkai (mis. rentang custom sedang dipakai)
	 */
	let { name, value = $bindable(''), time = false, id = undefined, required = false, active = false, label = undefined, onchange = null } = $props();

	const parse = (v) => {
		try {
			return v ? (time ? parseDateTime(v) : parseDate(v.slice(0, 10))) : undefined;
		} catch {
			return undefined;
		}
	};
	const str = (d) => (d ? (time ? d.toString().slice(0, 16) : d.toString()) : '');
	let date = $state();
	let invalid = $state(false); // wajib tapi kosong saat dikirim
	$effect(() => {
		if (value) invalid = false;
	});
	$effect.pre(() => {
		if (str(date) !== value) date = parse(value);
	});
	const nav = 'flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900';
</script>

<input class="sr-only" tabindex="-1" aria-hidden="true" {name} {value} {required} oninvalid={(e) => (e.preventDefault(), (invalid = true))} />
<DatePicker.Root bind:value={date} onValueChange={(d) => ((value = str(d)), onchange?.(value))} locale="id-ID" granularity={time ? 'minute' : 'day'} hourCycle={24} weekdayFormat="short" fixedWeeks>
	<DatePicker.Input
		{id}
		aria-label={label}
		class="flex h-10 w-full items-center rounded-lg border bg-white px-3 text-sm shadow-xs transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 {invalid ? 'border-rose-400 ring-4 ring-rose-500/10' : active ? 'border-brand-400 ring-2 ring-brand-500/15' : 'border-slate-200'}"
	>
		{#snippet children({ segments })}
			<span class="flex min-w-0 flex-1 items-center tabular-nums">
				{#each segments as { part, value: v }, i (i)}
					<DatePicker.Segment {part} class="rounded px-0.5 outline-none focus:bg-brand-100 focus:text-brand-800 data-placeholder:text-slate-400 {part === 'literal' ? 'px-0 text-slate-400' : ''}">{v}</DatePicker.Segment>
				{/each}
			</span>
			<DatePicker.Trigger class="-mr-1.5 ml-1 flex size-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-brand-600" aria-label="Buka kalender">
				<CalendarDays class="size-4" />
			</DatePicker.Trigger>
		{/snippet}
	</DatePicker.Input>
	<DatePicker.Portal>
		<DatePicker.Content sideOffset={6} class="z-[70] rounded-xl border border-slate-200 bg-white p-3 shadow-lg data-[state=open]:animate-in">
			<DatePicker.Calendar>
				{#snippet children({ months, weekdays })}
					<DatePicker.Header class="mb-2 flex items-center justify-between">
						<DatePicker.PrevButton class={nav}><ChevronLeft class="size-4" /></DatePicker.PrevButton>
						<DatePicker.Heading class="text-sm font-semibold text-slate-900" />
						<DatePicker.NextButton class={nav}><ChevronRight class="size-4" /></DatePicker.NextButton>
					</DatePicker.Header>
					{#each months as month (month.value)}
						<DatePicker.Grid class="border-collapse">
							<DatePicker.GridHead>
								<DatePicker.GridRow class="flex">
									{#each weekdays as day (day)}<DatePicker.HeadCell class="w-9 pb-1 text-center text-xs font-medium text-slate-400">{day.slice(0, 2)}</DatePicker.HeadCell>{/each}
								</DatePicker.GridRow>
							</DatePicker.GridHead>
							<DatePicker.GridBody>
								{#each month.weeks as week, w (w)}
									<DatePicker.GridRow class="flex">
										{#each week as d (d.toString())}
											<DatePicker.Cell date={d} month={month.value} class="p-0">
												<DatePicker.Day
													class="flex size-9 items-center justify-center rounded-lg text-sm text-slate-700 transition hover:bg-slate-100 data-disabled:pointer-events-none data-disabled:text-slate-300 data-outside-month:text-slate-300 data-selected:bg-brand-600 data-selected:font-semibold data-selected:text-white data-today:font-semibold data-today:text-brand-600 data-selected:data-today:text-white"
												/>
											</DatePicker.Cell>
										{/each}
									</DatePicker.GridRow>
								{/each}
							</DatePicker.GridBody>
						</DatePicker.Grid>
					{/each}
				{/snippet}
			</DatePicker.Calendar>
		</DatePicker.Content>
	</DatePicker.Portal>
</DatePicker.Root>
{#if invalid}<p class="mt-1 text-xs text-rose-600">Wajib diisi lengkap</p>{/if}
