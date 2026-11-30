<script lang="ts">
	import { Radio, RadioIndicator } from "@ui-sdk/svelte/radio";
	import { cn } from "$lib/utils.js";

	interface Props {
		value: string;
		id?: string;
		disabled?: boolean;
		class?: string;
	}

	let { class: className, ...restProps }: Props = $props();
</script>

<Radio
	class={cn(
		"border-input data-checked:border-primary focus-visible:border-ring focus-visible:ring-ring/50 relative flex size-5 shrink-0 items-center justify-center rounded-full border bg-card outline-none focus-visible:ring-3 after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50 peer",
		className
	)}
	{...restProps}
>
	<RadioIndicator class="bg-primary size-2.5 rounded-full" />
</Radio>
