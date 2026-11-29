# Ugentlig opdatering med Claude (PRD-FEAT-007)

Opsætningen sker i driftsmiljøet (ikke i appens runtime). Appen har ingen backend og ingen LLM-kald.

## Før aktivering – udfyldes og dokumenteres
| Punkt | Værdi |
|---|---|
| Repository | _(udfyldes)_ |
| Claude-adgang (Scheduled Task) | _(udfyldes)_ |
| Ansvarlig redaktør | _(udfyldes)_ |
| Køretidspunkt (driftsindstilling) | _(udfyldes)_ |
| Tilladte kildedomæner i kørselsmiljøet | _(udfyldes efter pilot)_ |

En prøvekørsel skal dokumentere kildeadgang (dynamiske prislister og PDF'er), validering og godkendt opdatering fra branch til statisk udgivelse.

## Opgavetekst til Claude
> Gennemgå katalogets danske kilder efter reglerne i data/README.md. Arbejd fra senest godkendte katalog. Opdatér udelukkende dokumenterede ændringer. Tilføj kilde, kontroltidspunkt, gyldighed og målvariant for hver ændret værdi. Bevar id'er og historik. Beskriv utilgængelige kilder og tvivl om variantmatch uden at ændre de berørte værdier. Staging og udgåede varianter skal følge statusreglerne. Kør projektets datavalidering og sammensæt en ændringsoversigt med URL'er. Åbn en pull request ved relevante ændringer. Lad redaktøren håndtere merge.

## Flow
1. Task kører mod seneste godkendte `main`, ændringer lander på separat branch og pull request.
2. CI (`.github/workflows/ci.yml`) validerer format, ids, enheder, kilder og billedrettigheder, kører tests og bygger.
3. Redaktøren vurderer nye/modstridende data, store prisændringer og rettigheder og merger.
4. Merge til `main` udløser statisk build; hosten publicerer atomisk. Ved fejl bliver det godkendte katalog liggende med synlig dato.
5. Uændret kørsel efterlader en rapport uden katalogdiff. Kildefejl registreres i rapporten.
6. Branchbeskyttelse: kræv grøn CI og redaktørgodkendelse. Arbejdskopien må ikke indeholde produktionstokens eller persondata.
