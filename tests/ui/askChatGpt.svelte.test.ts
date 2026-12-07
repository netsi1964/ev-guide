// @vitest-environment jsdom
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import AskChatGpt from '../../src/components/AskChatGpt.svelte';
import { idx } from '../../src/lib/state.svelte';

vi.mock('../../src/lib/state.svelte', async () => {
  const { CatalogIndex } = await import('../../src/lib/catalog');
  const { defaultProfile } = await import('../../src/lib/profile');
  const { load } = await import('../../scripts/build-catalog');
  const data = load(join(__dirname, '..', 'fixtures', 'demo')) as unknown as import('../../src/lib/types').Catalog;
  const catalog = { ...data, catalog_version: 'test', generated_at: '', demo: true };
  const profile = defaultProfile();
  profile.horizon_months = 61;
  profile.answers = { seats: 17, imp_seats: 'requirement' };
  return { idx: new CatalogIndex(catalog), app: { profile }, catalog, today: '2026-11-29' };
});

test('ChatGPT sender kun profilafledte felter, når brugeren vælger det', async () => {
  const user = userEvent.setup();
  const vehicle = idx.catalog.variants.find((v) => v.status === 'active')!;
  render(AskChatGpt, { props: { ids: [vehicle.variant_id] } });
  await user.click(screen.getByRole('button', { name: 'Se prompten, der sendes' }));
  const checkbox = screen.getByRole('checkbox', { name: /Send min profil med/ });
  const preview = () => (screen.getByRole('textbox', { name: 'Prompt til ChatGPT' }) as HTMLTextAreaElement).value;
  const car = () => JSON.parse(preview().match(/<cars>\n([^\n]*)\n<\/cars>/)![1])[0];
  const expectOptOut = () => {
    expect(preview()).toContain('<profile>\nnull\n</profile>');
    expect(preview()).not.toContain('Mindst 17 sæder');
    expect(car()).toEqual(expect.objectContaining({ price_dkk: expect.any(Number), facts: expect.any(Object) }));
    for (const key of ['monthly_cost_dkk', 'total_cost_dkk', 'cost_horizon_months', 'meets_requirements']) expect(car()).not.toHaveProperty(key);
  };
  expectOptOut();
  await user.click(checkbox);
  expect(preview()).toContain('Mindst 17 sæder');
  expect(car()).toEqual(expect.objectContaining({ monthly_cost_dkk: expect.any(Number), total_cost_dkk: expect.any(Number), cost_horizon_months: 61, meets_requirements: expect.stringContaining('Mindst 17 sæder') }));
  await user.click(checkbox);
  expectOptOut();
});
