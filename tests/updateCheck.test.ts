import { describe, expect, it, vi } from 'vitest';
import { fetchRemoteBuildId, isNewBuild } from '../src/lib/updateCheck';

const ok = (body: unknown) => vi.fn(async () => ({ ok: true, json: async () => body }) as Response);

describe('ny version', () => {
  it('melder kun, når serverens id er et andet, ikke-tomt id', () => {
    expect(isNewBuild({ build_id: 'abc' }, 'abc')).toBe(false);
    expect(isNewBuild({ build_id: 'def' }, 'abc')).toBe(true);
    expect(isNewBuild({ build_id: '' }, 'abc')).toBe(false);
    expect(isNewBuild({}, 'abc')).toBe(false);
    expect(isNewBuild(null, 'abc')).toBe(false);
  });
  it('henter id uden cache og med basesti', async () => {
    const f = ok({ build_id: 'def' });
    expect(await fetchRemoteBuildId('/ev-guide/', f as unknown as typeof fetch)).toBe('def');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.startsWith('/ev-guide/build.json?t=')).toBe(true);
    expect(init.cache).toBe('no-store');
  });
  it('giver null ved fejl og ugyldigt svar, så offline faner tier stille', async () => {
    expect(await fetchRemoteBuildId('/', vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toBeNull();
    expect(await fetchRemoteBuildId('/', vi.fn(async () => ({ ok: false }) as Response) as unknown as typeof fetch)).toBeNull();
    expect(await fetchRemoteBuildId('/', ok({ nope: 1 }) as unknown as typeof fetch)).toBeNull();
  });
});
