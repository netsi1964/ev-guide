<script lang="ts">
  import Info from '@lucide/svelte/icons/info';
  import { Badge } from '$lib/components/ui/badge';

  // Markerer en pris, der ikke kommer fra importøren (fx en prisportal, et bilmedie eller en fanside).
  let { publisher }: { publisher: string } = $props();
</script>

<Badge variant="warning" title="Prisen er fra {publisher}, ikke fra importørens egen prisliste. Kontrollér den hos forhandleren.">
  <Info class="size-3" aria-hidden="true" /> Uofficiel pris · {publisher}
</Badge>
