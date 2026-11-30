<script lang="ts">
  import type { Snippet } from 'svelte';
  import * as Field from '$lib/components/ui/field';
  import { cn } from '$lib/utils';

  // Field forbinder selv label og hjælpetekst med kontrollen (en UI SDK-kontrol inde i feltet).
  let { id, label, hint, class: cls = '', children }: { id: string; label: string; hint?: string; class?: string; children: Snippet } = $props();
</script>

<Field.Field class={cn('my-4 max-w-md', cls)}>
  <Field.Label>{label}</Field.Label>
  {@render children()}
  {#if hint}<Field.Description>{hint}</Field.Description>{/if}
</Field.Field>
