import { describe, expect, it } from 'vitest';
import { decodeProfile, encodeProfile } from '../src/lib/shareProfile';
import { defaultProfile } from '../src/lib/profile';

describe('delt profil', () => {
  it('koder og læser en profil uændret, også fra et link', async () => {
    const p = defaultProfile();
    p.budget.max_price_dkk = 350000;
    p.answers.seats = 5;
    const code = await encodeProfile(p);
    expect(code.startsWith('EG1.')).toBe(true);
    expect(await decodeProfile(code)).toEqual(p);
    expect(await decodeProfile(`https://x.dk/find#profil=${encodeURIComponent(code)}`)).toEqual(p);
    expect(await decodeProfile(`  ${code.slice(0, 20)}\n${code.slice(20)}  `)).toEqual(p);
  });
  it('afviser kode, der ikke er fra Elbil-guiden eller er beskadiget', async () => {
    await expect(decodeProfile('hej')).rejects.toThrow(/EG1/);
    await expect(decodeProfile('EG1.ikke-gyldig')).rejects.toThrow(/beskadiget/);
  });
});
