<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import Zap from '@lucide/svelte/icons/zap';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Moon from '@lucide/svelte/icons/moon';
  import Sun from '@lucide/svelte/icons/sun';
  import MenuIcon from '@lucide/svelte/icons/menu';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/svelte/menu';
  import { router } from './lib/router.svelte';
  import { app, catalog, idx } from './lib/state.svelte';
  import { theme } from './lib/theme.svelte';
  import { variantName } from './lib/catalog';
  import { Button, buttonVariants } from '$lib/components/ui/button';
  import { cn } from '$lib/utils';
  import Notice from './components/Notice.svelte';
  import Disclaimer from './components/Disclaimer.svelte';
  import WhatsNew from './components/WhatsNew.svelte';
  import SharedProfileBanner from './components/SharedProfileBanner.svelte';
  import UpdateBanner from './components/UpdateBanner.svelte';
  import BuyMeCoffee from './components/BuyMeCoffee.svelte';
  import Home from './routes/Home.svelte';
  import Find from './routes/Find.svelte';
  import Explore from './routes/Explore.svelte';
  import Inspiration from './routes/Inspiration.svelte';
  import VariantPage from './routes/VariantPage.svelte';
  import Compare from './routes/Compare.svelte';
  import About from './routes/About.svelte';
  import AddData from './routes/AddData.svelte';
  import Versions from './routes/Versions.svelte';

  let whatsNew = $state(false);
  let trayHeight = $state(0);
  const links = [
    ['/find', 'Find min bil'],
    ['/explore', 'Udforsk biler'],
    ['/inspiration', 'Inspiration'],
    ['/compare', 'Sammenlign'],
    ['/about', 'Dækning og kilder'],
    ['/data', 'Tilføj data'],
  ];
  const variantId = $derived(router.path.startsWith('/variant/') ? decodeURIComponent(router.path.slice(9)) : null);
  const short = (s: string) => (s.length > 28 ? s.slice(0, 26).trimEnd() + '…' : s);
</script>

<a class="sr-only z-50 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2" href="#main">Spring til indhold</a>
{#if catalog.demo}
  <Notice title="Demodata" class="rounded-none border-x-0 border-t-0">
    Kataloget indeholder kun fiktive eksempelbiler til prototypen. Tal er ikke verificerede og må ikke bruges til købsbeslutninger.
  </Notice>
{/if}

<div class="flex min-h-dvh flex-col">
  <UpdateBanner />
  <SharedProfileBanner />
  <header class="sticky top-0 z-40 border-b bg-card">
    <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 lg:px-8">
      <div class="flex items-center gap-1">
        <nav aria-label="Historik" class="flex items-center">
          <Button variant="ghost" size="icon" disabled={!router.canBack} onclick={() => router.back()} aria-label="Tilbage" title="Tilbage"><ChevronLeft /></Button>
          <Button variant="ghost" size="icon" disabled={!router.canForward} onclick={() => router.forward()} aria-label="Frem" title="Frem"><ChevronRight /></Button>
        </nav>
        <a href="/" class="inline-flex min-h-11 items-center gap-2 pr-2 text-foreground no-underline">
          <span class="flex size-9 items-center justify-center rounded-sm bg-primary text-primary-foreground"><Zap class="size-5" aria-hidden="true" /></span>
          <span class="text-xl font-semibold whitespace-nowrap max-sm:sr-only">Elbil-guiden</span>
        </a>
      </div>
      <nav aria-label="Hovedmenu" class="hidden items-center gap-1 lg:flex">
        {#each links as [href, label]}
          <a
            {href}
            aria-current={router.path === href ? 'page' : undefined}
            class={cn(
              'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold whitespace-nowrap text-foreground no-underline hover:bg-surface-low xl:px-4',
              router.path === href && 'bg-surface-low text-primary'
            )}>{label}</a
          >
        {/each}
      </nav>
      <div class="flex items-center gap-2">
        <Button variant="outline" class="max-xl:size-11 max-xl:px-0" onclick={() => theme.toggle()} aria-label={theme.current === 'dark' ? 'Lyst tema' : 'Mørkt tema'}>
          {#if theme.current === 'dark'}<Sun aria-hidden="true" />{:else}<Moon aria-hidden="true" />{/if}
          <span class="max-xl:hidden">{theme.current === 'dark' ? 'Lyst tema' : 'Mørkt tema'}</span>
        </Button>
        <Menu>
          <MenuTrigger class={cn(buttonVariants({ variant: 'outline' }), 'gap-2 px-3 lg:hidden')}>
            <MenuIcon aria-hidden="true" /> Menu
          </MenuTrigger>
          <MenuContent side="bottom" align="end" sideOffset={6} class="z-50 min-w-56 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg shadow-foreground/5">
            {#each links as [href, label] (href)}
              <MenuItem class="flex min-h-11 items-center rounded-md px-3 text-sm font-semibold outline-none data-highlighted:bg-surface-low">
                {#snippet render({ props })}
                  <a {...props} {href} aria-current={router.path === href ? 'page' : undefined} class={cn(props.class as string, 'text-foreground no-underline', router.path === href && 'text-primary')}>{label}</a>
                {/snippet}
              </MenuItem>
            {/each}
          </MenuContent>
        </Menu>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1" class="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-32 outline-none lg:px-8 lg:pt-8">
    {#if router.path === '/'}<Home />
    {:else if router.path === '/find'}<Find />
    {:else if router.path === '/explore'}<Explore />
    {:else if router.path === '/inspiration'}<Inspiration />
    {:else if variantId}<VariantPage id={variantId} />
    {:else if router.path === '/compare'}<Compare />
    {:else if router.path === '/about'}<About />
    {:else if router.path === '/data'}<AddData />
    {:else if router.path === '/versioner'}<Versions />
    {:else}
      <h1>Siden findes ikke</h1>
      <p>Adressen findes ikke i Elbil-guiden.</p>
      <Button href="/">Gå til forsiden</Button>
    {/if}
  </main>

  <footer class="border-t bg-surface-low">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground lg:px-8">
      <p class="m-0 flex items-start gap-2"><ShieldCheck class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> Ingen konti, ingen sporing. Din profil og økonomi gemmes kun på din egen enhed.</p>
      <p class="m-0 text-xs"><span class="font-semibold">Ingen betalte placeringer</span> · <button type="button" class="cursor-pointer border-0 bg-transparent p-0 text-xs text-primary underline" onclick={() => (whatsNew = true)}>Version {__APP_VERSION__}</button> (<a href="/versioner" class="text-xs">historik</a>) · data opdateret {catalog.generated_at.slice(0, 10)} ({catalog.variants.length} varianter, katalog {catalog.catalog_version.slice(0, 7)})</p>
    </div>
  </footer>
  <!-- Plads til sammenligningsbakken, så den ikke dækker bunden af siden. -->
  {#if app.compare.length && router.path !== '/compare'}<div aria-hidden="true" style:height="{trayHeight}px"></div>{/if}
</div>

{#if app.compare.length && router.path !== '/compare'}
  <aside bind:clientHeight={trayHeight} class="fixed inset-x-0 bottom-0 z-30 border-t bg-card shadow-[0_-4px_16px] shadow-foreground/5" aria-label="Sammenligningsbakke">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 lg:px-8">
      <strong class="text-sm">Sammenlign ({app.compare.length}/3):</strong>
      <ul class="m-0 flex list-none flex-wrap gap-2 p-0 max-sm:order-last max-sm:basis-full">
        {#each app.compare as id (id)}
          {@const name = idx.variant(id) ? variantName(idx.variant(id)!) : id}
          <li class="inline-flex h-8 items-center gap-1 rounded-full bg-secondary pr-1 pl-3 text-xs font-semibold text-secondary-foreground" title={name}>
            {short(name)}
            <Button variant="ghost" size="icon-xs" class="rounded-full text-current" aria-label="Fjern {name} fra sammenligning" onclick={() => app.toggleCompare(id)}><X /></Button>
          </li>
        {/each}
      </ul>
      <Button class="ml-auto" href="/compare?ids={app.compare.join(',')}">Åbn sammenligning</Button>
      <BuyMeCoffee />
    </div>
  </aside>
{:else}
  <!-- Uden sammenligningsbakke står kaffeknappen fast nederst til højre. -->
  <BuyMeCoffee class="fixed right-4 bottom-4 z-30 lg:right-8" />
{/if}
<Disclaimer />
<WhatsNew bind:open={whatsNew} />
