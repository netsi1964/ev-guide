# Noter til kodeagenter

## UI-komponenter (UI SDK)

Appens interaktive komponenter er bygget på [UI SDK](https://ui-sdk.dev) (`@ui-sdk/svelte` + `@ui-sdk/core`) med egne
Tailwind-styles i `src/lib/components/ui/*`. Siderne importerer altid derfra, ikke direkte fra `@ui-sdk/*`.

- Før du ændrer eller tilføjer komponenter: følg skill'en i `node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md`, og læs
  `node_modules/@ui-sdk/svelte/docs/llms.txt` og den enkelte komponents side i `docs/components/`.
- Byg ikke selv `role="dialog"`, `listbox`, `radiogroup` osv. i markup; brug UI SDK-komponenten.
- Tal-felter bruger `NumberInput` (værdien er `number | null`), ikke `<Input type="number">`.
- Tests: `tests/ui/` (jsdom + Testing Library) dækker wrappers, en agent-test (`createAgent`) og ansvarsfraskrivelsen.
