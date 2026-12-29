import { expect, test, type Page } from '@playwright/test';

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const portalAccessKey = process.env.E2E_CUSTOMER_PORTAL_ACCESS_KEY;
const { inboxRequest, parseOtpEnvelope } = require('../test-infrastructure/launch-readiness/otp-inbox.cjs');
// Authentication requests carry test passwords/OTP; do not persist them in traces or videos.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

async function login(page: Page) {
  if (!email || !password || !process.env.E2E_OTP_INBOX_URL) {
    throw new Error(
      'Synthetic E2E credentials and isolated OTP inbox are required; missing acceptance fixtures are not a pass.',
    );
  }

  await page.goto('/login');
  await page.getByRole('textbox').first().fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  const [loginResponse] = await Promise.all([
    page.waitForResponse(
      response => response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
    ),
    page.getByRole('button', { name: /login|giriş|giris|sign in/i }).click(),
  ]);
  expect(loginResponse.ok()).toBeTruthy();
  const { tempToken } = await loginResponse.json();
  // No fixed OTP, production bypass endpoint or imported authenticated storage state.
  const inbox = inboxRequest(process.env.E2E_OTP_INBOX_URL, email, tempToken);
  let code: string | undefined;
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await page.request.post(inbox.url, { data: inbox.data });
    if (response.status() === 202 || response.status() === 404) {
      await page.waitForTimeout(250);
      continue;
    }
    expect(response.ok()).toBeTruthy();
    code = parseOtpEnvelope(await response.json(), email, tempToken);
    break;
  }
  if (!code)
    throw new Error('Synthetic inbox did not observe the current OTP; authentication acceptance is incomplete.');
  const otp = page.locator('input[autocomplete="one-time-code"]');
  await otp.fill(code);
  const [otpResponse] = await Promise.all([
    page.waitForResponse(
      response => response.url().endsWith('/api/auth/verify-login-otp') && response.request().method() === 'POST',
    ),
    page.locator('form').filter({ has: otp }).locator('button[type="submit"]').click(),
  ]);
  expect(otpResponse.ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/($|dashboard|crm)/);
}

async function expectAppShell(page: Page, title: RegExp) {
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(page.locator('body')).toContainText(/TaskRite/i);
}

test.describe('critical SaaS workflow smoke tests', () => {
  test('task board loads with create surface', async ({ page }) => {
    await login(page);
    await page.goto('/crm/task-management');
    await expectAppShell(page, /task|görev/i);
    await expect(page.getByRole('button', { name: /new|yeni|add|ekle|task|görev/i }).first()).toBeVisible();
  });

  test('billing page loads account and usage context', async ({ page }) => {
    await login(page);
    await page.goto('/crm/billing');
    await expectAppShell(page, /billing|plan|abonelik|kullanım/i);
    await expect(page.getByText(/current plan|mevcut plan|usage|kullanım/i).first()).toBeVisible();
  });

  test('product invite surface is reachable', async ({ page }) => {
    await login(page);
    await page.goto('/crm/products');
    await expect(page).toHaveURL(/\/crm\/products/);
    await expectAppShell(page, /product|ürün|workspace/i);
    await expect(page.getByRole('button', { name: /invite|davet|new|yeni|user|kullanıcı/i }).first()).toBeVisible();
  });

  test('support ticket workspace loads intake controls', async ({ page }) => {
    await login(page);
    await page.goto('/crm/support-tickets');
    await expectAppShell(page, /support|destek|ticket|talep/i);
    await expect(page.getByRole('button', { name: /new|yeni|ticket|talep|request/i }).first()).toBeVisible();
  });

  test('customer portal public route renders for the synthetic portal fixture', async ({ page }) => {
    // Release acceptance must cover the portal journey: a missing fixture is a failure, never a silent skip.
    if (!portalAccessKey) {
      throw new Error(
        'E2E_CUSTOMER_PORTAL_ACCESS_KEY (short-lived synthetic portal fixture) is required; a skipped portal journey is not a pass.',
      );
    }

    await page.goto(`/customer-portal/${encodeURIComponent(portalAccessKey)}`);
    await expect(page.locator('body')).toContainText(/support|destek|ticket|talep|portal/i);
  });

  test('gitlab workspace loads repository workflow context', async ({ page }) => {
    await login(page);
    await page.goto('/crm/gitlab');
    await expectAppShell(page, /gitlab|merge request|repository/i);
    await expect(page.locator('body')).toContainText(/branch|commit|merge request|repository|gitlab/i);
  });
});
