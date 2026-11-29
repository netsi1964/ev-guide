// Minimal klientrouter med History API (host skal falde tilbage til index.html).
class Router {
  path = $state(location.pathname);
  search = $state(location.search);

  constructor() {
    window.addEventListener('popstate', () => this.sync());
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest('a');
      if (!a || a.target || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      this.go(url.pathname + url.search);
    });
  }
  sync() {
    this.path = location.pathname;
    this.search = location.search;
    window.scrollTo(0, 0);
  }
  go(to: string) {
    history.pushState(null, '', to);
    this.sync();
    queueMicrotask(() => document.getElementById('main')?.focus());
  }
  /** Opdater query uden at tilføje historik (filtre kan deles via URL). */
  replaceQuery(params: URLSearchParams) {
    const s = params.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
    this.search = location.search;
  }
  get params() {
    return new URLSearchParams(this.search);
  }
}

export const router = new Router();
