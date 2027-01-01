const { test, expect } = require('./fixtures');

const main = (page) => page.getByRole('main');

test('the home page shows the courses and contact links', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Aryan Music Academy');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Music Academy');
  for (const course of ['Guitar', 'Piano', 'Drum', 'Vocal']) {
    await expect(main(page).getByRole('heading', { name: course, exact: true })).toBeVisible();
  }
  await expect(main(page).getByRole('heading', { name: "This week's featured video" })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Message on WhatsApp' })).toHaveAttribute('href', /wa\.me/);
});

test('visitors can move between the home page and the shop', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Shop' }).click();
  await expect(main(page).getByRole('heading', { name: 'Shop', level: 1 })).toBeVisible();
  await expect(main(page).getByText("The shop didn't load")).toHaveCount(0);
  await page.getByRole('banner').getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL('/');
});

test('an unknown address shows the not-found page', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByText('Page not found')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the menu opens and leads to the shop', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Shop' }).click();
    await expect(main(page).getByRole('heading', { name: 'Shop', level: 1 })).toBeVisible();
  });
});
