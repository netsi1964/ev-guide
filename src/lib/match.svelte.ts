// Brugerens krav og ønsker (fra Find min bil) og hvilke biler der opfylder dem – delt af forside, Udforsk og bilkort.
// Værdier for hele modellen tæller med (som niveauet «Godtag værdier for hele modellen» i Udforsk).
import { app, idx, today } from './state.svelte';
import { deriveWishes } from './profile';
import { recommend } from './recommend';
import type { Profile } from './types';

class Match {
  private profile = $derived($state.snapshot(app.profile) as Profile);
  wishes = $derived(deriveWishes(this.profile));
  /** Har brugeren beskrevet et behov (krav eller ønsker)? */
  hasProfile = $derived(this.wishes.hard.length + this.wishes.prefs.length > 0);
  private rec = $derived(this.wishes.hard.length ? recommend(idx, this.profile, today, false, { modelLevel: true }) : null);
  /** Antal biler, der opfylder alle krav. */
  count = $derived(this.rec?.eligible.length ?? 0);

  /** Hvor mange af kravene en variant opfylder, ikke opfylder og ikke kan afgøres for. */
  hardFit(id: string) {
    const v = this.wishes.hard.map((w) => idx.evaluate(id, w, today, { modelLevel: true }).verdict);
    return { total: v.length, fail: v.filter((x) => x === 'fail').length, unknown: v.filter((x) => x === 'unknown').length };
  }
}

export const match = new Match();
