<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { TabsTab as Root } from "@ui-sdk/svelte/tabs";
	import { cn } from "$lib/utils.js";

	let { class: className, ...rest }: ComponentProps<typeof Root> & { class?: string } = $props();
</script>

<Root
	class={cn(
		"-mb-px inline-flex min-h-11 cursor-pointer items-center gap-2 border-0 border-b-2 border-transparent bg-transparent px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 data-selected:border-primary data-selected:text-primary data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_svg]:size-4",
		className,
	)}
	{...rest}
/>
