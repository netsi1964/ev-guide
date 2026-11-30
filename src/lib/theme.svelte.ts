// Lyst/mørkt tema. Følger systemet, indtil brugeren vælger selv; valget huskes i browseren.
const KEY = 'elbil-guide:theme';
type Theme = 'light' | 'dark';

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function system(): Theme {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

class ThemeState {
  current = $state<Theme>(stored() ?? system());

  constructor() {
    this.apply();
    if (typeof matchMedia !== 'undefined') {
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (!stored()) {
          this.current = system();
          this.apply();
        }
      });
    }
  }
  toggle() {
    this.current = this.current === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, this.current);
    } catch {
      /* valget gælder så kun denne visning */
    }
    this.apply();
  }
  private apply() {
    document.documentElement.classList.toggle('dark', this.current === 'dark');
  }
}

export const theme = new ThemeState();
