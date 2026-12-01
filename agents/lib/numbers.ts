// Mekanisk kontrol: står et tal faktisk på kildesiden? Tager højde for dansk og engelsk talformat og
// de omregninger, prompten tillader (Wh/km → kWh/100 km, pris + levering).

/** De måder, et tal kan stå skrevet på en side. */
export function numberForms(n: number): string[] {
  const forms = new Set<string>();
  if (Number.isInteger(n)) {
    forms.add(String(n));
    if (n >= 1000) {
      const groups = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '|');
      for (const sep of ['.', ' ', ',', ' ', ' ']) forms.add(groups.replaceAll('|', sep));
    }
  } else {
    const s = String(n);
    forms.add(s);
    forms.add(s.replace('.', ','));
  }
  return [...forms];
}

/** Normaliserer mellemrumstegn, så «304 990» og «304 990» matcher ens. */
export function normalizeText(t: string): string {
  return t.replace(/[   ]/g, ' ');
}

/** Står tallet på siden som et selvstændigt tal (ikke som en del af et større tal)? */
export function textHasNumber(text: string, n: number): boolean {
  const t = normalizeText(text);
  return numberForms(n).some((f) => {
    const esc = normalizeText(f).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\d.,])${esc}(?![\\d]|[.,]\\d)`).test(t);
  });
}

/**
 * Hvad der skal findes på siden: en liste af grupper, hvor mindst ét tal i hver gruppe skal stå der.
 * Tilbud: prisen eller prisen inkl. levering. Observation: hver grænse (value, value_max) – forbrug også som Wh/km.
 */
export function requiredNumbers(kind: 'offer' | 'observation', item: any): number[][] {
  if (kind === 'offer') {
    const p = item.price_dkk as number;
    return [item.delivery_dkk ? [p, p + item.delivery_dkk] : [p]];
  }
  return [item.value, item.value_max]
    .filter((v) => typeof v === 'number')
    .map((v: number) => (item.facet_id?.startsWith('consumption') && !Number.isInteger(v) ? [v, Math.round(v * 10)] : [v]));
}

export function supportedBy(text: string, groups: number[][]): boolean {
  return groups.every((g) => g.some((n) => textHasNumber(text, n)));
}
