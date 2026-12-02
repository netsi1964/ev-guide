# Ændringslog

Appen versioneres efter [semantisk versionering](https://semver.org/lang/da/): større ændringer i, hvordan appen virker, giver et nyt hovednummer, nye funktioner et nyt mellemnummer og rettelser et nyt sidste nummer. Kataloget (data) har sin egen version (`catalog_version`), som skifter automatisk, hver gang data ændres – også når agenterne lægger nyt ind. Begge vises i bunden af siden.

## 1.0.0 – 2026-12-02

Første version, der er offentligt delt.

- **Katalog:** 639 varianter fra over 40 mærker med pris, rækkevidde, batteri, ladning, mål og antal sæder – hver værdi med kilde og evidenstype. Priser fra andre kilder end importøren (fx bilmo.dk) vises som «Uofficiel pris». Værdier kan være intervaller (fx WLTP 523–625 km).
- **Find min bil:** behov, krav og ønsker giver anbefaling og alternativer.
- **Udforsk:** filtre, sortering og «Mit behov» med tre niveauer for, hvor sikkert kravene skal være dokumenteret. Filtre bevares ved genindlæsning.
- **Bilside:** hvordan hver egenskab matcher dit behov, ejerøkonomi, kilder, fotos fra Wikimedia Commons og videoer fra YouTube (udvalgte og søgelinks).
- **Sammenlign:** op til tre biler side om side med forskelle markeret og «Få en second opinion» i ChatGPT.
- **Tilføj data:** indsamlingsprompt pr. mærke til sprogmodeller og liste over manglende modeller.
- **Agenter** (`agents/`): automatisk indsamling af data, fotos og videoer via OpenRouter med kontrol, validering og løbende status.
- Lyst og mørkt tema («Nordisk Evidens»).
