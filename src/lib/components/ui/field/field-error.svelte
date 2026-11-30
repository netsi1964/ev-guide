<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { FieldError } from "@ui-sdk/svelte/field";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: ComponentProps<typeof FieldError> = $props();
</script>

<FieldError class={cn("text-destructive text-sm", className as string)} {...restProps} />
