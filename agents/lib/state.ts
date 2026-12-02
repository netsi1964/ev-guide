// Husker forsøg mellem kørsler (agents/state.json, ikke i git), så agenterne ikke bliver ved med det samme mærke.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AGENTS_DIR, config } from '../config';

interface Entry { attempts: number; last: string; added: number; note?: string }
interface State { brands: Record<string, Entry>; images: Record<string, Entry>; videos?: Record<string, Entry> }

const file = join(AGENTS_DIR, 'state.json');

export function loadState(): State {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { brands: {}, images: {} };
}

export function saveState(s: State) {
  writeFileSync(file, JSON.stringify(s, null, 2) + '\n');
}

/** Registrér et forsøg. Gav det noget, nulstilles tælleren; ellers tæller den op mod maxAttempts. */
export function record(s: State, kind: 'brands' | 'images' | 'videos', key: string, added: number, note?: string) {
  s[kind] ??= {};
  const prev = s[kind]![key] ?? { attempts: 0, last: '', added: 0 };
  s[kind]![key] = { attempts: added > 0 ? 0 : prev.attempts + 1, last: new Date().toISOString(), added: prev.added + added, note };
}

export function exhausted(s: State, kind: 'brands' | 'images' | 'videos', key: string) {
  return (s[kind]?.[key]?.attempts ?? 0) >= config.maxAttempts;
}
