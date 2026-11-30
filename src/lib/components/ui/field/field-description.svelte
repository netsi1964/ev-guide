<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { FieldDescription } from "@ui-sdk/svelte/field";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: ComponentProps<typeof FieldDescription> = $props();
</script>

<FieldDescription class={cn("text-muted-foreground text-sm leading-normal", className as string)} {...restProps} />
