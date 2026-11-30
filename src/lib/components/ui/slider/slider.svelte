<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Slider as SliderPrimitive, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/svelte/slider";
	import { cn } from "$lib/utils.js";

	interface Props extends Omit<ComponentProps<typeof SliderPrimitive>, "value" | "children"> {
		value?: number;
		thumbLabel?: string;
	}

	let { value = $bindable(0), thumbLabel, class: className, ...restProps }: Props = $props();
</script>

<SliderPrimitive bind:value={() => value, (v) => (value = Array.isArray(v) ? v[0] : v)} class={cn("w-full data-disabled:opacity-50", className as string)} {...restProps}>
	<SliderControl class="flex h-8 w-full touch-none items-center select-none">
		<SliderTrack class="bg-muted relative h-1.5 w-full rounded-full">
			<SliderIndicator class="bg-primary h-full rounded-full" />
			<SliderThumb
				aria-label={thumbLabel}
				class="border-ring ring-ring/50 top-1/2 block size-5 -translate-y-1/2 rounded-full border bg-white transition-[box-shadow] hover:ring-3 has-[:focus-visible]:ring-3 data-dragging:ring-3"
			/>
		</SliderTrack>
	</SliderControl>
</SliderPrimitive>
