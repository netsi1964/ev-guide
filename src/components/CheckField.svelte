<script lang="ts">
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Label } from '$lib/components/ui/label';

  /** Afkrydsningsfelt med label. Brug bind:checked eller onCheckedChange. */
  let {
    id,
    label,
    checked = $bindable(false),
    onCheckedChange,
  }: { id: string; label: string; checked?: boolean; onCheckedChange?: (c: boolean) => void } = $props();
</script>

<div class="my-3 flex min-h-11 items-center gap-3">
  <Checkbox {id} bind:checked {onCheckedChange} />
  <Label for={id} class="leading-snug">{label}</Label>
</div>
