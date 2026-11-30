// @vitest-environment jsdom
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/svelte/agent';
import { flushSync } from 'svelte';
import { beforeEach, describe, expect, test } from 'vitest';
import Disclaimer from '../../src/components/Disclaimer.svelte';
import Form from './Form.svelte';

const agent = createAgent();

function setup() {
  const values = $state({ km: 15000 as number | null, fuel: 'petrol' as 'petrol' | 'ev', diff: false, mode: null as string | null, share: 0.3, picked: [] as string[] });
  render(Form, { props: { values } });
  return values;
}

describe('UI SDK-wrappers', () => {
  test('felter har navne, og hjælpeteksten beskriver talfeltet', () => {
    setup();
    const km = screen.getByRole('textbox', { name: 'Km pr. år' });
    expect(km.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(km.getAttribute('aria-describedby')!.split(' ')[0])?.textContent).toBe('Fx 15.000');
    expect(screen.getByRole('combobox', { name: 'Drivmiddel' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Vis kun forskelle' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Beregn ud fra uge' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Andel motorvej' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Tilføj variant' })).toBeTruthy();
  });

  test('tastatur: mellemrum afkrydser, pile vælger radio', async () => {
    const values = setup();
    const user = userEvent.setup();
    screen.getByRole('checkbox', { name: 'Vis kun forskelle' }).focus();
    await user.keyboard(' ');
    expect(values.diff).toBe(true);
    await user.click(screen.getByRole('radio', { name: 'Indtast km' }));
    await user.keyboard('{ArrowDown}');
    expect(values.mode).toBe('week');
  });

  test('talfeltet giver tal (ikke tekst) og null, når det tømmes', async () => {
    const values = setup();
    const user = userEvent.setup();
    const km = screen.getByRole('textbox', { name: 'Km pr. år' });
    await user.clear(km);
    await user.type(km, '22000');
    await user.tab();
    expect(values.km).toBe(22000);
    await user.clear(km);
    await user.tab();
    expect(values.km).toBeNull();
  });

  test('en agent kan finde og ændre hvert felt', async () => {
    const values = setup();
    const components = agent.snapshot().filter((e) => !e.offPage && e.component !== 'more');
    for (const e of components) expect(e.label, `${e.component} ${e.ref} har intet navn`).toBeTruthy();
    const labels = components.map((e) => e.label);
    for (const l of ['Km pr. år', 'Drivmiddel', 'Vis kun forskelle', 'Andel motorvej', 'Tilføj variant']) expect(labels).toContain(l);

    const result = await agent.act({
      steps: [
        { ref: 'Km pr. år', action: 'setValue', args: [30000] },
        { ref: 'Drivmiddel', action: 'setValue', args: ['Elbil'] },
        { ref: 'Vis kun forskelle', action: 'setChecked', args: [true] },
        { ref: 'Andel motorvej', action: 'setValue', args: [0.5] },
        { ref: 'Tilføj variant', action: 'setValue', args: ['Škoda Elroq'] },
      ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    flushSync();
    expect(values).toMatchObject({ km: 30000, fuel: 'ev', diff: true, share: 0.5, picked: ['b'] });
  });
});

describe('Ansvarsfraskrivelse', () => {
  beforeEach(() => localStorage.clear());

  test('vises ved første besøg, kan ikke lukkes med Escape, og accepten huskes', async () => {
    const user = userEvent.setup();
    render(Disclaimer);
    flushSync();
    const dialog = await screen.findByRole('alertdialog', { name: 'Før du bruger Elbil-guiden' });
    await user.keyboard('{Escape}');
    expect(dialog.isConnected).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Jeg forstår og accepterer' }));
    expect(localStorage.getItem('elbil-guide:disclaimer-accepted:v1')).toBe('1');
  });

  test('vises ikke, når den er accepteret', () => {
    localStorage.setItem('elbil-guide:disclaimer-accepted:v1', '1');
    render(Disclaimer);
    flushSync();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
