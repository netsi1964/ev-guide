# Opgave: Redesign af Elbil-guiden

Lav et komplet redesign-udkast af webappen **Elbil-guiden** – en dansk, uafhængig guide til at vælge og sammenligne elbiler, der er til salg i Danmark. Udkastet skal dække **alle skærme, tilstande og komponenter** beskrevet nedenfor, så det kan implementeres direkte i den eksisterende app uden at miste funktionalitet.

Al tekst i designet skal være på **dansk**. Brug de rigtige tekster og eksempeldata fra denne beskrivelse – ikke lorem ipsum, og opfind ikke bilmodeller, priser eller tal.

---

## 1. Produktet i én sætning

Elbil-guiden hjælper almindelige danske bilkøbere med at finde den elbil, der passer til deres kørsel, opladning, familie og økonomi – og viser for hvert eneste tal, hvor det kommer fra, og hvor sikkert det er.

**Målgruppe:** voksne bilkøbere uden teknisk baggrund, ofte førstegangskøbere af elbil. Mange bruger mobil; en del sammenligner på iPad/desktop.

**Brugerens tre hovedopgaver:**
1. «Hvilken bil passer til mig?» → guidet spørgeforløb med anbefaling (Find min bil)
2. «Vis mig hvad der findes» → filtrér og bladr i alle biler (Udforsk biler)
3. «Hvad er forskellen?» → sammenlign op til 3 varianter side om side (Sammenlign)

## 2. Designprincipper (skal styre alle valg)

1. **Tillid før salg.** Ingen reklame-æstetik, ingen «Køb nu». Tonen er rolig, saglig og hjælpsom – som en kyndig ven, ikke en forhandler.
2. **Evidens er synlig, men ikke larmende.** Hvert tal har en evidenstype (se §6). Den skal kunne ses ved et blik og uddybes ved klik – uden at gøre tabeller uoverskuelige.
3. **«Ukendt» er en ærlig værdi.** Manglende data vises tydeligt som «Ukendt», aldrig som tomt felt eller 0. Ukendt må aldrig ligne et godt eller dårligt resultat.
4. **Penge er skøn.** Månedlige omkostninger er beregnede skøn med antagelser, brugeren kan rette. Designet skal signalere «skøn» (fx «ca.», antagelser lige ved tallet).
5. **Tilgængelighed:** WCAG 2.2 AA. Kontrast 4.5:1 for tekst, 3:1 for kontrolkanter, fokusring og tilstandsfyld. Touch-mål mindst 44×44 px. Alt kan betjenes med tastatur. Farve er aldrig eneste bærer af information (brug også ikon/tekst).
6. **Mobil først**, men tabeller og sammenligning skal fungere rigtigt godt på tablet og desktop.
7. **Privatliv:** ingen konti, ingen sporing. Profilen gemmes kun i brugerens browser. Designet må ikke foreslå login, nyhedsbrev, cookiebanner-mønstre eller deling af personlige data.

## 3. Teknisk ramme (designet skal kunne bygges med dette)

- Svelte 5 + Tailwind CSS v4. Farver og typografi defineres som design-tokens (CSS-variabler).
- Interaktive komponenter er **UI SDK** (headless, ui-sdk.dev): Button, Checkbox, Radio Group, Select, Combobox, Number Input, Input, Slider, Progress, Collapsible, Alert Dialog, Separator, Label/Field. Design gerne deres tilstande (hover, fokus, valgt, deaktiveret, åben, ugyldig) – de har data-attributter til styling (`data-checked`, `data-open`, `data-highlighted`, `data-disabled` …).
- Ikke-interaktive byggeklodser: kort (Card), badge, tabel, notits/advarsel (Alert).
- Ikoner: Lucide.
- Appen kører også som **Claude-Artifact** i en iframe: ingen pop-up-vinduer, ingen print-knap, ingen afhængighed af eksterne skrifttyper ud over Google Fonts (eller selvhostet).
- Nuværende tema er kun lyst. **Lever både lyst og mørkt tema**, eller begrund et bevidst valg af ét.

## 4. Globale elementer (på alle sider)

### 4.1 Hovedmenu (header, klæber øverst)
- Logo: lyn-ikon + «Elbil-guiden» (link til forsiden).
- Menupunkter: «Find min bil», «Udforsk biler», «Inspiration», «Sammenlign», «Dækning og kilder». Aktiv side markeres.
- Mobil: menuen skal fungere på 360 px bredde (i dag ruller den vandret – find en bedre løsning).
- «Spring til indhold»-link for tastaturbrugere.

### 4.2 Sammenligningsbakke (fast i bunden)
- Vises når brugeren har valgt 1–3 varianter til sammenligning, og man ikke står på Sammenlign-siden.
- Indhold: «Sammenlign (2/3):», et mærke pr. valgt variant med fjern-knap (×), og knappen «Åbn sammenligning».
- Fejltilstand: forsøg på at tilføje en 4. variant giver beskeden «Du kan højst sammenligne 3 varianter. Fjern en først.»
- Variantnavne er lange (fx «Hyundai Ioniq 5 N N 84 kWh 478 kW (op til 650 hk med N Grin Boost)») – design afkortning.

### 4.3 Ansvarsfraskrivelse (modal ved første besøg)
- Titel «Før du bruger Elbil-guiden», intro, 5 punkter (ingen garanti for data; ikke rådgivning; intet ansvar i det omfang dansk ret tillader; ChatGPT-svar er ikke en del af guiden), én knap «Jeg forstår og accepterer». Kan ikke lukkes med Esc eller klik udenfor. Lille tekst: «Teksten kan altid læses igen under «Dækning og kilder»».
- Skal virke på mobil (lang tekst → rulbar).

### 4.4 Notitser
- Info-notits (fx «Pilot: tyve mærker er gennemgået (266 varianter) …») og advarsel (fx «Lokal lagring er blokeret – din profil gemmes ikke.»).
- Demo-banner øverst, hvis kataloget kun indeholder demodata.

## 5. Skærme

For hver skærm: design **mobil (390 px), tablet (1024 px) og desktop (1440 px)** og de nævnte tilstande.

### 5.1 Forside
- Overskrift «Find den rigtige elbil til din hverdag», info-notits om katalogets dækning med link «Se dækning og kilder».
- Undertekst: «Vælg ud fra din kørsel, din opladning og din økonomi. Alle anbefalinger kan efterprøves med kilder og antagelser.»
- To primære handlinger: «Find min bil» (primær) og «Udforsk biler» (sekundær).
- Sektion «Inspiration» med 4 indgangskort: «Elbil uden egen lader», «Familiebiler med god bagsædeplads», «Plads til hundebur», «Langtur med campingvogn» – hver med kort begrundelse. I dag bruges emoji som ikoner; foreslå noget bedre.
- Fod-tekst: «Ingen konti, ingen sporing. Din profil og økonomi gemmes kun på din egen enhed.»
- Overvej at vise katalogets størrelse som tillidssignal (266 varianter, 16 mærker, kilder pr. tal).

### 5.2 Find min bil (guidet forløb, 8 trin)
Fælles: «Trin X af 8» + fremdriftslinje, ét trin ad gangen i et kort, knapperne «Tilbage», «Næste» (på sidste spørgetrin «Se resultat») og «Spring over» på de valgfrie trin (familie, parkering, prioriteter). Alle felter kan stå tomme = «Ved ikke».

1. **Din kørsel i dag** – afkrydsning «Jeg har ingen bil i dag (førstegangskøber)» (springer trinnet over). Felter: km pr. år, længste almindelige tur. Afkrydsning «Brug min nuværende bil som økonomisk reference» åbner et ekstra panel «Nuværende bil (ingen nummerplade nødvendig)» med: drivmiddel (Benzin/Diesel/Hybrid/Elbil), salgsværdi i dag, forventet restværdi, forbrug (l eller kWh/100 km), afgift, forsikring, service, dæk, resterende renter – 9 felter i 2 kolonner.
2. **Forventet kørsel fremover** – valg mellem «Indtast km pr. år» og «Beregn ud fra typisk uge + ekstra ture» (med live-beregnet «Beregnet: 21.600 km/år»). Længste tur. To skydere: «Andel motorvej» og «Andel vinterkørsel» (0–100 %). Ejertid: 24/36/48/60/72 måneder.
3. **Budget** – højeste kontantpris; nettofinansieringsomkostning med hjælpetekst.
4. **Opladning** – fordeling i % mellem Hjemme, Arbejde, Offentlig AC og Hurtigladning med summen som tydelig status (✓ Sum: 100 % / ✗ Sum: 90 % – «Næste» deaktiveret indtil 100 %). Fold-ud «Priser pr. kWh (skøn – ret til dine egne)» med 4 prisfelter. Installation af ladeboks og ladeabonnement (vises særskilt i økonomien). **Design en bedre fordelings-kontrol** end fire talfelter.
5. **Familie, sæder og bagage** – antal sæder, ISOFIX-pladser, bagagerum (liter, med eksempler), afkrydsning «Høje bagsædepassagerer».
6. **Parkering og træk** – maks. bredde/længde/højde (mm), trækvægt (kg), afkrydsning «Min længste tur skal kunne køres uden ladestop om vinteren».
7. **Hvad betyder mest?** – for 6 ønsker (hurtig opladning, vinterrækkevidde, Euro NCAP, bagsædeplads, effektivitet, lille vendediameter) vælges «Krav», «Præference» eller «Uden betydning». Design dette som en overskuelig matrix i stedet for 6 dropdowns.
8. **Dit resultat**
   - Linje: «Katalogversion … Samme input og katalog giver altid samme resultat. Ingen betalte placeringer.»
   - Opsummering: «Dine krav» og «Præferencer» (lister), evt. «Godkendte lempelser» med «Fortryd lempelser», «Vurderbare præferencer: 4 af 6», advarsel «⚠ Manglende oplysninger kan ændre rangeringen».
   - **Hovedanbefaling** (fremhævet kort): rolle-mærke «Anbefaling», navn, pris, månedlig omkostning og total over ejertiden, «Vigtigste grunde», «Kompromiser», «Antagelser», «Tjek på prøveturen», fold-ud «Beregningsgrundlag» (tabel: værditab, finansiering, energi (kWh), afgift, forsikring, service og dæk, installation, abonnement, i alt), link «Se kilder og metode for hver værdi», knap «Sammenlign».
   - «Reelle alternativer»: mindre kort med samme struktur og eget rolle-mærke, fx «Lavere månedlig omkostning (412 kr./md. billigere)».
   - Tom-tilstand «Ingen egnede biler»: forklaring + forslag til lempelser, hver med konsekvens-tekst og knap «Godkend lempelse».
   - Fold-ud-lister: «Biler der mangler dokumentation (N)» og «Biler der ikke opfylder dine krav (N)» med årsag pr. bil.
   - Destruktiv knap «Start forfra og slet profil».

### 5.3 Udforsk biler (filtre + resultatgitter)
- **Filterpanel** (desktop: venstre kolonne der følger med ved rulning og selv kan rulles; mobil: skjult bag knappen «Filtre (3) · 42 resultater»):
  - Søg mærke eller model (tekst), Maks. pris (kr.).
  - Fremhævede talfiltre: Vinterrækkevidde (mindst, km), Hurtigladning 10–80 % (højst, min), Bagagerum (mindst, l), Anhængervægt (mindst, kg). Pladsholder viser katalogets interval (fx «249–1330»); er der ingen data: deaktiveret felt med «Ingen data endnu».
  - Under hvert filter: fold-ud «Hvad betyder det?» (Definition / I praksis / Sammenlignelighed).
  - Fold-ud «Avancerede filtre»: 28 egenskaber i 8 grupper – Forbrug og rækkevidde, Batteri, Opladning, Kabine og bagsæder, Last/hund/træk, Dimensioner og kørekomfort, Sikkerhed og tilgængelighed, Økonomi og aftryk. Typer: tal (min/maks), ja/nej (afkrydsning), valgliste (flere afkrydsninger, fx batterikemi LFP/NMC).
  - Knapper «Nulstil filtre» og «Kopiér link» + forklaring «Filtre i forskellige grupper kombineres med OG; flere valg i samme gruppe med ELLER.»
- **Resultatområde:** «42 resultater» (annonceres for skærmlæser), sortering (Pris lav→høj, Pris høj→lav, Vinterrækkevidde, Navn), aktive filtre som fjernbare mærker, info «ℹ 3 bil(er) udelukkes alene fordi en filterværdi er ukendt».
- Tom-tilstand: «Ingen biler matcher.» + «Hvis du fjerner «Pris højst 200.000 kr.», får du 12 resultat(er).» + knap.
- **Bilkort** (genbruges på Forside/Inspiration/Resultat): foto (16:9) med mærket «Illustrativt foto» og fotokredit, eller neutral pladsholder «Billede mangler» (mange biler mangler foto – den skal se pæn ud); navn (link); «Nuværende · 2027 · forhjulstræk»; pris med evt. «(levering ukendt)», «Prisliste udløbet» (advarsel) eller «Kampagne til 31-12-2026»; 3 nøgletal (Vinterrækkevidde, Hurtigladning 10–80 %, Bagagerum) hvor «Ukendt» er almindeligt; knapperne «+ Sammenlign» / «✓ I sammenligning» og «Detaljer».

### 5.4 Inspiration
- Vælger med de 4 indgange (knapper/faner), valgt indgang markeret.
- Valgt indgang: titel, «Redaktionel begrundelse: …», liste over kriterier, «N bil(er) udelades, fordi en værdi er ukendt», gitter med bilkort.
- Tom-tilstand og start-tilstand («Vælg en indgang ovenfor …»).

### 5.5 Variantside (detaljer for én bil)
- Overskrift = fuldt variantnavn; undertitel «Nuværende · årgang ukendt · batteri 81,4 kWh · firhjulstræk»; stort foto med fuld kreditering (fotograf, licens-link, «Wikimedia Commons», «Viser modellen; kan afvige fra den konkrete variant»).
- Evt. notits «Denne variant er udgået …».
- Knap «Sammenlign».
- **Pris:** stor pris, «inkl. levering» / «(leveringsomkostning ukendt)», «kontrolleret 2026-11-30». Tabel over tilbud: type (Listepris / Kampagne / Kampagne – kræver finansiering), pris, gyldighed (fra → til), vilkår (lang tekst), status (✓ Gældende / ⌛ Udløbet / «Prisliste udløbet – pris ikke bekræftet»). «Bestillingsstatus: kan bestilles / annonceret / udgået».
- **Ejerøkonomi:** «5.422 kr. pr. måned · 195.210 kr. i alt (skøn …)», link «Tilpas din profil», advarsler som «⚠ Vinterforbrug ukendt – sommerforbrug bruges».
- **8 grupper af egenskaber**, hver som tabel: Egenskab (+ fold-ud «Forklaring»), Værdi, Evidens (mærke), Kilde og kontekst (udgiver-link, «kontrolleret dato», anvendelighed som «gælder præcis denne variant» / «modelniveau», og målebetingelser som «test_temp: -7 °C»). Én egenskab kan have flere observationer fra forskellige kilder. Mange rækker er «Ukendt – Ingen observation i kataloget.» Tabellerne er brede – **design en mobilvenlig visning** (fx stablede rækker).

### 5.6 Sammenlign (op til 3 varianter)
- Tom-tilstand: «Du har ikke valgt nogen varianter endnu …» med links.
- Værktøjslinje: «Vis kun forskelle» (afkrydsning), «Scenarie» (Lavt omkostningsskøn / Middel / Højt omkostningsskøn), «Tilføj variant» (søgefelt med forslag – 266 varianter).
- **Konklusion ud fra dine kriterier:** pr. bil: navn, status (✓ Opfylder dine krav / ✗ Opfylder ikke: … / ? Mangler dokumentation: …), månedlig omkostning, mærket «Laveste månedlige omkostning» eller «+412 kr./md. mere end billigste», og «± kr./md. ift. din nuværende bil». Forklarende småtekst med link «Ret profil».
- **Få en second opinion:** kort forklaring, afkrydsning «Send min profil med …» (fra som standard), knap «Åbn sammenligning i ChatGPT», evt. «Prompten er for lang til et link og kopieres i stedet», kvitteringsboks med 3 trin (⌘V/Ctrl+V), fejlboks hvis kopiering blev afvist, fold-ud «Se prompten, der sendes» (stort tekstfelt).
- **Alle kriterier (tabel):** kolonner = biler (navn som link + fjern-knap), rækker = Pris, Månedlig omkostning, Samlet (36 mdr.) og derefter de 8 grupper som mellemoverskrifter med 28 egenskaber. Celler: værdi + evidensmærke; «Ukendt» med fold-ud forklaring; «Metode: …» når testbetingelser afviger mellem bilerne. Rækker med forskelle fremhæves (i dag gul baggrund + teksten «Gule rækker viser forskelle»). Første kolonne klæber ved vandret rulning. **Design en mobilløsning** for 3 kolonner på 390 px.

### 5.7 Dækning, kilder, ansvar og privatliv
- Ansvarsfraskrivelse (samme 5 punkter som modalen).
- Katalogets dækning: katalogversion, kildedato, gennemgåede mærker (lang liste med noter som «Tesla (blokeret)»), note om manglende mærker, «Væsentlige huller» (lang punktliste), «266 varianter, 3.104 observationer».
- Kilder: tabel (udgiver-link, type, brug, kontrolleret, omfang – lang tekst), ca. 75 rækker.
- Fotokreditering: liste over ca. 33 fotos med fotograf og licens.
- Evidenstyper: forklaring af de 4 typer.
- Privatliv: tekst + «Slet min gemte profil» med indbygget bekræftelse («Er du sikker?» – «Ja, slet» / «Annullér»).

### 5.8 Fejlside
- «Siden findes ikke» + link til forsiden. «Linket peger på en variant, der ikke findes i kataloget» på variantsiden.

## 6. Datasprog, som designet skal rumme

- **Evidenstyper** (mærke ved hvert tal): Fabriksoplysning (importør/producent), Uafhængig måling (test med betingelser), Estimat (beregnet/overført), Demodata (fiktiv – skal ligne en advarsel). Ikonerne er i dag emoji (🏭 🔬 ≈ ⚠) – foreslå et konsistent ikonsæt.
- **Anvendelighed:** gælder præcis varianten / tilsvarende variant / kun modelniveau.
- **Prisstatus:** gældende, kampagne med udløbsdato, udløbet prisliste.
- **Bestillingsstatus:** kan bestilles, annonceret (levering 2027), udgået.
- **Euro NCAP-stjerner** (0–5) med testår.
- **Krav-status:** opfylder (✓), opfylder ikke (✗), mangler dokumentation (?).
- Tal skrives dansk: «174.990 kr.», «81,4 kWh», «22.000 km/år», «2026-11-30».
- Ekstremer at teste layout med: variantnavn på 80+ tegn, pris «1.104.900 kr.», 28 rækker med «Ukendt», 0 resultater, 266 resultater.

## 7. Leverancer

1. **Visuel retning:** 2 korte bud (moodboard/stilprøve) med begrundelse ud fra principperne i §2 – vælg og udfold ét.
2. **Design-tokens:** farver (lyst + mørkt), semantiske farver (succes, advarsel, fejl, info, «forskel»-fremhævning), typografi-skala, afstande, radius, skygger.
3. **Komponentark** med alle tilstande: knapper (primær, sekundær, kontur, spøgelse, destruktiv, link; små/store/ikon), tekst- og talfelt, select, combobox med forslag, afkrydsning, radio, skyder, fremdrift, fold-ud, modal, notits/advarsel, mærker (evidens, pris, status), bilkort, tabelrække (med evidens, ukendt, forskel), sammenligningsbakke, kandidatkort.
4. **Alle skærme fra §5** i mobil, tablet og desktop, inkl. de nævnte tomme, fejl- og fold-ud-tilstande.
5. **Korte noter** pr. skærm om interaktion, fokusrækkefølge og hvad der ændrer sig mellem brudpunkter.

## 8. Rammer – hvad må ikke ændres

- Ingen funktion må forsvinde. Nye funktioner må foreslås, men skal markeres tydeligt som **forslag**.
- Navne på menupunkter, egenskaber og evidenstyper bevares (forbedret ordlyd må foreslås separat).
- Ingen mørke mønstre: ingen falsk knaphed, ingen forvalgte afkrydsninger der deler data, ingen skjulte omkostninger.
- Ingen opfundne data i designet – brug eksemplerne her, eller marker dem som pladsholdere.

## Succeskriterier

- [ ] Alle 8 skærme + globale elementer er designet i 3 bredder.
- [ ] Hver tilstand nævnt i §4–5 (tom, fejl, ukendt, udløbet, åben/lukket, deaktiveret) har et design.
- [ ] Evidens, «Ukendt» og «skøn» er visuelt konsistente på tværs af skærme.
- [ ] Tabeller (variantside, sammenligning) har en brugbar mobilvisning.
- [ ] Kontrast og touch-mål overholder §2.5; fokus er synligt overalt.
- [ ] Alt kan bygges med komponenterne i §3.
