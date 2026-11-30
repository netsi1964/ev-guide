<script lang="ts" generics="V extends string">
	import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
	import CheckIcon from "@lucide/svelte/icons/check";
	import { Select as SelectPrimitive, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from "@ui-sdk/svelte/select";
	import { cn } from "$lib/utils.js";

	interface Props {
		items: { value: V; label: string }[];
		value?: V | null;
		onValueChange?: (value: V) => void;
		id?: string;
		"aria-label"?: string;
		placeholder?: string;
		class?: string;
	}

	let { items, value = $bindable(null), onValueChange, id, "aria-label": ariaLabel, placeholder, class: className }: Props = $props();
</script>

<SelectPrimitive
	{items}
	{placeholder}
	bind:value={() => value, (v) => {
		if (v == null) return;
		value = v as V;
		onValueChange?.(v as V);
	}}
>
	<SelectTrigger
		{id}
		aria-label={ariaLabel}
		class={cn(
			"border-input focus-visible:border-ring focus-visible:ring-ring/30 flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-card px-3 text-left text-base outline-none focus-visible:ring-3 md:text-sm data-placeholder:text-muted-foreground",
			className
		)}
	>
		<SelectValue class="truncate" />
		<ChevronDownIcon class="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
	</SelectTrigger>
	<SelectContent
		side="bottom"
		align="start"
		sideOffset={4}
		class="bg-popover text-popover-foreground z-50 max-h-[min(24rem,var(--available-height))] min-w-(--anchor-width) overflow-y-auto rounded-lg border p-1 shadow-lg shadow-foreground/5"
	>
		{#each items as item (item.value)}
			<SelectItem
				value={item.value}
				class="data-highlighted:bg-surface-low relative flex min-h-9 cursor-default items-center gap-2 rounded-md py-1.5 pr-8 pl-2 text-sm outline-none select-none"
			>
				{item.label}
				<SelectItemIndicator class="absolute right-2 flex size-4 items-center justify-center">
					<CheckIcon class="size-4" aria-hidden="true" />
				</SelectItemIndicator>
			</SelectItem>
		{/each}
	</SelectContent>
</SelectPrimitive>
