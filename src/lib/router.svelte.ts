// Minimal klientrouter.
// - Almindelig build: History API (host skal falde tilbage til index.html).
// - Artifact-build: ruten holdes i hukommelsen, fordi en Artifact kun deler et simpelt #navn med adresselinjen.
//   Hovedsiderne spejles som #find, #explore osv., så de kan bogmærkes; varianter og filtre gør ikke.
const MEMORY = import.meta.env.MODE === 'artifact';
const TOP = ['find', 'explore', 'inspiration', 'compare', 'about', 'data'];

// I Artifact-buildet kan filtre og undersider ikke stå i adressen. Ruten (sti + query) gemmes derfor i
// sessionStorage – den overlever et refresh, men ikke en ny fane – og ellers i localStorage.
const ROUTE_KEY = 'elbil-guide:route';
function store(): Storage | null {
  for (const name of ['sessionStorage', 'localStorage'] as const) {
    try {
      const s = window[name];
      s.setItem(ROUTE_KEY + ':test', '1');
      s.removeItem(ROUTE_KEY + ':test');
      return s;
    } catch {
      /* blokeret i denne sandkasse */
    }
  }
  return null;
}
function savedRoute(): { path: string; search: string } | null {
  try {
    const r = JSON.parse(store()?.getItem(ROUTE_KEY) ?? 'null');
    return r && typeof r.path === 'string' && typeof r.search === 'string' ? r : null;
  } catch {
    return null;
  }
}
function saveRoute(path: string, search: string) {
  try {
    store()?.setItem(ROUTE_KEY, JSON.stringify({ path, search }));
  } catch {
    /* lageret er fuldt eller blokeret – ruten gælder så kun, til siden lukkes */
  }
}

/** Startrute i Artifact-buildet: #navn i adressen vinder; ellers den gemte rute (fx en variantside). */
function initialMemoryRoute(): { path: string; search: string } {
  const saved = savedRoute();
  const fromAddress = fromHash();
  if (location.hash.slice(1) && fromAddress !== '/') return { path: fromAddress, search: saved?.path === fromAddress ? saved.search : '' };
  return saved ?? { path: '/', search: '' };
}

function fromHash(): string {
  const h = location.hash.slice(1);
  return TOP.includes(h) ? '/' + h : '/';
}

class Router {
  path = $state(MEMORY ? initialMemoryRoute().path : location.pathname);
  search = $state(MEMORY ? initialMemoryRoute().search : location.search);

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
    if (MEMORY) saveRoute(path, search);
    window.scrollTo(0, 0);
  }
  go(to: string) {
    const url = new URL(to, 'http://x');
    if (MEMORY) {
      const name = url.pathname.slice(1);
      try {
        if (TOP.includes(name)) location.hash = name;
        else if (url.pathname === '/' && location.hash) location.hash = '';
        // Undersider (fx en variant) har intet #navn. Fjern et gammelt #navn uden at udløse hashchange,
        // så et refresh åbner den gemte underside og ikke den forrige hovedside.
        else if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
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
    if (MEMORY) saveRoute(this.path, this.search);
  }
  get params() {
    return new URLSearchParams(this.search);
  }
}

export const router = new Router();
