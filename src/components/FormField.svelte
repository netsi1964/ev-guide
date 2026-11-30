<script lang="ts">
  import type { Snippet } from 'svelte';
  import * as Field from '$lib/components/ui/field';
  import { cn } from '$lib/utils';

  /** Label + kontrol + valgfri hjælpetekst. `id` skal matche kontrollens id; hjælpeteksten får id `${id}-hint`. */
  let { id, label, hint, class: cls = '', children }: { id: string; label: string; hint?: string; class?: string; children: Snippet } = $props();
</script>

<Field.Field class={cn('my-4 max-w-md', cls)}>
  <Field.Label for={id}>{label}</Field.Label>
  {@render children()}
  {#if hint}<Field.Description id="{id}-hint">{hint}</Field.Description>{/if}
</Field.Field>
