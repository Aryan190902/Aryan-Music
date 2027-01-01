const { test, expect, unique, signIn, logInWithForm, password } = require('./fixtures');
const { API_URL, ADMIN, STUDENT } = require('../settings');

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpPMAAAAABJRU5ErkJggg==',
  'base64',
);
const main = (page) => page.getByRole('main');

async function choose(page, label, option) {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test.beforeEach(async ({ page, request }) => {
  await signIn(page, request, ADMIN);
});

test('the admin page links to every section', async ({ page }) => {
  await page.goto('/admin');
  for (const [name, path] of [
    ['Shop', '/admin/shop'],
    ['Updates', '/admin/update'],
    ['Featured video', '/admin/featured-video'],
    ['Roles', '/admin/update-role'],
    ['Lessons', '/admin/lessons'],
    ['Music studio', '/admin/music'],
  ]) {
    await expect(main(page).getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('href', path);
  }
});

test('a posted notice shows on the notice board', async ({ page }) => {
  const notice = unique('No class on Friday');
  await page.goto('/admin/update');
  await page.getByLabel('Message').fill(notice);
  await page.getByRole('button', { name: 'Post notice' }).click();
  await expect(page.getByText('Notice posted')).toBeVisible();

  await page.goto('/updates');
  await expect(main(page).getByText(notice)).toBeVisible();
});

test('a new shop item can be found and added to the cart', async ({ page }) => {
  const item = unique('Guitar strings');
  await page.goto('/admin/shop');
  await page.getByLabel('Name').fill(item);
  await page.getByLabel('Price').fill('450');
  await page.getByLabel('Stock').fill('3');
  await choose(page, 'Instrument', 'Accessories');
  await page.getByLabel('Photo').setInputFiles({ name: 'item.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('button', { name: 'Add to shop' }).click();
  await expect(page.getByText(`${item} is now in the shop`)).toBeVisible();

  await page.goto('/shop');
  const card = main(page).getByRole('listitem').filter({ hasText: item });
  await expect(card.getByText('₹450')).toBeVisible();
  await card.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 items' }).click();
  await expect(main(page).getByRole('heading', { name: item })).toBeVisible();

  await main(page).getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('the featured video shows on the home page', async ({ page }) => {
  const students = unique('Riya and Kabir');
  await page.goto('/admin/featured-video');
  await page.getByLabel('Students in the video').fill(students);
  await page
    .getByLabel('Video', { exact: true })
    .setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fake video') });
  await page.getByRole('button', { name: 'Upload video' }).click();
  await expect(page.getByText('The featured video is updated')).toBeVisible();

  await page.goto('/');
  await expect(main(page).getByText(students)).toBeVisible();
});

test('a lesson stays hidden from students until made visible', async ({ page, request, browser }) => {
  const lesson = unique('First chords');
  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await signIn(student, request, STUDENT);

  await page.goto('/admin/lessons');
  await page.getByLabel('Song name', { exact: true }).fill(lesson);
  await page
    .getByLabel('Lesson PDF')
    .setInputFiles({ name: 'lesson.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await page.getByRole('button', { name: 'Upload lesson' }).click();
  const row = main(page).getByRole('listitem').filter({ hasText: lesson });
  await expect(row.getByText('Hidden')).toBeVisible();

  await student.goto('/lessons');
  await expect(student.getByRole('searchbox')).toBeVisible();
  await expect(student.getByRole('heading', { name: lesson })).toHaveCount(0);

  await row.getByRole('switch').click();
  await expect(row.getByText('Visible to students')).toBeVisible();
  await student.reload();
  await student.getByRole('listitem').filter({ hasText: lesson }).getByRole('link', { name: 'View' }).click();
  await expect(student.getByTitle(lesson)).toBeAttached();

  await row.getByRole('button', { name: `Delete ${lesson}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);
  await studentContext.close();
});

test('an admin can enrol a sign-up as a student', async ({ page, request, browser }) => {
  const username = unique('pupil');
  const res = await request.post(`${API_URL}/api/auth/register`, {
    data: { name: username, mobileNo: '9000000003', username, password: password() },
  });
  expect(res.ok()).toBeTruthy();

  await page.goto('/admin/update-role');
  await page.getByRole('link', { name: `Change role of ${username}` }).click();
  await choose(page, 'Role', 'Student');
  await page.getByRole('button', { name: 'Save role' }).click();
  await expect(page.getByText(`${username} is now a student`)).toBeVisible();

  const context = await browser.newContext();
  const pupil = await context.newPage();
  await logInWithForm(pupil, username);
  await pupil.getByRole('banner').getByRole('link', { name: 'Lessons' }).click();
  await expect(pupil.getByRole('heading', { name: 'Lessons', level: 1 })).toBeVisible();
  await context.close();
});

test('the music studio makes, lists and deletes a song', async ({ page }) => {
  const title = unique('Practice loop');
  await page.goto('/admin/music');
  await page.getByRole('switch', { name: 'Instrumental only' }).click();
  await page.getByRole('textbox', { name: 'Title (optional)' }).fill(title);
  await page.getByRole('button', { name: 'Make the song' }).click();

  const row = main(page).getByRole('listitem').filter({ hasText: title });
  await expect(row.getByText('Ready')).toBeVisible({ timeout: 15_000 });

  await row.getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);
});
