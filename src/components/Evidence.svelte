<script lang="ts">
  import type { Observation } from '../lib/types';
  import { EVIDENCE_LABEL } from '../lib/catalog';
  import { Badge } from '$lib/components/ui/badge';
  import { cn } from '$lib/utils';
  let { obs }: { obs: Observation } = $props();
  const icon = { factory: '🏭', independent: '🔬', estimate: '≈', demo: '⚠' } as const;
</script>

<Badge
  variant="secondary"
  class={cn(obs.evidence_kind === 'demo' && 'bg-warning-bg text-warning border-warning-border')}
  title="Kilde {obs.source_id}, kontrolleret {obs.checked_at.slice(0, 10)}"
>
  <span aria-hidden="true">{icon[obs.evidence_kind]}</span> {EVIDENCE_LABEL[obs.evidence_kind]}
</Badge>
