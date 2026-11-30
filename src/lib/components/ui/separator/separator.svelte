<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Separator as SeparatorPrimitive } from "@ui-sdk/svelte/separator";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: ComponentProps<typeof SeparatorPrimitive> = $props();
</script>

<SeparatorPrimitive
	class={cn("shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch", className as string)}
	{...restProps}
/>
