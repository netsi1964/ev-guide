<script lang="ts">
  import Factory from '@lucide/svelte/icons/factory';
  import Microscope from '@lucide/svelte/icons/microscope';
  import Calculator from '@lucide/svelte/icons/calculator';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { Badge, type BadgeVariant } from '$lib/components/ui/badge';
  import { EVIDENCE_LABEL } from '../lib/catalog';
  import type { Observation } from '../lib/types';

  let { obs, kind }: { obs?: Observation; kind?: Observation['evidence_kind'] } = $props();
  const k = $derived(obs?.evidence_kind ?? kind ?? 'factory');
  const icon = { factory: Factory, independent: Microscope, estimate: Calculator, demo: TriangleAlert } as const;
  const variant: Record<Observation['evidence_kind'], BadgeVariant> = { factory: 'outline', independent: 'teal', estimate: 'info', demo: 'warning' };
  const Icon = $derived(icon[k]);
</script>

<Badge variant={variant[k]} title={obs ? `Kilde ${obs.source_id}, kontrolleret ${obs.checked_at.slice(0, 10)}` : undefined}>
  <Icon aria-hidden="true" />
  {EVIDENCE_LABEL[k]}
</Badge>
