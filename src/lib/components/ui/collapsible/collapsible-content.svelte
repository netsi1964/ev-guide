<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { CollapsiblePanel } from "@ui-sdk/svelte/collapsible";

	let props: ComponentProps<typeof CollapsiblePanel> = $props();
</script>

<CollapsiblePanel {...props} />
