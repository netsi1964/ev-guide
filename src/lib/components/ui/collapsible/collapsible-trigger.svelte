<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { CollapsibleTrigger } from "@ui-sdk/svelte/collapsible";

	let props: ComponentProps<typeof CollapsibleTrigger> = $props();
</script>

<CollapsibleTrigger {...props} />
