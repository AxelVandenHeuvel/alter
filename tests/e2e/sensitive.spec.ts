import { ask, expect, openFloatingPanel, SITE_HTML, test } from './fixtures';

test('protected sites offer local changes without chat, AI shortcuts or key setup', async ({ site, serviceWorker }) => {
  await site.route('https://secure.chase.com/**', route => route.fulfill({ contentType: 'text/html', body: SITE_HTML }));
  await site.goto('https://secure.chase.com/account');
  const panel = await openFloatingPanel(site, serviceWorker);
  await expect(panel.getByRole('alert')).toContainText('AI is off');
  await expect(panel.getByTestId('defaults')).toHaveCount(0);
  await expect(panel.getByLabel('Describe a change')).toHaveCount(0);
  await expect(panel.getByTestId('key-card')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Add “Dark mode”' }).click();
  await expect(panel.getByTestId('saved-row')).toHaveCount(1);
});

test('mail requires acknowledgement and resets it on in-page navigation', async ({ site, serviceWorker }) => {
  await site.route('https://mail.google.com/**', route => route.fulfill({ contentType: 'text/html', body: SITE_HTML }));
  await site.goto('https://mail.google.com/mail/#inbox');
  const panel = await openFloatingPanel(site, serviceWorker);
  const allow = panel.getByRole('button', { name: 'Allow AI on this page' });
  await expect(panel.getByRole('alert')).toContainText('Anthropic');
  await expect(panel.getByLabel('Describe a change')).toHaveCount(0);
  await allow.click();
  await expect(panel.getByLabel('Describe a change')).toBeVisible();
  await panel.getByRole('button', { name: 'Turn off AI here' }).click();
  await expect(allow).toBeVisible();
  await allow.click();
  await site.evaluate(() => { location.hash = 'other'; });
  await expect(allow).toBeVisible();
  await site.evaluate(() => { location.hash = 'inbox'; });
  await expect(panel.getByLabel('Describe a change')).toHaveCount(0);
});

test('a password dialog opening during a request prevents follow-up turns', async ({ site, panel }) => {
  await ask(panel, 'add button');
  await expect(panel.getByText('Needs your OK')).toBeVisible();
  await site.evaluate(() => {
    const password = document.createElement('input');
    password.type = 'password';
    document.body.append(password);
  });
  await panel.getByRole('button', { name: "Don't run" }).click();
  await expect(panel.getByText(/AI stopped because/)).toBeVisible();
});
