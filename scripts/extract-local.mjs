#!/usr/bin/env node
// Starter Claude Code (claude -p) lokalt og lader den udtrække katalogdata fra snapshots/ efter prompts/extract-snapshots.md.
//   npm run extract                 → alle mærker i snapshots/
//   npm run extract -- kia skoda    → udvalgte mærker (ét Claude-kald pr. mærke)
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

if (!existsSync('snapshots')) { console.error('Ingen snapshots/. Kør først: npm run fetch'); process.exit(1); }
if (spawnSync('claude', ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' }).status !== 0) {
  console.error('Claude Code (claude) blev ikke fundet.\nÅbn i stedet Claude Code i repositoryet og skriv: Følg prompts/extract-snapshots.md');
  process.exit(1);
}
const brands = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync('snapshots', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const base = readFileSync('prompts/extract-snapshots.md', 'utf8');
let failed = 0;
for (const b of brands) {
  console.log(`\n=== ${b} ===`);
  const prompt = `${base}\n\n---\nKør opgaven nu kun for mærket: ${b} (snapshots/${b}/). Rør ikke andre mærkers filer.`;
  const r = spawnSync('claude', ['-p', prompt, '--allowedTools', 'Read,Write,Edit,Glob,Grep,Bash(npm run validate),Bash(npm test),Bash(pdftotext:*)'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) { failed++; console.error(`✗ ${b} fejlede`); }
}
console.log('\nGennemgå: git diff --stat data && npm run validate');
process.exit(failed ? 1 : 0);
