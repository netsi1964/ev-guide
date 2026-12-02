import raw from './source/catalog';
import { CatalogIndex } from './catalog';
import { defaultProfile, deleteProfile, loadProfile, saveProfile, type StorageStatus } from './profile';
import type { Catalog, Profile } from './types';

const CMP_KEY = 'elbil-guide:compare';
export const MAX_COMPARE = 3;

export const catalog = raw as unknown as Catalog;
export const idx = new CatalogIndex(catalog);
export const today = new Date().toISOString().slice(0, 10);

class AppState {
  profile = $state<Profile>(loadProfile());
  storage = $state<StorageStatus>('ok');
  compare = $state<string[]>(readCompare());

  save() {
    this.storage = saveProfile($state.snapshot(this.profile) as Profile);
  }
  resetProfile() {
    deleteProfile();
    this.profile = defaultProfile();
  }
  toggleCompare(id: string): boolean {
    if (this.compare.includes(id)) {
      this.compare = this.compare.filter((x) => x !== id);
    } else if (this.compare.length < MAX_COMPARE) {
      this.compare = [...this.compare, id];
    } else return false;
    try {
      localStorage.setItem(CMP_KEY, JSON.stringify(this.compare));
    } catch {
      /* lokal lagring kan være blokeret */
    }
    return true;
  }
  setCompare(ids: string[]) {
    this.compare = ids.filter((x) => idx.variant(x)).slice(0, MAX_COMPARE);
    try {
      localStorage.setItem(CMP_KEY, JSON.stringify(this.compare));
    } catch {
      /* ignoreres */
    }
  }
}

function readCompare(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CMP_KEY) ?? '[]');
    // Id'er, der ikke længere findes i kataloget (fx omdøbte varianter), springes over, så siderne ikke fejler.
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && idx.variant(x)).slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

export const app = new AppState();
