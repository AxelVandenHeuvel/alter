import { expect, test } from './fixtures';

test('Plain keeps its charcoal background in both system themes', async ({ panel }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await panel.emulateMedia({ colorScheme });
    await expect(panel.locator('body')).toHaveCSS('background-color', 'rgb(21, 22, 25)');
    await expect(panel.locator('html')).toHaveCSS('color-scheme', 'dark');
  }
});

test('the panel is Plain until another look is picked in Settings, and keeps it when reopened', async ({ panel, openPanel }) => {
  const html = panel.locator('html');
  await expect(html).toHaveAttribute('data-look', 'plain');

  await panel.getByRole('button', { name: 'Settings', exact: true }).click();
  const looks = panel.getByRole('radiogroup', { name: 'Look' });
  await expect(looks.getByRole('radio', { name: /Plain/ })).toBeChecked();
  await looks.getByText('Patchwork').click();
  await expect(html).toHaveAttribute('data-look', 'patchwork');
  // The header is a scrap of denim, stitched around its edge.
  await expect.poll(() => panel.locator('.header').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('dashed');

  await panel.close();
  const reopened = await openPanel();
  await expect(reopened.locator('html')).toHaveAttribute('data-look', 'patchwork');

  await reopened.getByRole('button', { name: 'Settings', exact: true }).click();
  const reopenedLooks = reopened.getByRole('radiogroup', { name: 'Look' });
  // Selvedge: the name sits on a leather patch.
  await reopenedLooks.getByText('Selvedge').click();
  await expect(reopened.locator('html')).toHaveAttribute('data-look', 'selvedge');
  await expect.poll(() => reopened.locator('.header-name').evaluate((el) => getComputedStyle(el).textTransform)).toBe('uppercase');

  await reopenedLooks.getByText('Plain').click();
  await expect(reopened.locator('html')).toHaveAttribute('data-look', 'plain');
  await expect.poll(() => reopened.locator('.header').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
});
