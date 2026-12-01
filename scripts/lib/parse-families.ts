// Tolker svar fra indsamlingsprompten: et JSON-array af familier, ét familieobjekt, {families: [...]}
// eller flere objekter sat efter hinanden (som når svar kopieres sammen). Kodeblok-hegn ignoreres.
export function parseFamilies(text: string): any[] {
  const t = text.replace(/```(json)?/g, '').trim();
  try {
    const v = JSON.parse(t);
    return Array.isArray(v) ? v : Array.isArray(v.families) ? v.families : [v];
  } catch {
    const out: any[] = [];
    let depth = 0, start = -1, inStr = false, esc = false, arrStart = -1;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '[' && depth === 0 && arrStart < 0) arrStart = i;
      else if (ch === '{') { if (depth++ === 0) start = i; }
      else if (ch === '}' && --depth === 0) {
        try { out.push(JSON.parse(t.slice(start, i + 1))); } catch { /* ufuldstændigt objekt springes over */ }
      }
    }
    return out.flatMap((v) => (Array.isArray(v.families) ? v.families : [v])).filter((v) => v && typeof v.family === 'string');
  }
}
