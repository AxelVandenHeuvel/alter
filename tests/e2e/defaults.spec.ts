import { ask, expect, test, waitForIdle } from './fixtures';

const STARTERS = ['Create a dark mode', 'Show just the article', 'Make the text bigger', 'Hide ads and pop-ups'];

test('the defaults are listed when Alter opens, and edited in Settings', async ({ panel }) => {
  const defaults = panel.getByTestId('defaults');
  await expect(defaults.locator('.default-chip')).toHaveText(STARTERS);

  // Edit opens Settings ready to add one.
  await defaults.getByRole('button', { name: 'Edit' }).click();
  const section = panel.getByTestId('defaults-settings');
  await expect(section.getByLabel('New default')).toBeFocused();

  await section.getByLabel('New default').fill('Use a serif font');
  await section.getByRole('button', { name: 'Add' }).click();
  await section.getByRole('button', { name: 'Remove “Make the text bigger”' }).click();
  await section.getByLabel('Edit “Hide ads and pop-ups”').fill('Hide pop-ups');
  await section.getByLabel('Edit “Hide ads and pop-ups”').press('Enter');
  const rows = section.getByTestId('default-row').getByRole('textbox');
  await expect.poll(() => rows.evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value))).toEqual([
    'Create a dark mode',
    'Show just the article',
    'Hide pop-ups',
    'Use a serif font',
  ]);
  // Saved: each row is now named for its new text.
  await expect(section.getByLabel('Edit “Hide pop-ups”')).toBeVisible();

  await panel.getByRole('button', { name: 'Back' }).click();
  await expect(defaults.locator('.default-chip')).toHaveText(['Create a dark mode', 'Show just the article', 'Hide pop-ups', 'Use a serif font']);
});

test('removing every default leaves a way back to the suggested ones', async ({ panel }) => {
  await panel.getByTestId('defaults').getByRole('button', { name: 'Edit' }).click();
  const section = panel.getByTestId('defaults-settings');
  for (const text of STARTERS) await section.getByRole('button', { name: `Remove “${text}”` }).click();
  await expect(section.getByTestId('default-row')).toHaveCount(0);

  await panel.getByRole('button', { name: 'Back' }).click();
  const defaults = panel.getByTestId('defaults');
  await expect(defaults.locator('.default-chip')).toHaveCount(0);
  await defaults.getByRole('button', { name: 'Add' }).click();

  await section.getByRole('button', { name: 'Use the suggested ones' }).click();
  await expect(section.getByTestId('default-row')).toHaveCount(STARTERS.length);
});

test('the defaults stay a click away during a conversation', async ({ panel, site }) => {
  // No chips before the conversation: the empty panel already lists the defaults.
  await expect(panel.getByTestId('defaults-bar')).toHaveCount(0);
  await ask(panel, 'hide promo');
  await expect(panel.getByTestId('proposal-card')).toContainText('Previewing');
  await waitForIdle(panel);

  const bar = panel.getByTestId('defaults-bar');
  await expect(bar.getByRole('button')).toHaveText(STARTERS);
  await bar.getByRole('button', { name: 'Create a dark mode' }).click();
  await expect(panel.locator('.bubble.user').last()).toHaveText('Create a dark mode');
  await expect
    .poll(() =>
      site.evaluate(() => {
        const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number);
        return r! + g! + b!;
      }),
    )
    .toBeLessThan(150);
});
