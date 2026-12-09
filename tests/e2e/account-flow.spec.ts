import { expect, test, type APIRequestContext } from '@playwright/test';

const unique = () => `e2e${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function signup(request: APIRequestContext) {
  const username = unique();
  const response = await request.post('/api/accounts/signup', {
    data: { name: 'E2E User', username, password: 'password123' },
  });
  expect(response.ok()).toBeTruthy();
  const { data } = await response.json();
  return { ...data, username } as {
    token: string;
    account: { id: string; username: string; name: string };
    username: string;
  };
}

test('signup opens the dashboard and a trip can be created', async ({
  page,
}) => {
  const username = unique();
  await page.goto('/signup');
  await page.getByLabel('Your name').fill('E2E User');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await expect(page.getByText('Username is available')).toBeVisible({
    timeout: 10_000,
  });
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByText('Your trips')).toBeVisible();

  await page.getByRole('button', { name: 'Open actions' }).click();
  await page.getByRole('button', { name: 'Create trip' }).click();
  await page.getByLabel('Trip name').fill('E2E Trip');
  await page.getByLabel('Origin').fill('Delhi');
  await page.getByLabel('Destination').fill('Jaipur');
  await page.getByRole('button', { name: /Start date/ }).click();
  await page
    .getByRole('dialog', { name: /Choose Start date/ })
    .getByRole('button', { name: '1', exact: true })
    .click();
  await page.getByRole('button', { name: /End date/ }).click();
  await page
    .getByRole('dialog', { name: /Choose End date/ })
    .getByRole('button', { name: '2', exact: true })
    .click();
  await page
    .getByRole('button', { name: /^Create trip$/ })
    .last()
    .click();
  await expect(page).toHaveURL(/\/trips\//, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'E2E Trip' })).toBeVisible({
    timeout: 15_000,
  });
});

test('username check is rate limited', async ({ request }) => {
  test.skip(!process.env.SHARED_RATE_LIMIT, 'requires supabase/rate-limit.sql');
  const ip = `10.9.8.${Math.floor(Math.random() * 200) + 1}`;
  let lastStatus = 200;
  for (let i = 0; i < 61; i += 1) {
    const response = await request.get(
      '/api/accounts/check?username=validname',
      {
        headers: { 'x-forwarded-for': ip },
      },
    );
    lastStatus = response.status();
  }
  expect(lastStatus).toBe(429);
});

test('account APIs reject bad credentials and never return password data', async ({
  request,
}) => {
  const account = await signup(request);
  const bad = await request.post('/api/accounts/login', {
    data: { username: account.username, password: 'wrong-password' },
  });
  expect(bad.status()).toBe(401);

  const me = await request.get('/api/accounts/me', {
    headers: { 'X-Session-Token': account.token },
  });
  expect(me.ok()).toBeTruthy();
  const body = await me.text();
  expect(body).not.toContain('password');
  expect(body).not.toContain('password_hash');
});

test('password change revokes the old session on every device', async ({
  request,
  page,
}) => {
  const account = await signup(request);
  const me = await request.get('/api/accounts/me', {
    headers: { 'X-Session-Token': account.token },
  });
  expect(me.ok()).toBeTruthy();

  await page.addInitScript(
    ({ token, account }) => {
      localStorage.setItem('tripsplit.session', token);
      localStorage.setItem('tripsplit.account', JSON.stringify(account));
      localStorage.setItem('tripsplit.lastName', account.name);
    },
    { token: account.token, account: account.account },
  );
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Change password' }).click();
  await page
    .getByRole('textbox', { name: 'Current password' })
    .fill('password123');
  await page
    .getByRole('textbox', { name: 'New password', exact: true })
    .fill('newpassword123');
  await page
    .getByRole('textbox', { name: 'Confirm new password' })
    .fill('newpassword123');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page).toHaveURL(/\/login/);

  const revoked = await request.get('/api/accounts/me', {
    headers: { 'X-Session-Token': account.token },
  });
  expect(revoked.status()).toBe(401);
});
