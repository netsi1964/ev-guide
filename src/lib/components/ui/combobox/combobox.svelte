<script lang="ts">
	import { Combobox as ComboboxPrimitive, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@ui-sdk/svelte/combobox";
	import { cn } from "$lib/utils.js";

	interface Props {
		items: { value: string; label: string }[];
		onPick: (value: string) => void;
		id?: string;
		placeholder?: string;
		empty?: string;
		class?: string;
	}

	let { items, onPick, id, placeholder, empty = "Ingen match", class: className }: Props = $props();
	let value = $state<string | null>(null);
</script>

<ComboboxPrimitive
	{items}
	bind:value={() => value, (v) => {
		value = v as string | null;
		if (typeof v !== "string") return;
		onPick(v);
		// Valget står kort som kvittering og tømmes så. En agent tjekker op til ca. 1 s efter, at værdien holdt.
		setTimeout(() => value === v && (value = null), 1500);
	}}
>
	<ComboboxInput
		{id}
		{placeholder}
		class={cn(
			"border-input focus-visible:border-ring focus-visible:ring-ring/30 h-11 w-full min-w-0 rounded-md border bg-card px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 md:text-sm",
			className
		)}
	/>
	<ComboboxContent
		side="bottom"
		align="start"
		sideOffset={4}
		class="bg-popover text-popover-foreground z-50 max-h-[min(24rem,var(--available-height))] w-(--anchor-width) min-w-72 overflow-y-auto rounded-lg border p-1 shadow-lg shadow-foreground/5"
	>
		<ComboboxEmpty class="text-muted-foreground text-sm data-empty:px-2 data-empty:py-1.5">{empty}</ComboboxEmpty>
		<ComboboxList>
			{#snippet children(state)}
				{#each state.items as item ((item as { value: string }).value)}
					{@const it = item as { value: string; label: string }}
					<ComboboxItem value={it.value} label={it.label} class="data-highlighted:bg-surface-low flex min-h-9 cursor-default items-center rounded-md px-2 py-1.5 text-sm outline-none select-none">{it.label}</ComboboxItem>
				{/each}
			{/snippet}
		</ComboboxList>
	</ComboboxContent>
</ComboboxPrimitive>
