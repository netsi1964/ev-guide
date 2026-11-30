<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Label as LabelPrimitive } from "@ui-sdk/svelte/label";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: ComponentProps<typeof LabelPrimitive> = $props();
</script>

<LabelPrimitive
	class={cn("gap-2 text-sm leading-none font-medium flex items-center select-none peer-data-disabled:cursor-not-allowed peer-data-disabled:opacity-50", className as string)}
	{...restProps}
/>
