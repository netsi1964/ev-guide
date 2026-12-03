// «Ny version?»-tjek for den statiske udgave (GitHub Pages). Hver build skriver build.json med sit id; en fane, der har
// været åben siden før et nyt push, kører stadig den gamle kode og sammenligner derfor sit eget id med serverens.
export const CHECK_EVERY_MS = 5 * 60 * 1000;

/** True, når serverens build.json har et andet (ikke-tomt) id end det, appen kører. */
export function isNewBuild(remote: unknown, running: string): boolean {
  const id = (remote as { build_id?: unknown } | null)?.build_id;
  return typeof id === 'string' && id.length > 0 && id !== running;
}

/** Henter build-id fra serveren uden cache. Giver null ved netværksfejl, så en offline fane ikke melder noget. */
export async function fetchRemoteBuildId(baseUrl: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await fetchFn(`${baseUrl}build.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const id = (await res.json())?.build_id;
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}
