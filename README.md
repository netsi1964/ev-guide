# Elbil-guiden – køb af elbil i Danmark

Responsiv SPA (Svelte + Vite + TypeScript) uden backend. Implementerer [PRD 2.md](PRD%202.md).

**Vil du bruge dataene i din egen app?** Se [want-to-use-data-for-your-own-app.md](want-to-use-data-for-your-own-app.md) (på engelsk): download, struktur, regler og kildehenvisning.


```bash
npm install
npm run dev        # validerer/bygger katalog og starter dev-server
npm test           # formel- og anbefalingstest
npm run validate   # datavalidering (kilder, ids, enheder, billeder)
npm run check      # svelte-check
npm run build      # statisk build i dist/ (SPA-fallback: public/_redirects)
```

## Status
Implementeret: variantkatalog med tilbud/observationer/kilder, Find min bil (guide, krav/præference, lempelser), Udforsk (URL-delbare facetter), sammenligning (op til 3), ejerøkonomi, inspiration, dækningsside, lokal profil (kan slettes), CI og dokumenteret ugentlig opdatering.

**Kataloget er en pilot med rigtige data:** 121 varianter (VW, Toyota, Xpeng, Leapmotor, Renault, Nissan, Ford, Cupra, Hyundai) hentet fra importørernes sider med `npx tsx scripts/import-sources.ts` (kræver adgang til importørdomænerne og `pdftotext`). Dækning og huller ses i appen under «Dækning og kilder». Testfixtures med demodata ligger i `tests/fixtures/demo`. Resten af markedet, billedrettigheder og dataaftaler afklares videre i datapiloten – se `data/README.md`. Åbne beslutninger (host, repository-opsætning, Claude-plan, redaktør) står i `docs/weekly-update.md`.

## Arkitektur
- `src/lib/economics.ts`, `recommend.ts`, `catalog.ts` – deterministiske TypeScript-moduler, testet i `tests/`.
- `data/` – versionerede JSON-kilder + JSON Schema; `scripts/build-catalog.ts` bygger `src/generated/catalog.json`.
- Brugerdata i LocalStorage; kun offentlige filtre/variant-id'er i URL.

## Datahentning lokalt
`npm run fetch` henter alle importører på din egen computer; `npm run fetch:snapshots` gemmer gengivne sider fra JavaScript-tunge mærker. Se `docs/local-fetch.md`.
