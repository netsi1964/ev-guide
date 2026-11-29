<script lang="ts">
  import type { Observation } from '../lib/types';
  import { EVIDENCE_LABEL } from '../lib/catalog';
  let { obs }: { obs: Observation } = $props();
  const icon = { factory: '🏭', independent: '🔬', estimate: '≈', demo: '⚠' } as const;
</script>

<span class="badge" class:demo={obs.evidence_kind === 'demo'} title="Kilde {obs.source_id}, kontrolleret {obs.checked_at.slice(0, 10)}">
  <span aria-hidden="true">{icon[obs.evidence_kind]}</span> {EVIDENCE_LABEL[obs.evidence_kind]}
</span>
