# Elbil-guiden som Claude-Artifact

Appen findes også som Artifact på claude.ai: https://claude.ai/artifact/1LwMb3H7fj9zHaNGeWtnN8

Den bygges fra samme kode som webappen med `npm run build:artifact`, som lægger alt i `dist-artifact/`:

| Fil | Indhold |
|---|---|
| `page.html` | Selve appen (JS og CSS inlinet, uden `<html>`/`<head>`/`<body>` – værten tilføjer dem) |
| `catalog.json` | Alle data. Hentes af siden ved start |
| `assets/`, `images/` | Skrifttyper og bilfotos |
| `files.json` | Liste over filerne, der skal udgives ved siden af `page.html` |

## Opdatér data

1. Hent og byg data som normalt: `npm run fetch` (eller ret i `data/`), og tjek med `npm run validate`.
2. Byg Artifact-udgaven: `npm run build:artifact`.
3. Bed Claude Code om at udgive den igen, fx: *«Udgiv dist-artifact/page.html igen til https://claude.ai/artifact/1LwMb3H7fj9zHaNGeWtnN8 med filerne i dist-artifact/files.json»*.
   Er kun data ændret, er det nok at udgive `catalog.json`. Er der nye bilfotos, skal de nye billedfiler med.

Udgivelsen går gennem Claude (Artifact-værktøjet); der er ingen CI-deploy. Linket er det samme efter hver udgivelse, og
åbne faner får den nye version automatisk. Hvem der kan se siden, styres fra sidens Del-menu på claude.ai.

## Forskelle fra webappen

- Ruten holdes i hukommelsen. Hovedsiderne kan linkes som `#find`, `#explore`, `#inspiration`, `#compare` og `#about`;
  en bestemt variant eller sammenligning kan ikke deles som link.
- Profil og sammenligningsliste gemmes i browserens lokale lagring for den enkelte besøgende og kan være blokeret.
- «Åbn sammenligning i ChatGPT» er et almindeligt link, så det virker i sandkassen.
