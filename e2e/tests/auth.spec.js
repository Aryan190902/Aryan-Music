const { test, expect, unique, apiLogin, signIn, logInWithForm, password } = require('./fixtures');
const { API_URL, ADMIN, STUDENT } = require('../settings');

const banner = (page) => page.getByRole('banner');

test('an admin can log in and out', async ({ page }) => {
  await logInWithForm(page, ADMIN);
  await expect(banner(page).getByRole('link', { name: 'Admin' })).toBeVisible();

  await banner(page).getByRole('button', { name: 'Log out' }).click();
  await expect(banner(page).getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(banner(page).getByRole('link', { name: 'Admin' })).toHaveCount(0);
});

test('a wrong password is refused', async ({ page }) => {
  await logInWithForm(page, ADMIN, 'not-the-password');
  await expect(page.getByText('Invalid Credentials')).toBeVisible();
  await expect(page).toHaveURL('/login');
});

test('a new sign-up is a guest, with no lessons or admin pages', async ({ page }) => {
  const username = unique('guest');
  await page.goto('/signup');
  await page.getByLabel('Full name').fill('New Guest');
  await page.getByLabel('Mobile number').fill('9000000001');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password());
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(banner(page).getByText(username)).toBeVisible();
  await expect(banner(page).getByRole('link', { name: 'Admin' })).toHaveCount(0);

  await page.goto('/lessons');
  await expect(page.getByText('Lessons are for enrolled students.', { exact: false })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByText('Only admins can open this page.')).toBeVisible();
});

test('a student can open lessons but not admin pages', async ({ page, request }) => {
  await signIn(page, request, STUDENT);
  await page.goto('/lessons');
  await expect(page.getByRole('heading', { name: 'Lessons', level: 1 })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByText('Only admins can open this page.')).toBeVisible();
});

test('member pages ask visitors to log in', async ({ page }) => {
  for (const path of ['/lessons', '/updates', '/admin', '/admin/update-role', '/admin/music']) {
    await page.goto(path);
    await expect(page.getByText('Please log in to continue'), path).toBeVisible();
  }
});

test('a token the server rejects signs the user out', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('token', 'expired-or-forged'));
  await page.goto('/updates');
  await expect(page.getByText('Please log in to continue')).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('the server keeps admin actions from visitors and guests', async ({ request }) => {
  const username = unique('outsider');
  const signup = await request.post(`${API_URL}/api/auth/register`, {
    data: { name: 'Outsider', mobileNo: '9000000002', username, password: password() },
  });
  const guest = { Authorization: `Bearer ${(await signup.json()).token}` };
  const admin = { Authorization: `Bearer ${await apiLogin(request, ADMIN)}` };

  const actions = [
    ['get', '/api/admin/users'],
    ['get', '/api/admin/lessons'],
    ['put', '/api/admin/update-post'],
    ['post', '/api/admin/new-lesson'],
    ['post', '/api/upload'],
    ['post', '/api/upload-featured-video'],
    ['get', '/api/music/songs'],
  ];
  for (const [method, path] of actions) {
    const url = `${API_URL}${path}`;
    expect((await request[method](url)).status(), `no token: ${path}`).toBe(401);
    expect((await request[method](url, { headers: guest })).status(), `guest: ${path}`).toBe(403);
  }
  expect((await request.get(`${API_URL}/api/admin/users`, { headers: admin })).status()).toBe(200);
});

test('repeated wrong passwords are blocked', async ({ request }) => {
  // A made-up account, so no other test gets locked out.
  const username = unique('locked');
  const attempt = () => request.post(`${API_URL}/api/auth/login`, { data: { username, password: 'wrong' } });
  for (let i = 0; i < 10; i += 1) expect((await attempt()).status()).toBe(400);
  expect((await attempt()).status()).toBe(429);
});
