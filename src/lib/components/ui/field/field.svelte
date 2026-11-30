<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Field } from "@ui-sdk/svelte/field";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: ComponentProps<typeof Field> = $props();
</script>

<Field class={cn("gap-2 flex w-full flex-col", className as string)} {...restProps} />
