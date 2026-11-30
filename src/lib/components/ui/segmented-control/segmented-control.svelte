<script lang="ts" generics="V extends string">
	import { SegmentedControl as Root, SegmentedControlItem } from "@ui-sdk/svelte/segmented-control";
	import { cn } from "$lib/utils.js";

	interface Props {
		items: { value: V; label: string }[];
		value?: V | null;
		onValueChange?: (value: V) => void;
		"aria-label"?: string;
		"aria-labelledby"?: string;
		class?: string;
	}

	let { items, value = $bindable(null), onValueChange, class: className, ...rest }: Props = $props();
</script>

<Root
	bind:value={() => value, (v) => {
		if (v == null) return;
		value = v as V;
		onValueChange?.(v as V);
	}}
	class={cn("inline-flex w-full rounded-md border border-input bg-card p-1 sm:w-auto", className)}
	{...rest}
>
	{#each items as item (item.value)}
		<SegmentedControlItem
			value={item.value}
			class="min-h-10 flex-1 rounded-sm px-2 text-xs leading-tight font-semibold sm:px-3 sm:text-sm sm:whitespace-nowrap text-muted-foreground transition-colors duration-100 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 data-checked:bg-primary data-checked:text-primary-foreground"
		>
			{item.label}
		</SegmentedControlItem>
	{/each}
</Root>
