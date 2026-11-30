<script lang="ts">
	import CheckIcon from "@lucide/svelte/icons/check";
	import MinusIcon from "@lucide/svelte/icons/minus";
	import type { ComponentProps } from "svelte";
	import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/svelte/checkbox";
	import { cn } from "$lib/utils.js";

	interface Props extends Omit<ComponentProps<typeof CheckboxPrimitive>, "checked" | "onCheckedChange" | "children"> {
		checked?: boolean;
		onCheckedChange?: (checked: boolean) => void;
	}

	let { checked = $bindable(false), onCheckedChange, class: className, ...restProps }: Props = $props();
</script>

<CheckboxPrimitive
	class={cn(
		"border-input data-checked:bg-primary data-checked:text-primary-foreground data-checked:border-primary data-indeterminate:bg-primary data-indeterminate:text-primary-foreground focus-visible:border-ring focus-visible:ring-ring/50 flex size-5 items-center justify-center rounded-[4px] border bg-card transition-colors focus-visible:ring-3 peer relative shrink-0 outline-none after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50",
		className as string
	)}
	bind:checked={() => checked, (c) => {
		checked = c === true;
		onCheckedChange?.(checked);
	}}
	{...restProps}
>
	<CheckboxIndicator class="grid place-content-center text-current [&>svg]:size-3.5">
		{#snippet children(state)}
			{#if state.indeterminate}<MinusIcon aria-hidden="true" />{:else}<CheckIcon aria-hidden="true" />{/if}
		{/snippet}
	</CheckboxIndicator>
</CheckboxPrimitive>
