<script lang="ts">
  import changelog from '../../CHANGELOG.md?raw';
  import * as Card from '$lib/components/ui/card';
  import { Badge } from '$lib/components/ui/badge';
  import { catalog } from '../lib/state.svelte';
  import { parseChangelog } from '../lib/changelog';

  // Hele ændringsloggen, nyeste først. Data har sin egen version (katalogversionen), som ikke står her.
  const releases = parseChangelog(changelog);
  const date = (d: string) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
</script>

<div class="mx-auto max-w-3xl">
  <h1>Versionshistorik</h1>
  <p class="text-muted-foreground">
    Du bruger version <strong class="text-foreground">{__APP_VERSION__}</strong>. Appen følger semantisk versionering: nyt hovednummer ved større ændringer i, hvordan appen virker, nyt mellemnummer ved nye funktioner og nyt sidste nummer ved rettelser. Data har sin egen version, katalog {catalog.catalog_version.slice(0, 7)} fra {catalog.generated_at.slice(0, 10)}, som skifter, hver gang data opdateres.
  </p>

  <ol class="m-0 grid list-none gap-4 p-0">
    {#each releases as r (r.title)}
      <li>
        <Card.Root>
          <Card.Header>
            <Card.Title class="flex flex-wrap items-center gap-2">
              <span>Version {r.version}</span>
              {#if r.version === __APP_VERSION__}<Badge>Din version</Badge>{/if}
            </Card.Title>
            {#if r.date}<Card.Description><time datetime={r.date}>{date(r.date)}</time></Card.Description>{/if}
          </Card.Header>
          <Card.Content>
            {#if r.intro}<p class="mt-0">{r.intro}</p>{/if}
            {#if r.items.length}
              <ul class="m-0 grid gap-2 pl-5">
                {#each r.items as it}
                  <li class="leading-6">{#if it.label}<strong>{it.label}:</strong>{' '}{/if}{it.text}</li>
                {/each}
              </ul>
            {/if}
          </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ol>
</div>
