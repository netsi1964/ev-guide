// Minimal klientrouter.
// - Almindelig build: History API (host skal falde tilbage til index.html).
// - Artifact-build: ruten holdes i hukommelsen, fordi en Artifact kun deler et simpelt #navn med adresselinjen.
//   Hovedsiderne spejles som #find, #explore osv., så de kan bogmærkes; varianter og filtre gør ikke.
const MEMORY = import.meta.env.MODE === 'artifact';
const TOP = ['find', 'explore', 'inspiration', 'compare', 'about', 'data'];

function fromHash(): string {
  const h = location.hash.slice(1);
  return TOP.includes(h) ? '/' + h : '/';
}

class Router {
  path = $state(MEMORY ? fromHash() : location.pathname);
  search = $state(MEMORY ? '' : location.search);

  constructor() {
    if (MEMORY) {
      window.addEventListener('hashchange', () => {
        const p = fromHash();
        if (p !== this.path) this.set(p, '');
      });
    } else {
      window.addEventListener('popstate', () => this.set(location.pathname, location.search));
    }
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest('a');
      if (!a || a.target || a.hasAttribute('download') || a.getAttribute('href')?.startsWith('#')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      this.go(url.pathname + url.search);
    });
  }
  private set(path: string, search: string) {
    this.path = path;
    this.search = search;
    window.scrollTo(0, 0);
  }
  go(to: string) {
    const url = new URL(to, 'http://x');
    if (MEMORY) {
      const name = url.pathname.slice(1);
      try {
        if (TOP.includes(name)) location.hash = name;
        else if (url.pathname === '/' && location.hash) location.hash = '';
      } catch {
        /* nogle visninger tillader ikke at ændre adressen */
      }
    } else {
      history.pushState(null, '', to);
    }
    this.set(url.pathname, url.search);
    queueMicrotask(() => document.getElementById('main')?.focus());
  }
  /** Opdater query uden at tilføje historik (filtre kan deles via URL). */
  replaceQuery(params: URLSearchParams) {
    const s = params.toString();
    if (!MEMORY) history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
    this.search = s ? '?' + s : '';
  }
  get params() {
    return new URLSearchParams(this.search);
  }
}

export const router = new Router();
