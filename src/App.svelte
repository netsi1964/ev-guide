<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import Zap from '@lucide/svelte/icons/zap';
  import { router } from './lib/router.svelte';
  import { app, catalog, idx } from './lib/state.svelte';
  import { variantName } from './lib/catalog';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { cn } from '$lib/utils';
  import Notice from './components/Notice.svelte';
  import Disclaimer from './components/Disclaimer.svelte';
  import Home from './routes/Home.svelte';
  import Find from './routes/Find.svelte';
  import Explore from './routes/Explore.svelte';
  import Inspiration from './routes/Inspiration.svelte';
  import VariantPage from './routes/VariantPage.svelte';
  import Compare from './routes/Compare.svelte';
  import About from './routes/About.svelte';

  const links = [
    ['/find', 'Find min bil'],
    ['/explore', 'Udforsk biler'],
    ['/inspiration', 'Inspiration'],
    ['/compare', 'Sammenlign'],
    ['/about', 'Dækning og kilder'],
  ];
  const variantId = $derived(router.path.startsWith('/variant/') ? decodeURIComponent(router.path.slice(9)) : null);
</script>

<a class="sr-only z-50 rounded-md bg-card p-2 shadow focus:not-sr-only focus:absolute focus:top-2 focus:left-2" href="#main"
  >Spring til indhold</a
>
{#if catalog.demo}
  <Notice title="Demodata" class="rounded-none border-x-0 border-t-0">
    Kataloget indeholder kun fiktive eksempelbiler til prototypen. Tal er ikke verificerede og må ikke bruges til købsbeslutninger.
  </Notice>
{/if}
<header class="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
  <nav
    aria-label="Hovedmenu"
    class="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 whitespace-nowrap md:flex-wrap md:overflow-visible"
  >
    <a href="/" class="mr-auto flex items-center gap-1.5 pr-3 font-bold text-foreground no-underline hover:no-underline">
      <Zap class="size-5 fill-primary text-primary" aria-hidden="true" /> Elbil-guiden
    </a>
    {#each links as [href, label]}
      <a
        {href}
        aria-current={router.path === href ? 'page' : undefined}
        class={cn(
          'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground no-underline hover:bg-muted hover:text-foreground hover:no-underline',
          router.path === href && 'bg-secondary text-secondary-foreground'
        )}>{label}</a
      >
    {/each}
  </nav>
</header>
<main id="main" tabindex="-1" class="mx-auto max-w-6xl p-4 pb-28 outline-none">
  {#if router.path === '/'}<Home />
  {:else if router.path === '/find'}<Find />
  {:else if router.path === '/explore'}<Explore />
  {:else if router.path === '/inspiration'}<Inspiration />
  {:else if variantId}<VariantPage id={variantId} />
  {:else if router.path === '/compare'}<Compare />
  {:else if router.path === '/about'}<About />
  {:else}
    <h1>Siden findes ikke</h1>
    <p><a href="/">Gå til forsiden</a></p>
  {/if}
</main>
{#if app.compare.length && router.path !== '/compare'}
  <aside
    class="fixed inset-x-0 bottom-0 z-30 border-t-2 border-primary bg-card/95 shadow-lg backdrop-blur"
    aria-label="Sammenligningsbakke"
  >
    <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
      <strong class="text-sm">Sammenlign ({app.compare.length}/3):</strong>
      {#each app.compare as id}
        {@const name = idx.variant(id) ? variantName(idx.variant(id)!) : id}
        <Badge variant="secondary" class="h-auto gap-1 py-0.5 pr-0.5 text-sm">
          {name}
          <Button variant="ghost" size="icon-xs" aria-label="Fjern {name} fra sammenligning" onclick={() => app.toggleCompare(id)}><X /></Button>
        </Badge>
      {/each}
      <Button size="sm" class="ml-auto" href="/compare?ids={app.compare.join(',')}">Åbn sammenligning</Button>
    </div>
  </aside>
{/if}
<Disclaimer />
