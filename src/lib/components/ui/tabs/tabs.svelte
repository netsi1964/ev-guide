<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Tabs as Root } from "@ui-sdk/svelte/tabs";
	import { cn } from "$lib/utils.js";

	let { value = $bindable(), class: className, ...rest }: ComponentProps<typeof Root> & { class?: string } = $props();
</script>

<Root bind:value class={cn("grid gap-4", className)} {...rest} />
