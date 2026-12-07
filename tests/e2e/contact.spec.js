import { test, expect, gotoHome, jumpTo } from './fixtures.js';

const EMAILJS = '**/api.emailjs.com/**';

async function openContact(page) {
  await gotoHome(page);
  await jumpTo(page, 'contact');
}

test('the four quick links are present', async ({ page }) => {
  await openContact(page);
  const nav = page.getByRole('navigation', { name: 'Contact links' });
  await expect(nav.getByRole('link')).toHaveCount(4);
  await expect(nav.getByRole('link', { name: /Email/ })).toHaveAttribute('href', /^mailto:/);
});

test('empty submit shows a validation error', async ({ page }) => {
  await openContact(page);
  // Bypass native `required` so the app's own validation message is exercised.
  await page.locator('#contact form').evaluate((f) => f.setAttribute('novalidate', ''));
  await page.getByRole('button', { name: /send message/i }).click();
  await expect(page.getByRole('alert')).toContainText('Please fill in all required fields.');
});

test('invalid email is rejected', async ({ page }) => {
  await openContact(page);
  await page.locator('#contact form').evaluate((f) => f.setAttribute('novalidate', ''));
  await page.getByLabel('Name', { exact: true }).fill('Test');
  await page.getByLabel('Email', { exact: true }).fill('not-an-email');
  await page.getByLabel('Subject', { exact: true }).fill('Hi');
  await page.getByLabel('Message', { exact: true }).fill('Hello');
  await page.getByRole('button', { name: /send message/i }).click();
  await expect(page.getByRole('alert')).toContainText('valid email');
});

test('valid submit shows success (EmailJS mocked, no real email sent)', async ({ page }) => {
  let sent = false;
  await page.route(EMAILJS, (route) => {
    sent = true;
    return route.fulfill({ status: 200, contentType: 'text/plain', body: 'OK' });
  });
  await openContact(page);
  await page.fill('#name', 'Test Visitor');
  await page.fill('#email', 'visitor@example.com');
  await page.fill('#subject', 'Hello');
  await page.fill('#message', 'Testing the form');
  await page.getByRole('button', { name: /send message/i }).click();
  await expect(page.getByRole('status')).toBeVisible();
  expect(sent).toBe(true);
});
