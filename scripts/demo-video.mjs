import { chromium } from 'playwright';
import { mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

const base = process.env.SMOKE_BASE_URL ?? 'http://localhost:3001';
const outDir = 'public/demo';
const target = join(outDir, 'tripsplit-demo.webm');
mkdirSync(outDir, { recursive: true });

async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  return (await response.json()).data;
}

const username = `video${Date.now()}`;
const accountPayload = await api('/api/accounts/signup', {
  method: 'POST',
  body: JSON.stringify({ name: 'Aman', username, password: 'password123' }),
});
const demo = await api('/api/demo', { method: 'POST' });
const snapshot = await api(`/api/trips/${demo.tripId}`, {
  headers: { Authorization: `Bearer ${demo.tokens.Aman}` },
});
const admin = snapshot.members.find((member) => member.name === 'Aman');

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  recordVideo: { dir: outDir, size: { width: 390, height: 844 } },
});
await context.addInitScript(
  ({ token, account, tripId, memberId, demoToken }) => {
    localStorage.setItem('tripsplit.session', token);
    localStorage.setItem('tripsplit.account', JSON.stringify(account));
    localStorage.setItem('tripsplit.lastName', account.name);
    localStorage.setItem(`tripsplit.token:${tripId}`, demoToken);
    localStorage.setItem(`tripsplit.member:${tripId}`, memberId);
  },
  {
    token: accountPayload.token,
    account: accountPayload.account,
    tripId: demo.tripId,
    memberId: admin.id,
    demoToken: demo.tokens.Aman,
  },
);

const page = await context.newPage();

async function caption(text, duration = 1800) {
  await page.evaluate((value) => {
    document.getElementById('demo-caption')?.remove();
    const element = document.createElement('div');
    element.id = 'demo-caption';
    element.textContent = value;
    Object.assign(element.style, {
      position: 'fixed',
      left: '16px',
      right: '16px',
      bottom: '110px',
      zIndex: '999',
      padding: '12px 14px',
      borderRadius: '12px',
      background: 'rgba(6, 44, 48, 0.92)',
      color: '#D9F4FF',
      font: '500 13px Roboto, sans-serif',
      lineHeight: '1.4',
      textAlign: 'center',
      boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
    });
    document.body.appendChild(element);
  }, text);
  await page.waitForTimeout(duration);
  await page.evaluate(() => document.getElementById('demo-caption')?.remove());
}

await page.goto(base, { waitUntil: 'networkidle' });
await caption('TripSplit — plan together, settle simply', 1800);
await caption('Your trips, expenses and balances in one shared place', 1800);

await page.getByRole('button', { name: /Demo trip/i }).click();
await page
  .getByRole('heading', { name: 'Rajasthan Trip' })
  .waitFor({ timeout: 20_000 });
await caption(
  'Multi-stop route: Delhi → Jaipur → Ajmer → Pushkar → Udaipur',
  2600,
);
await page.mouse.wheel(0, 420);
await page.waitForTimeout(900);
await caption('A travel mode is set for every leg of the route', 1900);
await page.mouse.wheel(0, -420);

await page.getByTitle('Show members').click();
await page.waitForTimeout(700);
await caption('Neha joins on Day 4 — her join date is recorded', 2400);
await page.getByTitle('Hide members').click();

await page.getByRole('button', { name: 'Expenses' }).click();
await page.waitForTimeout(900);
await caption('Shared expenses: hotel, dinner and scooter rental', 2400);

await page.getByRole('button', { name: 'Balances' }).click();
await page.waitForTimeout(900);
await caption('Running balances show who is owed and who owes', 2400);

await page.getByRole('button', { name: 'Settle' }).click();
await page.waitForTimeout(1600);
await caption(
  'Category and day-wise analysis, then the shortest settlement',
  2600,
);
await page.mouse.wheel(0, 700);
await page.waitForTimeout(1500);
await caption('Karan pays Aman, Riya pays Aman, Neha pays Aman', 2200);
await page.mouse.wheel(0, -700);
await page.waitForTimeout(600);

const video = page.video();
await context.close();
await browser.close();
const recorded = await video.path();
renameSync(recorded, target);
console.log(
  `Saved ${target} (${Math.round(statSync(target).size / 1024)} KiB)`,
);

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (key && url) {
  await fetch(`${url}/rest/v1/users?id=eq.${accountPayload.account.id}`, {
    method: 'DELETE',
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  console.log('test account cleaned up');
}
