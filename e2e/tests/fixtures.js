const { randomBytes } = require('node:crypto');
const base = require('@playwright/test');

const { API_URL } = require('../settings');

const password = () => process.env.E2E_PASSWORD;

const test = base.test.extend({
  // Every test is offline: anything not served by this machine is blocked.
  context: async ({ context }, use) => {
    await context.route(
      (url) => url.protocol.startsWith('http') && url.hostname !== '127.0.0.1',
      (route) => route.abort(),
    );
    await use(context);
  },
  // A page that throws an error fails its test.
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    base.expect(errors, 'errors thrown in the page').toEqual([]);
  },
});

// Names that stay unique when a test is retried against the same database.
const unique = (prefix) => `${prefix}-${randomBytes(3).toString('hex')}`;

async function apiLogin(request, username) {
  const res = await request.post(`${API_URL}/api/auth/login`, { data: { username, password: password() } });
  base.expect(res.ok(), `login as ${username}`).toBeTruthy();
  return (await res.json()).token;
}

// Signs in without the form, for tests that are about something else.
async function signIn(page, request, username) {
  const token = await apiLogin(request, username);
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('token', value), token);
  await page.reload();
}

async function logInWithForm(page, username, secret = password()) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(secret);
  await page.getByRole('main').getByRole('button', { name: 'Log in' }).click();
}

module.exports = { test, expect: base.expect, unique, apiLogin, signIn, logInWithForm, password };
