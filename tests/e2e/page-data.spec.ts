import { ask, expect, test } from './fixtures';

test('a script can show data the site loaded but never displayed', async ({ panel, site, serviceWorker }) => {
  // A saved change alone must never enable response capture.
  await ask(panel, 'hide promo');
  await panel.getByRole('button', { name: 'Save for alter.test' }).click();
  await expect(panel.getByTestId('proposal-card')).toContainText('Saved');
  const registered = () => serviceWorker.evaluate(async () =>
    (await chrome.scripting.getRegisteredContentScripts({ ids: ['alter-page-data'] })).length);
  expect(await registered()).toBe(0);
  await panel.getByRole('button', { name: 'Settings' }).click();
  const toggle = panel.getByRole('switch', { name: 'Use site data' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect.poll(registered).toBe(1);
  await panel.getByRole('button', { name: 'Back' }).click();
  await site.goto('https://alter.test/feed');
  await expect(site.locator('.post')).toHaveCount(3);

  await ask(panel, 'show follower counts next to each name');
  await panel.getByRole('button', { name: 'Run preview' }).click();
  await expect(panel.getByText('Follower counts are showing next to each name.')).toBeVisible();

  // From the first response (fetch) and the one that loaded later (XMLHttpRequest).
  const badge = (handle: string) => site.locator(`.author[data-handle="${handle}"] + alter-badge`);
  await expect(badge('ana')).toHaveText('1,520 followers');
  await expect(badge('bo')).toHaveText('87 followers');
  await expect(badge('cy')).toHaveText('1,250,000 followers');

  // Saved, it works from the start of the next page load too.
  const card = panel.getByTestId('proposal-card');
  await card.getByRole('button', { name: 'Save for alter.test' }).click();
  // Once it says saved, pages that load get it, even straight away.
  await expect(card).toContainText('Saved');
  await site.reload();
  await expect(badge('ana')).toHaveText('1,520 followers');
  await expect(badge('cy')).toHaveText('1,250,000 followers');

  await panel.getByRole('button', { name: 'Settings' }).click();
  await toggle.click();
  await expect.poll(registered).toBe(0);
  await expect.poll(() => site.evaluate(() => {
    let count = 0;
    document.addEventListener('alter:page-data', () => count++, { once: true });
    document.dispatchEvent(new Event('alter:page-data-replay'));
    return count;
  })).toBe(0);
});
