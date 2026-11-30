<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { NumberInput as NumberInputPrimitive, NumberInputControl, NumberInputDecrement, NumberInputGroup, NumberInputIncrement } from "@ui-sdk/svelte/number-input";
	import Minus from "@lucide/svelte/icons/minus";
	import Plus from "@lucide/svelte/icons/plus";
	import { cn } from "$lib/utils.js";

	type ControlProps = ComponentProps<typeof NumberInputControl>;
	interface Props extends Omit<ComponentProps<typeof NumberInputPrimitive>, "value" | "children"> {
		value?: number | null;
		onValueChange?: (value: number | null) => void;
		id?: string;
		placeholder?: string;
		inputmode?: ControlProps["inputmode"];
		"aria-describedby"?: string;
		"aria-label"?: string;
		class?: string;
		steppers?: boolean;
	}

	let {
		value = $bindable(null),
		onValueChange,
		id,
		placeholder,
		inputmode = "decimal",
		"aria-describedby": describedBy,
		"aria-label": ariaLabel,
		class: className,
		steppers = false,
		...restProps
	}: Props = $props();
</script>

<NumberInputPrimitive bind:value={() => value ?? null, (v) => ((value = v), onValueChange?.(v))} locale="da-DK" {...restProps}>
	<NumberInputGroup class={steppers ? "flex items-center gap-2" : "w-full"}>
		{#if steppers}
			<NumberInputDecrement aria-label="Mindre" class="flex size-11 shrink-0 items-center justify-center rounded-md border border-input bg-card hover:bg-surface-low data-disabled:opacity-50"><Minus class="size-4" aria-hidden="true" /></NumberInputDecrement>
		{/if}
		<NumberInputControl
			{id}
			{placeholder}
			{inputmode}
			aria-describedby={describedBy}
			aria-label={ariaLabel}
			class={cn("border-input focus-visible:border-ring focus-visible:ring-ring/30 aria-invalid:ring-destructive/20 aria-invalid:border-destructive h-11 rounded-md border bg-card px-3 py-1 text-base transition-colors focus-visible:ring-3 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 tabular-nums", steppers && "w-20 text-center font-mono", className)}
		/>
		{#if steppers}
			<NumberInputIncrement aria-label="Større" class="flex size-11 shrink-0 items-center justify-center rounded-md border border-input bg-card hover:bg-surface-low data-disabled:opacity-50"><Plus class="size-4" aria-hidden="true" /></NumberInputIncrement>
		{/if}
	</NumberInputGroup>
</NumberInputPrimitive>
