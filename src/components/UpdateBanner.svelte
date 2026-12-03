<script lang="ts">
  import { CHECK_EVERY_MS, fetchRemoteBuildId, isNewBuild } from '../lib/updateCheck';
  import { Button } from '$lib/components/ui/button';
  import Notice from './Notice.svelte';

  // Kun i den udgivne, almindelige build (ikke dev, test eller Artifact – værten opdaterer selv Artifact'en).
  const enabled = !import.meta.env.DEV && import.meta.env.MODE === 'production';
  let newId = $state<string | null>(null);
  let dismissedFor = $state<string | null>(null);

  async function check() {
    if (!enabled || document.visibilityState === 'hidden') return;
    const id = await fetchRemoteBuildId(import.meta.env.BASE_URL);
    if (id && isNewBuild({ build_id: id }, __BUILD_ID__)) newId = id;
  }

  $effect(() => {
    if (!enabled) return;
    const first = setTimeout(check, 10_000);
    const timer = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  });
</script>

{#if newId && newId !== dismissedFor}
  <Notice tone="info" role="status" class="rounded-none border-x-0 border-t-0" ondismiss={() => (dismissedFor = newId)}>
    <span class="mr-3">Der findes en ny version af Elbil-guiden.</span>
    <Button size="sm" onclick={() => location.reload()}>Genindlæs</Button>
  </Notice>
{/if}
