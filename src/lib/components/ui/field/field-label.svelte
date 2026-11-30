<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { FieldLabel } from "@ui-sdk/svelte/field";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: ComponentProps<typeof FieldLabel> = $props();
</script>

<FieldLabel class={cn("text-sm leading-snug font-medium w-fit data-disabled:opacity-50", className as string)} {...restProps} />
