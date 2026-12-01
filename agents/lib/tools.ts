// Værktøjer til agenterne: læs en webside (gengivet i en rigtig browser) og læs en PDF.
// Regler: siden identificerer sig ærligt (Playwrights standard-Chromium), sider der blokerer (401/403/429)
// forsøges ikke omgået, og der holdes pause mellem besøg på samme domæne. Cookiebannere klikkes ikke væk.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { config } from '../config';
import type { Tool } from './llm';

const MAX_CHARS = 40_000;
const UA = 'ev-guide-catalog-agent/0.1';
const cache = new Map<string, string>();
const lastVisit = new Map<string, number>();
let browser: Browser | null = null;

async function politeWait(url: string) {
  const host = new URL(url).host;
  const wait = (lastVisit.get(host) ?? 0) + config.hostDelayMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastVisit.set(host, Date.now());
}

const clip = (s: string, n = MAX_CHARS) => (s.length > n ? s.slice(0, n) + `\n[… afkortet, ${s.length - n} tegn mere]` : s);
const blocked = (status: number) =>
  `BLOKERET: HTTP ${status}. Siden afviser automatisk adgang. Forsøg ikke at komme uden om det; nævn URL'en i notes og brug en anden kilde.`;

/** Tekst fra en PDF via pdftotext (poppler). */
export async function pdfText(url: string): Promise<string> {
  if (cache.has(url)) return cache.get(url)!;
  await politeWait(url);
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  if (!res.ok) return blocked(res.status);
  const dir = mkdtempSync(join(tmpdir(), 'ev-agent-'));
  try {
    const file = join(dir, 'doc.pdf');
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 64 << 20 });
    cache.set(url, text);
    return text;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Synlig tekst fra en side efter JavaScript har kørt, plus links til PDF'er på siden. */
export async function pageText(url: string): Promise<string> {
  if (/\.pdf($|\?)/i.test(url)) return pdfText(url);
  if (cache.has(url)) return cache.get(url)!;
  await politeWait(url);
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    const status = res?.status() ?? 0;
    if (status === 401 || status === 403 || status === 429) return blocked(status);
    if ((res?.headers()['content-type'] ?? '').includes('pdf')) return pdfText(url);
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    const text: string = await page.evaluate(() => document.body?.innerText ?? '');
    const pdfs: string[] = await page.evaluate(() =>
      [...document.querySelectorAll('a[href]')].map((a) => (a as HTMLAnchorElement).href).filter((h) => /\.pdf($|\?)/i.test(h))
    );
    const out = text + (pdfs.length ? `\n\nPDF-links på siden:\n${[...new Set(pdfs)].slice(0, 30).join('\n')}` : '');
    cache.set(url, out);
    return out;
  } catch (e) {
    return `Kunne ikke åbne siden: ${(e as Error).message}`;
  } finally {
    await page.close();
  }
}

/** Lægger tekst fra et lokalt dokument (indbakken) ind under dokumentets offentlige URL. */
export function preload(url: string, text: string) {
  cache.set(url, text);
}

/** Tekst fra en lokal PDF. */
export function localPdfText(file: string): string {
  return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 64 << 20 });
}

export async function closeTools() {
  await browser?.close();
  browser = null;
}

export const fetchPage: Tool = {
  name: 'fetch_page',
  description: 'Open a web page in a real browser (JavaScript runs) and return its visible text, plus links to PDF files on the page. Use it for importer model pages, price pages and configurators. PDF URLs are read as text automatically.',
  parameters: { type: 'object', properties: { url: { type: 'string', description: 'Full https URL' } }, required: ['url'] },
  run: async ({ url }) => clip(await pageText(url)),
};

export const readPdf: Tool = {
  name: 'read_pdf',
  description: 'Download a PDF (e.g. a Danish price list, «prisliste») and return its text with the table layout preserved.',
  parameters: { type: 'object', properties: { url: { type: 'string', description: 'Full https URL of the PDF' } }, required: ['url'] },
  run: async ({ url }) => clip(await pdfText(url), 60_000),
};
