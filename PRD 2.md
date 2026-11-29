# PRD · Den ultimative guide til køb af elbil i Danmark

**Status** · Første udkast  
**Dato** · 29. november 2026  
**Omfang** · Nye batterielektriske personbiler på det danske marked. En responsiv SPA uden backend.

## PRD-SEC-001 · Overblik og mål

Gør det muligt at vælge en ny elbil ud fra sin hverdag og økonomi. Brugeren kan begynde med **Find min bil**, som stiller spørgsmål trin for trin, eller åbne **Udforsk biler** og bruge facetter direkte. **Inspiration** giver billedbaserede indgange til de samme biler. Alle veje leder til samme variantdetaljer og sammenligning.

Kataloget skal have bred dækning af det danske nybilsmarked og dokumenteret dybde, hvor den findes. Hvilke mærker og varianter der er gennemgået, fremgår af appen. Første version handler om private køb af nye biler. En eksisterende bil kan indgå som økonomisk reference, uanset drivmiddel.

| Succeskriterium ved første release | Kontrol |
|---|---|
| Kataloget oplyser sin faktiske dækning | En liste viser gennemgåede mærker, kildedato og væsentlige huller. Sampling af mærker og segmenter sammenholdes med danske prislister og registreringsstatistik. |
| En anbefaling kan efterprøves | Alle viste anbefalinger overholder dokumenterede, ufravigelige krav. Beregningsgrundlag, kilder og usikkerheder kan åbnes fra resultatet. |
| Brugeren kan komme fra behov til kortliste | I en tidlig brugertest kan mindst 4 af 5 købere finde, forklare og sammenligne relevante kandidater på deres egen telefon. Målet er et forslag til releasekriterium. |
| Data kan opdateres uden kodeændringer | En ugentlig prøvekørsel demonstrerer prisændring, varianttilføjelse og håndtering af en utilgængelig kilde. Det statiske build publiceres atomisk efter godkendelse. |

## PRD-SEC-002 · Målgruppe

Danske privatkøbere, der skifter fra benzin, diesel, hybrid eller en tidligere elbil, samt førstegangskøbere. Guide og ordliste er skrevet til førstegangskøberen. Den erfarne køber kan springe direkte til variant, ladekurve og sammenligning.

Særlige brugssituationer omfatter købere uden egen ladeplads, familier med børn eller høje bagsædepassagerer, hundeejere, købere med trang parkering samt pendlere og bilister med trailer, campingvogn eller jævnlige lange ture.

## PRD-SEC-003 · Funktioner og acceptkriterier

### PRD-FEAT-001 · Dansk variantkatalog · Skal

1. Én post identificerer dansk marked, mærke, model, generation eller facelift, modelår, udstyr, batterikonfiguration og drivlinje. To bestillingsvarianter med forskellig pris, rækkevidde eller udstyr kan sammenlignes uafhængigt.
2. Pris vises i DKK med dato og kendt afgifts- og leveringsgrundlag. Listepris, tidsbegrænset kampagne og eventuel finansieringsbetingelse fremgår. Udgåede varianter bevarer deres id til gamle sammenligningslinks. Bestillingsstatus vises med kilde og dato, hvis den er dokumenteret.
3. Alle værdier, der bruges til ufravigelige filtre, kan spores til den konkrete variant og kilde. Ekstraudstyr som træk eller assistentpakke tæller kun som opfyldt, hvis konfigureringen og den relevante pris er dokumenteret.
4. Kataloget viser rækkevidde, forbrug og opladning med deres metode. Fabriksoplysning, uafhængig måling og estimat har hver sin mærkat. Overførsel af testresultater mellem varianter kræver dokumenteret teknisk ækvivalens og angivelse af forskelle.

### PRD-FEAT-002 · Find min bil · Skal

1. Brugeren kan angive kørslen i dag med årlige kilometer, typisk uge og længste almindelige tur. Forventet kørsel har sit eget trin med mulighed for at genbruge eller ændre tallene. Førstegangskøbere går direkte til forventet brug. Årligt kilometertal kan indtastes direkte eller beregnes ud fra uge og ekstra ture med tydeligt grundlag, så ture ikke tælles to gange.
2. Guiden spørger til budget, motorvejsandel, årstider, afgangs- og ankomstreserve, hjem-, arbejds- og offentlig opladning, familie, sæder, bagage, parkering, trækkrog og valgfri ønsker. Avancerede spørgsmål som trailerforbrug og hurtigladning vises, når de er relevante. Brugeren kan svare «Ved ikke», gå tilbage og genoptage en lokalt gemt profil.
3. Hvert relevant ønske kan angives som krav, præference eller uden betydning. Ukendt værdi bekræfter aldrig et krav. Appen viser tydeligt, om en kandidat mangler dokumentation, og brugeren skal godkende enhver lempelse før en ny søgning.
4. Med egnede kandidater vises én anbefaling og op til to reelle alternativer. Hver kandidat forklarer de vigtigste grunde, kompromiser, antagelser og hvad der bør tjekkes på prøveturen. En alternativ bil får sin egen begrundelse, fx lavere månedlig omkostning eller bedre langtur.
5. Samme input og katalogversion giver samme resultat. Præferencer bruger synlig, deterministisk vægtning baseret på enheder og begrundede tærskler. Et ukendt felt giver ingen dokumenteret fordel. Vis hvor meget af brugerens valgte præferencer der kan vurderes, og fremhæv, når manglende oplysninger kan ændre rangeringen. Annoncer og betalte placeringer påvirker aldrig den.

### PRD-FEAT-003 · Facetter og forklaringer · Skal

1. Søgning på mærke/model, resultatantal, sortering, aktive filtre og nulstilling er tilgængelige på mobil og desktop. Pris, vinterrækkevidde, ladetid, plads og træk har fremtrædende filtre. Gruppen åbner for avancerede filtre.
2. Valg på tværs af facetgrupper kombineres med OG. Flervalg inden for en gruppe kombineres normalt med ELLER. Valgte filtre kan deles via URL. Ved nul resultater vises en konkret mulig lempelse og dens konsekvens, før den anvendes.
3. Alle facetter har definition, enhed, praktisk betydning og en forklaring på datamangler eller kildeforskelle. Eksempelvis ledsages maksimal DC-effekt af forklaring på ladekurven, gennemsnitlig effekt og 10–80 %.
4. En detalje markeres først som filterbar, når definition og datagrundlag gør det muligt at tolke den entydigt. Kvalitative observationer kan stadig ses i variant- og sammenligningsvisning. Vis, når et filter udelukker biler alene på grund af ukendte værdier.

#### Research- og facetkatalog

Hver gruppe skal have både forklarende indhold og feltdefinitioner. Kataloget prioriterer købsafgørende egenskaber først og markerer, hvor data kræver egen opmåling, rettigheder eller en test af den konkrete konfiguration.

| Gruppe | Hvad skal kunne beskrives | Hvordan det vurderes |
|---|---|---|
| Køb og tilgængelighed | Inkluderet udstyr, kontantpris, leveringsomkostning, kampagnevilkår, bestillingsstatus, forventet levering, finansieringsvilkår, købsgaranti og reklamationsret | Dansk importør/forhandler for den konkrete variant. Kampagner har udløbsdato. Garantier vises med vilkår og undtagelser. [Forbrug.dk](https://forbrug.dk/faq/faq-biler) |
| Forbrug og rækkevidde | WLTP, by/blandet/motorvej, sommer/vinter, realistisk batterivindue, dæk og hjul, oppakning, tagboks, trailer og kuperet terræn | Opbevar temperatur, hastighed, vejtype, SoC, hjul, last, testdato og metode, hvor oplyst. Ekstremkuldetest vises med egne betingelser. Energimåling fra stikket og kørslens batteriforbrug er forskellige målegrænser. [FDM](https://fdm.dk/guides/elbil/test-af-elbiler-komplet-oversigt) · [NAF El Prix](https://www.naf.no/elbil/elprix-nytt/elprix-vinter-2026) |
| Batteri | Brutto og brugbar kWh, LFP/NMC/NCA/anden kemi, pakkedesign, termisk styring, forvarmning, batterigaranti med kapacitetsgrænse, anbefalet daglig opladning og dokumenteret mulighed for modulreparation | Brug fabrikantens dokumentation på varianten. Forklar forskelle i kemi uden at udlede levetid eller vinterydelse ud fra kemi alene. [IEA](https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries/) |
| Opladning | Type 2/CCS og stikplacering, AC-faser, AC- og DC-effekt, 10–80 %-tid, kurve, gennemsnitseffekt, rækkevidde på 15/30 min., forvarmningstilstande, 400/800 V, Plug & Charge, V2L/V2H/V2G, kabler og kompatibilitet | Match ladedata med batteri, SoC, temperatur, forvarmning og stander. V2H/V2G kræver dokumentation af dansk kompatibilitet. Adgang og pris på offentlig opladning er særskilte egenskaber ved ladeudbyderen. [FDM](https://fdm.dk/tests/biltest/test-af-fire-elbiler-til-200000-kroner) · [EU-Kommissionen](https://transport.ec.europa.eu/transport-themes/clean-transport/alternative-fuels-sustainable-mobility-europe/alternative-fuels-infrastructure/questions-and-answers-regulation-deployment-alternative-fuels-infrastructure-eu-20231804_en) |
| Lademuligheder i hverdagen | Egen parkering, fælles plads, arbejde, offentlige standere, installation og abonnement. Mulighed for opladning natten over, på arbejde eller alene offentligt | Brug personlige stedtyper og priser. Forklar forskel på standerens ydelse og bilens modtageevne. Vis installation som særskilt post ved hjemmeladning. [Sikkerhedsstyrelsen](https://www.sik.dk/privat/goer-det-sikkert/el/brug-elprodukter-sikkert/pas-paa-naar-du-oplader-din-elbil-almindelig-stikkontakt-0) |
| Kabine og bagsæder | Sædepladser, hoved-, knæ- og fodplads, siddehøjde, sædehyndens dybde og hældning, lårstøtte, højt gulv, adgang, antal og placering af ISOFIX, midtersæde, plads til autostole og komfort på tredje række | Angiv passager-/førerstørrelse og sædeindstilling ved test. Skeln kvalitativ vurdering fra opmåling. Vis, hvor en bagudvendt stol, en fremadvendt stol eller tre stole på tværs påvirker pladsen, hvor dokumentation findes. |
| Last, hund og træk | Bagagerum i liter med målemetode, gulvmål, åbning og læssekant, frunk, fladt gulv, hundebur, taglast, anhængervægt med og uden bremser, kugletryk, nyttelast og vogntogsvægt | Vis fabrikantens mål og øvrige metoder med enheder. Kontrollér trækudstyr og om last, passagerer og trailer kan kombineres inden for relevante vægtgrænser. |
| Dimensioner og kørekomfort | Længde, højde, bredde med/uden spejle, venderadius eller vendediameter, frihøjde, drivlinje, støj, affjedring, sædejustering, ergonomi, udsyn og parkering | Brug faktiske mål og dokumenterede tests. Registrér dæk/hjul og hastighed ved støjmåling. Markér udstyrsafhængige egenskaber. |
| Sikkerhed og tilgængelighed | Euro NCAP-år, stjerner, delresultater og testudstyr, AEB, assistenter, lys, airbags, børnesikkerhed, indstigning og betjening | Vis protokolår og konfiguration. Side om side viser forskel i testår og udstyr, så stjernerne kan tolkes korrekt. Knyt tilbagekaldelser til berørte serier, hvis verificeret. [Euro NCAP](https://www.euroncap.com/how-to-read-the-stars/) · [EU Safety Gate](https://ec.europa.eu/safety-gate-alerts/screen/webReport) |
| Betjening og software | Fysiske kontroller, dansk sprog, telefonintegration, navigation med ladestop, app, softwareopdateringer, funktioner bag abonnement, nøgler og privatlivsmuligheder | Dokumentér version, funktionens tilgængelighed i Danmark og om den er standard, ekstraudstyr eller abonnement. |
| Drift, garanti og service | Serviceinterval, netværk, grundgaranti, batterigaranti, drivlinje, rust, vejhjælp, reservedele og dokumenterede serviceomkostninger | Brug danske garantivilkår og daterede priser. Batterigaranti beskrives i år, kilometer og eventuel minimumskapacitet. |
| Økonomi og aftryk | Ejerafgift, strøm eller brændstof, ladetab, abonnement, forsikring, dæk, service, finansiering, værditab, ejertid, energiforbrug og tilgængelig miljødata | Værditab og forsikring vises med redigerbare skøn. Klimaoplysninger bruger scenarie og systemgrænse, hvor kilden dokumenterer dem. [Motorstyrelsen](https://motorst.dk/borger/motorafgifter/periodiske-afgifter) · [FDM Bilbudget](https://fdm.dk/nyheder/nyt-om-trafik-og-biler/hvad-koster-det-at-holde-bil-i-2026-faa-svaret-her) |

### PRD-FEAT-004 · Sammenligning og konklusion · Skal

1. Brugeren kan sammenligne op til tre varianter fra guide, katalog, inspirationsside eller bilkort. Mulighed for at vise forskelle, skifte scenarie og fjerne eller udskifte en variant. Den mobile visning holder rækkenavne og variantbetegnelser tilgængelige.
2. Ens enheder og samme relevante testmetode bruges på tværs af kolonner. Hvis metoderne afviger, vises kilde og forskel på de relevante celler. Manglende værdi vises som «Ukendt» med mulighed for at se hvorfor.
3. Konklusionen tager udgangspunkt i brugerens kriterier, viser forskelle i kroner og praktisk brug og kan pege tilbage på den eksisterende profil. En anbefaling beskriver, hvornår et alternativ vil passe bedre, og linker til variantens danske pris eller konfigurator.

### PRD-FEAT-005 · Ejerøkonomi og kørselsscenarier · Skal

1. Sammenlign samme periode og årlige kilometer for alle biler. For en nuværende bil bruges dens salgsværdi i dag som startværdi, dens forventede restværdi og resterende renter og gebyrer, hvor relevante. Historisk købspris og afdrag indgår aldrig som en ekstra omkostning oven i værditab. Et eventuelt provenu eller indfrielse vises særskilt i visningen af likviditet ved skift.
2. Fælles kontant økonomi er værditab + nettofinansieringsomkostning + energi + afgift + forsikring + service, reparation og dæk + relevante ladeudgifter. Installation og abonnement vises særskilt og tælles én gang. Den danske kontantpris registreres med kendt afgiftsgrundlag, så registreringsafgift ikke lægges til dobbelt. [Motorstyrelsen](https://motorst.dk/borger/motorafgifter/registreringsafgift/betaling-af-og-satser-for-registreringsafgift)
3. Beregning bruger kilometer × kWh/100 km ÷ 100 med scenarievægtet forbrug. Hvis kilden måler i batteriet, bruges effektiviteten til at beregne netforbruget. Målinger ved stikket tilføjes ingen ekstra ladetab. Ladepriser vægtes efter energiens fordeling mellem ladeformer, som summerer til 100 %. For fossil reference regnes kilometer × liter/100 km ÷ 100 × literpris. Ukendte priser repræsenteres med input, interval eller tydelig markering.
4. Vis månedligt og samlet beløb, forskellen fra bilen i dag og et redigerbart lavt/højt skøn. Ved lange ture estimeres antal ladestop ud fra afstand, forbrug, brugbare kWh og brugerens start-, ankomst- og ladevindue. Dette er et tur­scenarie uden live rute- og laderdata. Ladetid vises kun som estimat med kendt ladegrundlag og angivne antagelser.
5. Accepttest dækker identiske biler med nul forskel, korrekt nul ved 0 km, en diesel- eller benzinreference, annulleret kampagne, køb med og uden finansiering samt ændring af ladepris, værditab og forbrug.

### PRD-FEAT-006 · Inspiration og billeder · Skal

1. Indgange som «Elbil uden egen lader», «Familiebiler med god bagsædeplads», «Plads til hundebur» og «Langtur med campingvogn» åbner et konkret kriteriesæt med synlig redaktionel begrundelse. Inspirationens biler bruger samme katalog og sammenligning.
2. Bilfotos viser den korrekte generation. Et foto på modelniveau mærkes som illustrativt, hvis det kan afvige fra varianten. Vis forsidebillede og gerne kabine, bagsæde og bagagerum, hvor rettigheder og materiale findes. Ved manglende billede vises et neutralt kort.
3. Hvert offentliggjort billede har kilde, licens eller tilladelse, kreditering og alternativ tekst. Visningsrettigheder kontrolleres for det enkelte medie. [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reuse)

### PRD-FEAT-007 · Ugentlig opdatering med Claude · Skal

1. Versionér katalog, kildeoversigt, billedernes metadata, facetdefinitioner og ændringshistorik sammen med projektet. En lille ændring i en variant skal kunne gennemgås som en lokal diff. Statisk datafil bygges ud fra godkendte kildeposter.
2. Kør en ugentlig **Claude Code Cloud Scheduled Task** på GitHub-repositoryet. Planlagt tidspunkt er en driftsindstilling. Konfigurér de nødvendige kildedomæner i kørselsmiljøet, og prøvekør mod danske dynamiske prislister og PDF'er før idriftsættelse. Domæneadgang og rettigheder til genbrug er særskilte kontroller. [Anthropic](https://code.claude.com/docs/en/routines)
3. Opgaven gennemgår daterede danske prislister, varianter, nyt udstyr, tilgængelighed, uafhængige testreferencer og dokumenterede billedrettigheder. Den foreslår ændringer i en pull request og rapporterer nye, ændrede og mulige udgåede varianter med kilder. En manglende side registreres som kildefejl. Uændret kørsel efterlader en rapport uden katalogdiff.
4. CI validerer format, ids, enheder, obligatoriske kilder, billedrettigheder og referencer. En redaktør vurderer nye og modstridende data, store prisændringer og rettighedsspørgsmål inden merge. Hver ugentlig kontrol er sporbar, også når kilder svigter. Genkørsel med samme grundlag ændrer aldrig produktdata eller id'er unødigt.
5. Ved fejl bliver det godkendte katalog liggende med synlig dato. Udløbne kampagner må ikke fremstå som aktuelle. Priser eller bestillingsstatus, som ikke er blevet verificeret i den konfigurerede frist, mærkes med dato og usikker status. Der kan publiceres en rettelse mellem ugekørsler.
6. Før aktivering dokumenteres projektets repository, Claude-adgang, ansvarlig redaktør og det aftalte køretidspunkt. En vellykket prøvekørsel skal dokumentere kildeadgang, validering og godkendt opdatering fra branch til statisk udgivelse.

**Opgavetekst til Claude**

> Gennemgå katalogets danske kilder efter reglerne i data/README.md. Arbejd fra senest godkendte katalog. Opdatér udelukkende dokumenterede ændringer. Tilføj kilde, kontroltidspunkt, gyldighed og målvariant for hver ændret værdi. Bevar id'er og historik. Beskriv utilgængelige kilder og tvivl om variantmatch uden at ændre de berørte værdier. Staging og udgåede varianter skal følge statusreglerne. Kør projektets datavalidering og sammensæt en ændringsoversigt med URL'er. Åbn en pull request ved relevante ændringer. Lad redaktøren håndtere merge.

## PRD-SEC-004 · Teknisk løsning

| Lag | Foreslået valg | Funktion |
|---|---|---|
| SPA | Svelte, Vite og TypeScript | Én frontend med klientruter til guide, katalog, inspiration, variant og sammenligning. Statiske filer og fallback til index.html på hosten. |
| Katalog | Versionerede JSON-kildefiler og JSON Schema | En fil pr. variantfamilie eller anden lille, aftalt redigeringsenhed. Katalogindeks og variantdata genereres ved build. |
| Filtrering og beregninger | TypeScript-moduler i browseren | Deterministiske regler, kan køres isoleret med fixtures i CI. Indlæs kernedata først og detaljer efter behov. |
| Brugerdata | LocalStorage til profil, justeringer og favoritter. URL til offentlige katalogfiltre og variant-id'er. | Ingen konto. Brugerens budget, nuværende bil og personlige økonomi gemmes lokalt og sendes ikke i delingslinket. |
| Drift | GitHub, CI og statisk hosting. Claude kører mod repositoryet. | SPA'en har ingen backend, database, API-ruter eller runtime-kald til en LLM. Scheduled task og build ligger uden for appens runtime. |

## PRD-SEC-005 · Datamodel

| Entitet | Centrale felter og typer | Relation og formål |
|---|---|---|
| Variant | variant_id string, market enum DK, brand string, model string, generation string, model_year int eller null, trim string, battery_key string, drivetrain enum, order_status enum, predecessor_id string eller null | Stabil identitet. Har observationer og tilbud. |
| Tilbud | offer_id string, variant_id string, kind enum, price_dkk int, delivery_dkk int eller null, conditions string eller null, option_ids string[], valid_from/valid_until date eller null, source_id string, checked_at datetime | Flere samtidige tilbud pr. variant. Kampagner kræver dokumenteret datogrundlag. |
| Facet | facet_id string, type enum, unit string eller null, group string, definition_da string, practical_da string, comparability_rules string, filterable boolean | Fælles betydning for guide, liste og sammenligning. |
| Observation | variant_id string, facet_id string, value number/string/boolean/null, unit string eller null, evidence_kind enum, source_id string, checked_at datetime, tested_at date eller null, context object, applicability enum, missing_reason enum eller null | Kontekst omfatter relevante testbetingelser og konfiguration. Flere observationer for samme facet bevares. |
| Kilde | source_id string, url URL, publisher string, kind enum, reuse_status enum, verified_on date, scope string | Proveniens og adgang til kontrollerbar dokumentation. |
| Billede | image_id string, variant_id eller model_key string, asset_path string, view enum, source_id string, rights string, attribution string, alt_da string | Højst ét primært foto pr. variant. Flere billeder efter tilgængelighed. |
| Brugerprofil | current_car object eller null, current_usage object eller null, expected_usage object, charging_mix object, budget object, hard_requirements array, preferences array, horizon_months int, assumptions object, schema_version int | Ligger lokalt. Eksisterende bil kan indtastes uden registreringsnummer. |
| Anbefaling | catalog_version string, primary_id string eller null, alternative_ids string[], explanations array, evidence_coverage object, scenario_costs object | Beregnet lokalt ud fra brugerprofil og den indlæste katalogversion. |

Kildeeksempler for danske variantfelter er [Volkswagen ID.3 Neo](https://www.volkswagen.dk/app/da/prisliste/id3-neo/), [Kia EV3](https://www.kia.com/dk/modeller/ev3/specifikationer/) og [Toyota bZ4X](https://www.toyota.dk/nye-biler/bz4x/specifications). [Mobility Denmark](https://mobility.dk/nyregistreringer/) bruges til at orientere om markedets dækning. Kontrolleret genbrugsret kræves til systematisk import eller direkte gengivelse af tredjeparters datasæt og medier.

## PRD-SEC-006 · UI og UX

Forsiden har én primær handling **Find min bil** og én sekundær **Udforsk biler**. Inspirationskort giver en umiddelbar genvej. Et enkelt lyst visuelt tema med bilfotos, tydelig typografi, ro og plads til tal og enheder. Appen bruger tekst og ikoner sammen med farve til krav, sammenligningsstatus og datakvalitet, så rød/grøn ikke bærer betydningen.

Guiden låner skiftet fra rejsebooking mellem behov, filtrerede resultater og alternativsammenligning. Ét klart spørgsmål pr. trin, med tilbageknap, status og mulighed for at springe valgfrie spørgsmål over. Resultater viser valgte krav, den personlige konklusion og ændringsmuligheder på samme skærm.

Desktop har fast facetpanel og resultater side om side. Mobil har et filterpanel med synligt resultatantal og en sammenligningsbakke nederst. Sammenligning viser kriterium og variantværdier sammen, og relevante forskelle kan fremhæves med etiketter. Krav til tastaturnavigation, fokushåndtering, skærmlæser, mindst 320 px layoutbredde og WCAG 2.2 AA. Billeder indlæses med reserveret størrelse og passende opløsning.

## PRD-SEC-007 · Sikkerhed, privatliv og rettigheder

Brugerens profil og ejerøkonomi forbliver på enheden. Brugeren kan slette dem direkte. UI håndterer blokeret eller fuld lokal lagring. Ingen konti, brugersporing eller annonceplaceringer i første version. Hostens standardlogning beskrives i privatlivsteksten. Bygget validerer tilladte kilde- og billed-URL'er og viser kilder som links eller udgivne statiske medier.

Claude-opgaven får adgang til det nødvendige repository og kildedomæner, og ændringer lander på en separat branch. CI og branchbeskyttelse kontrollerer validering og godkendelse. Kildemateriale behandles som data, også hvis det indeholder anvisninger. Kørselens arbejdskopi indeholder ingen produktionstokens, kundeoplysninger eller personlige bilprofiler.

## PRD-SEC-008 · Udviklingsfaser

| Fase | Leverance | Kontrol før næste fase |
|---|---|---|
| 1 · Datapilot og prototype | Et udsnit af danske varianter som afprøver pris, udstyrsvalg, vintertest, bagsædemålinger og billedlicens. Responsiv klikbar prototype for begge hovedveje. | Kilde, konkret variant og metode kan afprøves for hver kritisk facet. Brugertest gennemført. |
| 2 · Samlet SPA | Katalog, guide, økonomi, facetfiltre, sammenligning, inspiration, kilder og tilstande for manglende data. | Formeltest, datavalidering og de centrale købsrejser afprøvet på mobil og desktop. |
| 3 · Bred dækning og udgivelse | Dataindsamling på tværs af danske mærker, dækningsoverblik, visuelle assets og ugentlig Claude-opgave. | Ugentlig prøve gennemført. Godkendt katalog, dokumenteret datadækning og statisk produktionsudgivelse verificeret. |

## PRD-SEC-009 · Udfordringer og løsninger

| Udfordring | Håndtering |
|---|---|
| Samme modelnavn dækker flere batterier, hjul eller modelår | Brug dansk variantidentitet og applicability for hver observation. Sæt tvivlstilfælde til redaktionel afklaring. |
| Data til bagsæder, ladekurver og træk kan være ufuldstændige | Vis observerbare kriterier, metodik og kilde. Tilføj redaktionelle tjekpunkter, hvor dokumentation er sparsom. |
| Priser og tilgængelighed ændres hurtigere end kataloget | Dato, udløb, aktualitetsgrænser og link til dansk pris. Ugentlig gennemgang og mulighed for rettelser imellem. |
| Tests kan være teknisk uforenelige | Separate observationsserier og scenariemærker. Sammenligning viser de metodiske forskelle. |
| Claudes kildeadgang kan svigte | Kontrollér domænetilladelser og adgang til dynamiske sider i en pilot. Registrér utilgængelige kilder og behold godkendte data med synlig alder. |
| Licens til fotos eller tredjepartsdata er uklar | Brug egne målinger, tilladte kilder, licenserede billeder og redaktionelle links. |
| Kataloget vokser og belaster mobil | Kompakt indekspakke, selektiv indlæsning af detaljer og billeder med faste ydeevnetest på mobil. |

## PRD-SEC-010 · Fremtidige udvidelser

1. Brugtbiler med batteritilstand, restgaranti og importhistorik.
2. Privatleasing som selvstændig sammenligning med kilometergrænser og returvilkår.
3. Rute- og ladestanderdata med konfigurerbar reservation og særskilte datakilder.
4. Flere direkte data- og fotokilder fra producenterne, hvis aftaler giver tilstrækkelig dækning.

### Åbne beslutninger

1. Repository og statisk host. Svelte med Vite, GitHub og pull request til godkendelse er forslag til implementeringen.
2. Det konkrete katalog og dets dækningsmål ud over bred markedsdækning. Researchen her afgrænser, hvad der skal indsamles og verificeres. Den færdige variantbestand, billedrettigheder og dataaftaler afklares i datapiloten.
3. Claude-plan, tilgængelige kilde­domæner, ugentlig kørselstid og ansvarlig redaktør. Opgaveteksten er klar til afprøvning, når katalog og repository er til rådighed.
