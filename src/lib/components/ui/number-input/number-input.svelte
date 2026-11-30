<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { NumberInput as NumberInputPrimitive, NumberInputControl, NumberInputGroup } from "@ui-sdk/svelte/number-input";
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
		...restProps
	}: Props = $props();
</script>

<NumberInputPrimitive bind:value={() => value ?? null, (v) => ((value = v), onValueChange?.(v))} locale="da-DK" {...restProps}>
	<NumberInputGroup class="w-full">
		<NumberInputControl
			{id}
			{placeholder}
			{inputmode}
			aria-describedby={describedBy}
			aria-label={ariaLabel}
			class={cn("border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 aria-invalid:border-destructive h-11 rounded-lg border bg-card px-3 py-1 text-base transition-colors focus-visible:ring-3 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 tabular-nums", className)}
		/>
	</NumberInputGroup>
</NumberInputPrimitive>
