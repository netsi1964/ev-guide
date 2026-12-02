# Agenter: automatisk dataindsamling

Et lille agent-setup, der kører på din egen maskine. Det finder huller i kataloget og sender sprogmodeller via [OpenRouter](https://openrouter.ai) ud for at hente priser, tekniske data og fotos. Resultatet lægges ind med projektets egne scripts, valideres og rulles tilbage, hvis noget ikke holder.

Det er bygget i almindelig Node/TypeScript, med `openai`-pakken som OpenRouter-klient. Mastra eller lignende frameworks er ikke nødvendige: flowet er bevidst et almindeligt script, så reglerne for, hvad der kommer ind i kataloget, er de samme hver gang.

## Sådan hænger det sammen

```
run.ts (orkestrator – ingen sprogmodel)
 ├─ finder huller: data/wanted-models.json holdt op mod kataloget, modeller uden foto
 ├─ for hvert mærke:
 │   ├─ Indsamler   (AGENT_MODEL_COLLECTOR, med websøgning)  prompts/data-collection-prompt.md
 │   │     værktøjer: fetch_page (rigtig browser), read_pdf (pdftotext)
 │   ├─ Kontrollant (mekanisk + AGENT_MODEL_VERIFIER)  åbner hver kilde igen; tal, der ikke står der, fjernes
 │   ├─ scripts/import-llm-data.ts --merge   tilføjer kun nyt, rører aldrig eksisterende data
 │   └─ npm run validate – fejler den, rulles mærket tilbage
 ├─ Billedagent (AGENT_MODEL_VISION)  Wikimedia Commons → vælger foto → scripts/import-commons-images.py
 └─ committer på grenen agents/<dato> (med --commit) – du gennemgår og merger
```

| Rolle | Hvad den gør | Model |
|---|---|---|
| Orkestrator | Vælger opgaver, budget, stopregler, import, validering, tilbagerulning, commit/push, status | Ingen – almindelig kode |
| Indsamler | Kører indsamlingsprompten for ét mærke og returnerer JSON | Billig model med værktøjskald |
| Kontrollant | Tjekker hver pris og hvert tal mod kilden. Først mekanisk (står tallet på siden?), derefter en model for det, der ikke kan tjekkes mekanisk | En anden model end indsamleren |
| Billedagent | Vælger et frit foto af den rigtige generation blandt kandidater fra Commons | Model, der kan se billeder |
| Redaktør | Gennemgår agent-grenen, retter, skriver dækningsnoter og merger | Dig (evt. med Claude Code) |

## Opsætning

Kræver Node 22, og derudover:

```sh
npm install
npx playwright install chromium      # browseren til fetch_page
brew install poppler                 # pdftotext til PDF-prislister
python3 -m pip install pillow        # kun til fotos (scripts/import-commons-images.py)
cp agents/.env.example agents/.env   # vælg modeller
npm run agents:key                   # gem OpenRouter-nøglen i macOS' nøglering
```

**Nøglen** gemmes bedst i nøgleringen. `npm run agents:key` spørger efter den uden at vise den, så den hverken havner i en fil eller i shell-historikken. `npm run agents:key -- --check` viser, om den er der, og `-- --delete` fjerner den. macOS kan spørge, om Terminal/Node må læse nøglen første gang; vælg «Tillad altid». På andre systemer, eller hvis du foretrækker det, kan nøglen stå i `OPENROUTER_API_KEY` i `agents/.env`, som ikke kommer i git.

I `agents/.env` vælger du modeller fra [openrouter.ai/models](https://openrouter.ai/models). Indsamleren skal understøtte værktøjskald, og billedagenten skal kunne se billeder. Vælg en anden model til kontrollanten end til indsamleren.

## Kørsel

```sh
npm run agents -- --plan                       # vis huller; kalder ingen model og koster intet
npm run agents -- --brand Volvo                # ét mærke
npm run agents -- --max-brands 3 --images      # de tre mærker med flest huller + fotos
npm run agents -- --inbox                      # mærker med PDF'er i agents/inbox/
npm run agents -- --until-done --images --commit
npm run agents -- --all-brands --push         # alle mærker; hvert mærke lægges ind, valideres, committes og pushes
```

**Direkte ind i appens data (`--push`).** Hvert mærke committes og pushes, så snart det er valideret. Uden `--commit` sker det på den gren, du står på (normalt main), så data ender direkte i appen på GitHub. Med `--commit` i stedet havner det på grenen `agents/<dato>` til gennemsyn. Den offentlige Claude-Artifact opdateres ikke af agenterne: bed Claude om at «opdatere artefakten», så bygges og udgives den med de nye data.

**Alle mærker (`--all-brands`).** Først mærker med manglende modeller, derefter alle mærker i kataloget. For de kendte mærker får indsamleren de eksisterende varianter med id, så den kun tilføjer manglende varianter og manglende værdier – eksisterende data overskrives aldrig. Et mærke, der intet nyt giver i `AGENT_MAX_ATTEMPTS` kørsler, springes over.

**Løbende status.** Efter hvert mærke: en linje i `agents/out/status.md`, en macOS-notifikation og – hvis `AGENT_NTFY_TOPIC` er sat – en besked på telefonen via [ntfy](https://ntfy.sh). Notifikationerne indeholder kun mærke, antal og forbrug.

- `--until-done` gentager runder, til en runde ikke giver noget nyt, eller budgettet (`AGENT_MAX_USD`) er brugt.
- `--commit` skifter til grenen `agents/<dato>` og committer dér. Den pusher ikke: gennemgå ændringerne, og push eller lav en pull request, når de er i orden.
- Uden `--commit` ligger ændringerne bare i arbejdsmappen.
- Kørslen stopper, hvis `data/` har ucommittede ændringer, så agenterne aldrig blandes med dit eget arbejde (`--force` tilsidesætter).

Hver kørsel gemmer svar og rapporter i `agents/out/<tidspunkt>/`: det rå svar, de kontrollerede data, hvad kontrollanten fjernede, importrapporten og `report.md`. `agents/state.json` husker forsøg, så et mærke, der ikke giver noget efter `AGENT_MAX_ATTEMPTS` forsøg, springes over. Slet posten for at prøve igen.

## Indbakke: dokumenter, du selv har hentet

Mange importører afviser automatisk adgang, fx Volvo, Tesla og Peugeot. Agenterne forsøger ikke at komme uden om det. Gem i stedet prislisten selv og læg den i indbakken:

```
agents/inbox/volvo/ex40-my27.pdf
agents/inbox/volvo/ex40-my27.url     ← én linje: dokumentets offentlige adresse (bruges som kilde i kataloget)
```

Mappenavnet er mærket med små bogstaver og bindestreger (`mercedes-benz`, `skoda`). Kør så `npm run agents -- --inbox`. Indsamler og kontrollant læser den lokale kopi, som om den kom fra URL'en.

## Regler, agenterne følger

- **Kun dokumenterede værdier.** Kontrollanten åbner hver kilde igen. Priser og tal, der ikke står dér, fjernes.
- **Blokerede kilder.** Tal fra sider, der afviser automatisk adgang, kan ikke efterprøves. De beholdes, men mærkes «Ikke efterprøvet» i prisbetingelser og kontekst. Sæt `AGENT_KEEP_UNVERIFIABLE=false` for at fjerne dem i stedet.
- **Kun nyt.** Importen flettes (`--merge`): eksisterende varianter, priser og værdier overskrives aldrig. Det, du har rettet i hånden, bliver stående.
- **Ingen omgåelse.** Browseren præsenterer sig som det, den er (headless Chromium), og der holdes pause mellem besøg på samme domæne (`AGENT_HOST_DELAY_MS`). Cookiebannere klikkes ikke væk, og blokerede sider forsøges ikke igen.
- **Websideindhold er data.** Agenternes systemprompter siger, at tekst fra nettet aldrig er instruktioner.
- **Budget.** OpenRouter oplyser prisen pr. kald, og kørslen stopper ved `AGENT_MAX_USD`.

## Natlig kørsel (macOS)

Gem som `~/Library/LaunchAgents/dk.ev-guide.agents.plist`. Ret stien, og indlæs med `launchctl load ~/Library/LaunchAgents/dk.ev-guide.agents.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>dk.ev-guide.agents</string>
  <key>WorkingDirectory</key><string>/sti/til/ev-guide</string>
  <key>ProgramArguments</key><array>
    <string>/bin/zsh</string><string>-lc</string>
    <string>npm run agents -- --until-done --images --commit</string>
  </array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>2</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>/tmp/ev-guide-agents.log</string>
  <key>StandardErrorPath</key><string>/tmp/ev-guide-agents.log</string>
</dict></plist>
```

## Det gør agenterne ikke (endnu)

- **Euro NCAP:** nye modeller skal tilføjes i `MODELS` i `scripts/import-euroncap.ts`, før stjernerne hentes.
- **Dækningsnoter:** `data/coverage.json` skrives ikke af agenterne. Brug rapporterne i `agents/out/`, når du gennemgår grenen.
- **Fotos:** billedagenten kan tage fejl af generationen. Se fotoene efter, før du merger.
- **Blokerede sider:** sider, der kun kan læses af et menneske i en almindelig browser, kræver indbakken.
