<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { TabsPanel as Root } from "@ui-sdk/svelte/tabs";
	import { cn } from "$lib/utils.js";

	let { class: className, ...rest }: ComponentProps<typeof Root> & { class?: string } = $props();
</script>

<Root class={cn("outline-none focus-visible:ring-3 focus-visible:ring-ring/40", className)} {...rest} />
