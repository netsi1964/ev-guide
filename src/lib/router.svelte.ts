// Minimal klientrouter.
// - Almindelig build: History API (host skal falde tilbage til index.html).
// - Artifact-build: ruten holdes i hukommelsen, fordi en Artifact kun deler et simpelt #navn med adresselinjen.
//   Hovedsiderne spejles som #find, #explore osv., så de kan bogmærkes; varianter og filtre gør ikke.
const MEMORY = import.meta.env.MODE === 'artifact';
// Webbuildet kan ligge i en undermappe (GitHub Pages: /ev-guide/). Ruterne i appen er altid uden den, fx «/explore».
const BASE = MEMORY ? '' : import.meta.env.BASE_URL.replace(/\/$/, '');
const strip = (p: string) => (BASE && p.startsWith(BASE) ? p.slice(BASE.length) || '/' : p);
const TOP = ['find', 'explore', 'inspiration', 'compare', 'about', 'data', 'versioner'];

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
  path = $state(MEMORY ? initialMemoryRoute().path : strip(location.pathname));
  search = $state(MEMORY ? initialMemoryRoute().search : location.search);
  /**
   * Egen historik til knapperne Tilbage/Frem i appen (desktop-app og Artifact har ingen browserknapper).
   * Artifact: historikken holdes i hukommelsen. Web: browserens historik, med plads nr. i history.state.
   */
  private stack = $state<{ path: string; search: string }[]>([]);
  index = $state(0);
  private top = $state(0);
  canBack = $derived(this.index > 0);
  canForward = $derived(this.index < this.top);

  constructor() {
    this.stack = [{ path: this.path, search: this.search }];
    if (MEMORY) {
      window.addEventListener('hashchange', () => {
        const p = fromHash();
        if (p !== this.path) this.push(p, '');
      });
    } else {
      const i = typeof history.state?.i === 'number' ? history.state.i : 0;
      if (typeof history.state?.i !== 'number') history.replaceState({ i }, '');
      this.index = this.top = i;
      window.addEventListener('popstate', (e) => {
        if (typeof e.state?.i === 'number') this.index = e.state.i;
        this.set(strip(location.pathname), location.search);
      });
    }
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest('a');
      if (!a || a.target || a.hasAttribute('download') || a.getAttribute('href')?.startsWith('#')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      this.go(strip(url.pathname) + url.search);
    });
  }
  private set(path: string, search: string) {
    this.path = path;
    this.search = search;
    if (MEMORY) saveRoute(path, search);
    window.scrollTo(0, 0);
  }
  /** Ny side i Artifact-historikken (alt efter den aktuelle plads kasseres, som i en browser). */
  private push(path: string, search: string) {
    this.stack = [...this.stack.slice(0, this.index + 1), { path, search }];
    this.index = this.top = this.stack.length - 1;
    this.set(path, search);
  }
  back() {
    if (!this.canBack) return;
    if (!MEMORY) return history.back();
    this.index--;
    this.show(this.stack[this.index]);
  }
  forward() {
    if (!this.canForward) return;
    if (!MEMORY) return history.forward();
    this.index++;
    this.show(this.stack[this.index]);
  }
  private show(e: { path: string; search: string }) {
    this.reflect(e.path);
    this.set(e.path, e.search);
  }
  /** Artifact: spejl hovedsider som #navn i adressen; undersider får ingen hash. */
  private reflect(path: string) {
    const name = path.slice(1);
    try {
      if (TOP.includes(name)) {
        // hashchange kommer først, når path allerede er sat, så den giver ikke en ekstra side i historikken.
        if (location.hash.slice(1) !== name) location.hash = name;
      } else if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    } catch {
      /* nogle visninger tillader ikke at ændre adressen */
    }
  }
  go(to: string) {
    const url = new URL(to, 'http://x');
    if (MEMORY) {
      this.reflect(url.pathname);
      this.push(url.pathname, url.search);
      queueMicrotask(() => document.getElementById('main')?.focus());
      return;
    }
    this.index = this.top = this.index + 1;
    history.pushState({ i: this.index }, '', BASE + to);
    this.set(url.pathname, url.search);
    queueMicrotask(() => document.getElementById('main')?.focus());
  }
  /** Opdater query uden at tilføje historik (filtre kan deles via URL). */
  replaceQuery(params: URLSearchParams) {
    const s = params.toString();
    if (!MEMORY) history.replaceState(history.state, '', location.pathname + (s ? '?' + s : ''));
    this.search = s ? '?' + s : '';
    if (MEMORY) {
      saveRoute(this.path, this.search);
      if (this.stack[this.index]) this.stack[this.index] = { path: this.path, search: this.search };
    }
  }
  get params() {
    return new URLSearchParams(this.search);
  }
}

export const router = new Router();
