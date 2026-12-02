// Del en profil uden server: profilen komprimeres til en kort tekstkode («EG1.…»), der kan sendes som tekst eller
// ligge i et link efter #profil= (fragmentet sendes aldrig til en server). Intet gemmes andre steder end i koden.
import { defaultAssumptions, defaultProfile, SCHEMA_VERSION } from './profile';
import type { Profile } from './types';

const PREFIX = 'EG1.';
export const LINK_KEY = 'profil';

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const toB64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64Url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export async function encodeProfile(p: Profile): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(p));
  return PREFIX + toB64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

/** Læser en profilkode (eller et helt link med #profil=…). Kaster en fejl med dansk forklaring, hvis koden ikke duer. */
export async function decodeProfile(input: string): Promise<Profile> {
  let code = input.trim();
  const m = code.match(new RegExp(`[#&]${LINK_KEY}=([^&\\s]+)`));
  if (m) code = decodeURIComponent(m[1]);
  code = code.replace(/\s+/g, '');
  if (!code.startsWith(PREFIX)) throw new Error('Det ligner ikke en profilkode fra Elbil-guiden (den starter med «EG1.»).');
  let p: Profile;
  try {
    const bytes = await pipe(fromB64Url(code.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    p = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('Profilkoden er ufuldstændig eller beskadiget. Kopiér den igen – hele koden.');
  }
  if (!p || typeof p !== 'object' || p.schema_version !== SCHEMA_VERSION) {
    throw new Error('Profilkoden er fra en anden version af Elbil-guiden og kan ikke indlæses.');
  }
  return { ...defaultProfile(), ...p, assumptions: { ...defaultAssumptions(), ...p.assumptions } };
}

/** Link til den almindelige app med koden i fragmentet. */
export function profileLink(code: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}find#${LINK_KEY}=${encodeURIComponent(code)}`;
}
