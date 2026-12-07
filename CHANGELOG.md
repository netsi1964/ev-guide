# Ændringslog

Appen versioneres efter [semantisk versionering](https://semver.org/lang/da/): større ændringer i, hvordan appen virker, giver et nyt hovednummer, nye funktioner et nyt mellemnummer og rettelser et nyt sidste nummer. Kataloget (data) har sin egen version (`catalog_version`), som skifter automatisk, hver gang data ændres – også når agenterne lægger nyt ind. Begge vises i bunden af siden.

## 1.7.3 – 2026-12-07

- **ChatGPT-sammenligning:** uden aktivt tilvalg sendes hverken brugerprofil, personlige ejeromkostninger, tidshorisont eller kravmatch.
- **Renault Megane E-Tech:** prisvilkårene for Techno og Esprit Alpine viser nu, at priserne kun gælder lagerbiler, så længe lager haves, ved indregistrering inden 29. marts 2027.

## 1.7.2 – 2026-12-04

- **Xpeng G9L:** priserne er nu fra Xpengs danske konfigurator: 599.995 kr. (RWD Long Range Ultra, 7 sæder), 659.995 kr. (AWD Performance Ultra, 7 sæder) og 729.995 kr. (AWD Performance Ultra, 6 sæder). Leveringsprisen er ikke oplyst. Xpengs pressemeddelelse nævner priser, der er 40.000 kr. højere; forskellen er ikke forklaret.
- **Rettelse:** de to G9L-varianter med 7 sæder stod med 5 sæder. De vises nu korrekt, når du filtrerer på mindst 7 sæder.

## 1.7.1 – 2026-12-03

- **Peugeot e-308:** står nu som model uden verificeret dansk pris. Aggregatorsiderne er uenige om prisen, og der er ikke fundet en prisliste fra Peugeot Danmark, så der er ikke oprettet varianter.

## 1.7.0 – 2026-12-03

- **Klik på et mærke:** på siden for dækning og kilder er mærkenavnene nu links. Et klik åbner Udforsk biler filtreret på netop det mærke, fx Deepal. I Udforsk er der nu en rullemenu «Mærke» (med antal modeller), hvor du kan vælge eller skifte mærke, eller vælge «Alle mærker».
- **«Ny version»-besked:** når der er udgivet en ny version af Elbil-guiden, mens siden er åben, vises en besked med knappen «Genindlæs». Siden tjekker løbende og når du vender tilbage til fanen.
- **Favicon:** fanen viser nu samme lyn-ikon som i toppen af siden.
- **XPENG:** X9 er taget af listen over modeller, der mangler, fordi Xpeng Danmark har oplyst, at den ikke kommer til Danmark. L05 står som kommende model (dansk lancering 8. januar 2027) uden varianter, til der findes en dansk pris. G6 har nu bredde, akselafstand og bagagerum (som modelværdier, fordi kilden ikke angiver varianten).
- **Siden «Tilføj data»:** kommende modeller er mærket, og en ny liste viser modeller, der er undersøgt og fravalgt, med begrundelse og kilde. Prompten til sprogmodellerne skelner nu mellem nye varianter og supplerende værdier til eksisterende varianter og holder generationer og brutto/netto-batteri adskilt.

## 1.6.0 – 2026-12-02

- **Ny skrifttype:** brødteksten bruger nu Avenir (eller Montserrat, Corbel eller URW Gothic, afhængigt af enheden). Overskrifterne bruger stadig Noto Serif.
- **Buy me a coffee:** en gul knap med en kaffekop står fast nederst til højre, også i sammenligningsbakken ved siden af «Åbn sammenligning». Teksten glider frem, når du holder musen over knappen eller går til den med tastaturet.
- **Tilgængelighed:** alle sider er tjekket i lyst og mørkt tema efter WCAG 2.2 AA. Tjekket dækker også hover, åbne menuer og alle trin i Find min bil, og der er ingen fejl. Det kan køres igen med `npm run a11y`.
- **Rettelse:** knappen «Afspil video» har nu et tilgængeligt navn, der starter med knappens synlige tekst.
- **Rettelse:** Sammenlign går ikke længere i stå, hvis en gemt bil ikke længere findes i kataloget.

## 1.5.0 – 2026-12-02

- **Videoer som fane på bilsiden:** «Egenskaber» og «Videoer» ligger nu i hver sin fane. Udvalgte videoer kan afspilles direkte på siden. Afspilleren hentes først fra YouTube, når du trykker afspil. I Artifact-versionen åbnes videoerne på YouTube, fordi indlejrede videoer ikke er tilladt dér.
- **Vis biler med ukendte værdier:** i Udforsk kan du vælge at se de biler, der kun er udelukket, fordi en filterværdi er ukendt. De står efter de biler, der opfylder filtrene, og er mærket med, hvilket filter værdien mangler for.
- **Ny side for dækning og kilder:** et diagram viser, hvor godt hvert mærke er dokumenteret, og hvor værdierne kommer fra. Kilderne kan søges og filtreres efter type. Siden har navigation i venstre side, og lange noter kan foldes ud.

## 1.4.0 – 2026-12-02

- **Versionshistorik:** en ny side viser alle versioner med dato og ændringer. Åbn den fra «historik» ved versionsnummeret i bunden eller fra boksen «Nyt i version».
- **Dækningsnoten på forsiden** tæller nu mærker og varianter direkte fra kataloget, så tallene altid er aktuelle. Den kan lukkes med krydset og forbliver lukket.
- **Datoen ved «Dokumenteret datagrundlag»** er nu datoen for seneste dataopdatering.
- **Flere data:** agenterne har udfyldt BYD, Citroën, Cupra, Dacia, DS, Fiat, Ford, Honda, Hyundai, Jeep, Kia, Leapmotor, Lexus og Lotus (35 nye varianter og 957 nye værdier).

## 1.3.1 – 2026-12-02

- **Rettelse:** sammenligningsbakken i bunden dækker ikke længere bunden af siden (fx «Buy me a coffee» og versionsnummeret), heller ikke i desktop-appen.

## 1.3.0 – 2026-12-02

- **Del din profil:** kopiér et delingslink eller en profilkode under Find min bil (resultatet) eller Dækning og kilder. Profilen gemmes ingen steder – den findes kun i linket eller koden, du sender.
- **Indlæs en profil:** åbn et delingslink, eller indsæt en profilkode. Du bliver altid spurgt, før den erstatter din egen.
- **Agenternes status som tabel** med forbrug pr. trin og løbende sum (`npm run agents:status`).

## 1.2.0 – 2026-12-02

- **Nyt i denne version:** en lille boks nederst til højre fortæller, hvad der er nyt, når appen er opdateret. Den kan altid åbnes igen fra versionsnummeret i bunden af siden.
- **Støt projektet:** «Buy me a coffee» i bunden af siden.
- **Flere data:** agenterne gennemgår alle mærker og udfylder manglende værdier, kampagner og videoer.

## 1.1.0 – 2026-12-02

- **Tilbage og frem** i toppen af appen – også i desktop-appen og Artifact'en, hvor der ingen browserknapper er.
- **Dine biler er lettere at finde:** forsiden har «Se de N biler, der matcher dig», Udforsk viser en genvej til kun at se dem, og alle bilkort viser, om bilen opfylder dine krav.
- **Bilsiden** viser «Dit behov» ved hver egenskab – også «intet krav eller ønske», så det er tydeligt, hvad der er vurderet.
- **Præferencer i Udforsk:** ingen kinesiske mærker (og evt. heller ikke kinesisk-ejede som Volvo, Polestar, Lotus og MG), firehjulstræk, kun priser fra importøren, kan bestilles nu og familievenlig (5 sæder, 2 ISOFIX, 400 l). Mærkernes hjemland og ejer står i `data/brands.json`.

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
