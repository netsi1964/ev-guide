<script lang="ts">
  import { catalog } from '../lib/state.svelte';
  import * as Card from '$lib/components/ui/card';
  import { Button } from '$lib/components/ui/button';
  import Notice from '../components/Notice.svelte';
  const icons: Record<string, string> = { 'uden-egen-lader': '🔌', 'familie-bagsaede': '👨‍👩‍👧', hundebur: '🐕', 'langtur-campingvogn': '🏕️' };
</script>

<section class="grid gap-4 py-6">
  <h1 class="text-4xl">Find den rigtige elbil til din hverdag</h1>
  <Notice>{catalog.coverage.brands_missing_note} <a href="/about">Se dækning og kilder</a></Notice>
  <p class="text-lg text-muted-foreground">Vælg ud fra din kørsel, din opladning og din økonomi. Alle anbefalinger kan efterprøves med kilder og antagelser.</p>
  <div class="flex flex-wrap gap-3">
    <Button size="lg" href="/find">Find min bil</Button>
    <Button size="lg" variant="outline" href="/explore">Udforsk biler</Button>
  </div>
</section>

<h2>Inspiration</h2>
<div class="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
  {#each catalog.inspirations as i}
    <a href="/inspiration?i={i.inspiration_id}" class="group rounded-xl text-inherit no-underline hover:no-underline">
      <Card.Root class="h-full transition-shadow group-hover:ring-primary/40 group-hover:shadow-md">
        <Card.Header>
          <div class="text-3xl leading-none" aria-hidden="true">{icons[i.inspiration_id] ?? '🚗'}</div>
          <Card.Title>{i.title_da}</Card.Title>
          <Card.Description>{i.rationale_da}</Card.Description>
        </Card.Header>
      </Card.Root>
    </a>
  {/each}
</div>
<p class="mt-8 text-sm text-muted-foreground">Ingen konti, ingen sporing. Din profil og økonomi gemmes kun på din egen enhed.</p>
