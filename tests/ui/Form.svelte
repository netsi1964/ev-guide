<script lang="ts">
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Combobox } from '$lib/components/ui/combobox';
  import { Label } from '$lib/components/ui/label';
  import { NumberInput } from '$lib/components/ui/number-input';
  import * as RadioGroup from '$lib/components/ui/radio-group';
  import { Select } from '$lib/components/ui/select';
  import { Slider } from '$lib/components/ui/slider';
  import FormField from '../../src/components/FormField.svelte';

  interface Props {
    values: { km: number | null; fuel: 'petrol' | 'ev'; diff: boolean; mode: string | null; share: number; picked: string[] };
  }
  let { values = $bindable() }: Props = $props();
</script>

<FormField id="km" label="Km pr. år" hint="Fx 15.000"><NumberInput id="km" min={0} bind:value={values.km} /></FormField>
<FormField id="fuel" label="Drivmiddel">
  <Select id="fuel" bind:value={values.fuel} items={[{ value: 'petrol', label: 'Benzin' }, { value: 'ev', label: 'Elbil' }]} />
</FormField>
<div><Checkbox id="diff" bind:checked={values.diff} /><Label for="diff">Vis kun forskelle</Label></div>
<RadioGroup.Root bind:value={values.mode} aria-label="Kørselsmetode">
  <div><RadioGroup.Item value="direct" id="mode-direct" /><Label for="mode-direct">Indtast km</Label></div>
  <div><RadioGroup.Item value="week" id="mode-week" /><Label for="mode-week">Beregn ud fra uge</Label></div>
</RadioGroup.Root>
<Slider bind:value={values.share} min={0} max={1} step={0.05} thumbLabel="Andel motorvej" />
<Label for="add">Tilføj variant</Label>
<Combobox id="add" items={[{ value: 'a', label: 'Kia EV3' }, { value: 'b', label: 'Škoda Elroq' }]} onPick={(v) => values.picked.push(v)} />
