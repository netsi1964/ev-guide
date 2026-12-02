// Indstillinger for agenterne. Læses fra agents/.env (se .env.example).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const AGENTS_DIR = import.meta.dirname;
export const ROOT = join(AGENTS_DIR, '..');

const envFile = join(AGENTS_DIR, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = (name: string, fallback?: string) => process.env[name]?.trim() || fallback;

/** Navnet, nøglen gemmes under i macOS' nøglering (se `npm run agents:key`). */
export const KEYCHAIN_SERVICE = env('AGENT_KEYCHAIN_SERVICE', 'ev-guide-openrouter')!;
/** Valgfri konto i nøgleringen (fx når nøglen deles med et andet projekt). */
export const KEYCHAIN_ACCOUNT = env('AGENT_KEYCHAIN_ACCOUNT');

/** OpenRouter-nøglen: fra miljøet/agents/.env, ellers fra macOS' nøglering. Den skrives aldrig til disk eller log. */
function apiKey(): string | undefined {
  const fromEnv = env('OPENROUTER_API_KEY');
  if (fromEnv || process.platform !== 'darwin') return fromEnv;
  try {
    return execFileSync('security', ['find-generic-password', '-s', KEYCHAIN_SERVICE, ...(KEYCHAIN_ACCOUNT ? ['-a', KEYCHAIN_ACCOUNT] : []), '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || undefined;
  } catch {
    return undefined;
  }
}

export const config = {
  apiKey: apiKey(),
  baseURL: env('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1')!,
  models: {
    /** Indsamler: skal kunne kalde værktøjer. */
    collector: env('AGENT_MODEL_COLLECTOR'),
    /** Kontrollant: helst en anden model end indsamleren, så de ikke deler blinde vinkler. */
    verifier: env('AGENT_MODEL_VERIFIER'),
    /** Billedagent: skal kunne se billeder. */
    vision: env('AGENT_MODEL_VISION'),
  },
  /** Slå OpenRouters websøgning til for indsamleren (tilføjer «:online» til modellen). */
  webSearch: env('AGENT_WEB_SEARCH', 'true') === 'true',
  /** Loft over forbrug pr. kørsel i dollars (OpenRouters egen opgørelse). */
  maxUsd: Number(env('AGENT_MAX_USD', '5')),
  /** Højst så mange værktøjskald pr. agent pr. opgave. */
  maxSteps: Number(env('AGENT_MAX_STEPS', '40')),
  /** Et mærke, der ikke giver nye varianter efter så mange forsøg, markeres som udtømt. */
  maxAttempts: Number(env('AGENT_MAX_ATTEMPTS', '3')),
  /**
   * Behold værdier fra kilder, der blokerer automatisk adgang (de kan ikke efterprøves), men mærk dem
   * «ikke efterprøvet». false: fjern dem.
   */
  keepUnverifiable: env('AGENT_KEEP_UNVERIFIABLE', 'true') === 'true',
  /** Mindst så mange millisekunder mellem to sidevisninger på samme domæne. */
  hostDelayMs: Number(env('AGENT_HOST_DELAY_MS', '2000')),
};

export function requireModel(role: keyof typeof config.models): string {
  const m = config.models[role];
  if (!m) throw new Error(`Sæt AGENT_MODEL_${role.toUpperCase()} i agents/.env (se agents/.env.example).`);
  return m;
}
