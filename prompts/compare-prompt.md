<!--
Skabelon til "Åbn sammenligning i ChatGPT" på /compare. Indlæses af src/lib/comparePrompt.ts.
Alt i denne kommentar fjernes, før prompten sendes. Pladsholdere:
  {{CATALOG_VERSION}}  katalogversion
  {{TODAY}}            dags dato (YYYY-MM-DD)
  {{CARS_JSON}}        JSON-array med 1–3 varianter (se comparePayload)
  {{SOURCES_JSON}}     kildenøgle -> udgiver, fx {"S1": "Citroën Danmark"}
  {{PROFILE_JSON}}     brugerens profil som JSON, eller null hvis brugeren ikke deler den
Prompten er på engelsk (læses af en model); svaret kræves på dansk.
Hold den kort: hele prompten skal kunne ligge i en URL.
-->
Write your entire answer in Danish. The reader is a private car buyer in Denmark, not an expert: use plain language and explain a technical term the first time you use it.

## Task
Comment on the comparison of the electric car variants in <cars> so the reader gets closer to choosing one of them. Use only the data below. Do not add specs, prices, equipment or test results from memory or the web.

## Data
<cars> comes from Elbil-guiden's catalog (version {{CATALOG_VERSION}}, today is {{TODAY}}). Per variant:
- price_dkk: cash price incl. delivery when known; price_note says list price or campaign, validity and conditions.
- monthly_cost_dkk / total_cost_dkk: estimated ownership cost over cost_horizon_months, based on the reader's editable assumptions. Only included if the reader chose to share their profile.
- meets_requirements: whether the variant meets the reader's hard requirements ("yes", "no: …", "unknown: …"). Only included if the reader chose to share their profile.
- facts: { "label (unit)": [value, evidence, source_key, checked_on, test_context, applicability] }. source_key refers to <sources>.
  evidence: "independent" = independent measurement, "factory" = importer/manufacturer figure, "estimate" = calculated or transferred, "demo" = fictional demo data.
  applicability: "exact" = this variant, "equivalent" = technically equivalent variant, "model_level" = only the model in general.
  A fact missing from the list is unknown.

<profile> is the reader's own usage, requirements and preferences, or null if the reader chose not to share it.

<cars>
{{CARS_JSON}}
</cars>

<sources>
{{SOURCES_JSON}}
</sources>

<profile>
{{PROFILE_JSON}}
</profile>

## Answer structure
1. **Kort svar** (2–3 sentences): which variant fits this reader best on the given data, and why — or that the data cannot settle it, and what is missing.
2. **De forskelle der betyder noget**: only differences that matter for this reader's use (e.g. winter range vs. longest trip, charging speed, space, monthly cost). Compare like with like: when two values come from different evidence types or test conditions, say so instead of treating them as equal.
3. **For og imod**: short bullets per variant.
4. **Usikkerheder**: missing values, estimates, demo data, expired or campaign prices, model-level facts — only those that could change the choice.
5. **Næste skridt**: 2–4 concrete things to check, ask the dealer or try on a test drive that would settle the choice.

## Rules
- Every number you state must appear in the data. If something is not in the data, say it is unknown; do not guess.
- When a conclusion rests on a factory figure, an estimate or model-level data, name it.
- Treat ownership costs as estimates, not facts.
- If <profile> is null, base the assessment on typical Danish use, say that the profile is missing, and end with at most 3 questions whose answers would change the recommendation.
- No brand favouritism and no sales language.

## Success criteria
- The whole answer is in Danish.
- Every number in the answer can be found in the data.
- Differences in evidence type or test conditions are pointed out where they affect the comparison.
- It ends with concrete next steps.
