<script lang="ts">
  import { router } from './lib/router.svelte';
  import { app, catalog, idx } from './lib/state.svelte';
  import { variantName } from './lib/catalog';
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

<a class="skip" href="#main">Spring til indhold</a>
{#if catalog.demo}
  <div class="banner" role="note">
    <strong>Demodata:</strong> kataloget indeholder kun fiktive eksempelbiler til prototypen. Tal er ikke verificerede og må ikke bruges til købsbeslutninger.
  </div>
{/if}
<header class="top">
  <nav aria-label="Hovedmenu">
    <a class="logo" href="/">⚡ Elbil-guiden</a>
    {#each links as [href, label]}
      <a class="navlink" {href} aria-current={router.path === href ? 'page' : undefined}>{label}</a>
    {/each}
  </nav>
</header>
<main id="main" tabindex="-1">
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
  <aside class="tray" aria-label="Sammenligningsbakke">
    <strong>Sammenlign ({app.compare.length}/3):</strong>
    {#each app.compare as id}
      <span class="badge">
        {idx.variant(id) ? variantName(idx.variant(id)!) : id}
        <button class="btn small" style="min-height:24px;padding:0 .4rem;border:0" aria-label="Fjern {id} fra sammenligning" onclick={() => app.toggleCompare(id)}>✕</button>
      </span>
    {/each}
    <a class="btn primary small" href="/compare?ids={app.compare.join(',')}">Åbn sammenligning</a>
  </aside>
{/if}
