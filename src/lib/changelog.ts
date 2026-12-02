// Læser CHANGELOG.md (bundtet som tekst) til versioner med dato, indledning og punkter.
// Bruges af «Nyt i version»-boksen (nyeste version) og siden Versionshistorik (alle versioner).

export interface ReleaseItem {
  /** Fed tekst før kolon, fx «Rettelse». Tom, hvis punktet ikke har en etiket. */
  label: string;
  text: string;
}
export interface Release {
  version: string;
  date: string;
  title: string;
  intro: string;
  items: ReleaseItem[];
}

const plain = (s: string) => s.replace(/`/g, '').replace(/\*\*/g, '').replace(/\[(.+?)\]\(.+?\)/g, '$1');

export function parseChangelog(md: string): Release[] {
  return md
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [head, ...lines] = part.split('\n');
      const title = head.trim();
      const m = title.match(/^(\S+)\s*[–-]\s*(\d{4}-\d{2}-\d{2})/);
      const items = lines
        .filter((l) => l.startsWith('- '))
        .map((l) => {
          const t = l.slice(2).replace(/`/g, '');
          const lm = t.match(/^\*\*(.+?)\*\*:?\s*(.*)$/);
          return lm ? { label: plain(lm[1]).replace(/:$/, ''), text: plain(lm[2]) } : { label: '', text: plain(t) };
        });
      const intro = lines
        .filter((l) => l.trim() && !l.startsWith('- ') && !l.startsWith('#'))
        .map((l) => plain(l.trim()))
        .join(' ');
      return { version: m?.[1] ?? title, date: m?.[2] ?? '', title, intro, items };
    });
}
