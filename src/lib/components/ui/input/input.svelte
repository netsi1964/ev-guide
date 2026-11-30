<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Input as InputPrimitive } from "@ui-sdk/svelte/input";
	import { cn } from "$lib/utils.js";

	let { value = $bindable(), class: className, ...restProps }: ComponentProps<typeof InputPrimitive> = $props();
</script>

<InputPrimitive bind:value class={cn("border-input focus-visible:border-ring focus-visible:ring-ring/30 aria-invalid:ring-destructive/20 aria-invalid:border-destructive h-11 rounded-md border bg-card px-3 py-1 text-base transition-colors focus-visible:ring-3 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50", className as string)} {...restProps} />
