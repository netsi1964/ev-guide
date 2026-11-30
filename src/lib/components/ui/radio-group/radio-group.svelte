<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { RadioGroup as RadioGroupPrimitive } from "@ui-sdk/svelte/radio";
	import { cn } from "$lib/utils.js";

	let { value = $bindable(null), class: className, ...restProps }: ComponentProps<typeof RadioGroupPrimitive> = $props();
</script>

<RadioGroupPrimitive bind:value class={cn("grid w-full gap-2", className as string)} {...restProps} />
