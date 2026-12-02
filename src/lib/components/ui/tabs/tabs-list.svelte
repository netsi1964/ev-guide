<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { TabsList as Root } from "@ui-sdk/svelte/tabs";
	import { cn } from "$lib/utils.js";

	let { class: className, ...rest }: ComponentProps<typeof Root> & { class?: string } = $props();
</script>

<Root class={cn("flex gap-1 overflow-x-auto border-b border-border", className)} {...rest} />
