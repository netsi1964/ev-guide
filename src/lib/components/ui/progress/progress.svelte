<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Progress as ProgressPrimitive, ProgressIndicator, ProgressTrack } from "@ui-sdk/svelte/progress";
	import { cn } from "$lib/utils.js";

	let { class: className, ...restProps }: Omit<ComponentProps<typeof ProgressPrimitive>, "children"> = $props();
</script>

<ProgressPrimitive class={cn("w-full", className as string)} {...restProps}>
	<ProgressTrack class="bg-muted relative h-2 w-full overflow-hidden rounded-full">
		<ProgressIndicator class="bg-primary h-full transition-[width]" />
	</ProgressTrack>
</ProgressPrimitive>
