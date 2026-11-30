<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { Collapsible as CollapsiblePrimitive } from "@ui-sdk/svelte/collapsible";

	let { open = $bindable(false), ...restProps }: ComponentProps<typeof CollapsiblePrimitive> = $props();
</script>

<CollapsiblePrimitive bind:open {...restProps} />
