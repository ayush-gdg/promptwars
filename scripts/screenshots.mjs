import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000';
const outDir = 'public/screenshots';
mkdirSync(outDir, { recursive: true });

const username = `shot${Date.now()}`;
const signup = await (
  await fetch(`${base}/api/accounts/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Aman', username, password: 'password123' }),
  })
).json();
const { token, account } = signup.data;
const codeToTrip = [];
for (const [name, origin, destination] of [
  ['Rajasthan Trip', 'Delhi', 'Udaipur'],
  ['Weekend in Goa', 'Mumbai', 'Goa'],
]) {
  const created = await (
    await fetch(`${base}/api/trips`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
      body: JSON.stringify({
        name,
        origin,
        destination,
        startDate: '2026-12-01',
        endDate: '2026-12-06',
        countryCode: 'IN',
        creatorName: 'Aman',
      }),
    })
  ).json();
  codeToTrip.push({
    code: created.data.joinCode,
    id: created.data.tripId,
    token: created.data.token,
    memberId: created.data.member.id,
  });
}

const browser = await chromium.launch({ headless: true });

async function shot(
  name,
  url,
  { signedIn = true, colorScheme = 'light', tab } = {},
) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme,
  });
  if (signedIn) {
    await context.addInitScript(
      ({ token, account, trips }) => {
        localStorage.setItem('tripsplit.session', token);
        localStorage.setItem('tripsplit.account', JSON.stringify(account));
        localStorage.setItem('tripsplit.lastName', account.name);
        for (const trip of trips) {
          localStorage.setItem(`tripsplit.token:${trip.id}`, trip.token);
          localStorage.setItem(`tripsplit.member:${trip.id}`, trip.memberId);
        }
      },
      { token, account, trips: codeToTrip },
    );
  }
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  if (tab) {
    await page.getByRole('button', { name: tab }).click();
    await page.waitForTimeout(900);
  } else {
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `${outDir}/${name}`, fullPage: true });
  console.log(`${outDir}/${name}`);
  await context.close();
}

await shot('01-signup-mobile.png', `${base}/signup`, { signedIn: false });
await shot('02-login-mobile.png', `${base}/login`, { signedIn: false });
await shot('03-dashboard-mobile.png', `${base}/`);
await shot('03b-dashboard-dark.png', `${base}/`, { colorScheme: 'dark' });
await shot('04-route-mobile.png', `${base}/trips/${codeToTrip[0].code}`, {
  tab: 'Route',
});
await shot('05-expenses-mobile.png', `${base}/trips/${codeToTrip[0].code}`, {
  tab: 'Expenses',
});
await shot('06-settle-mobile.png', `${base}/trips/${codeToTrip[0].code}`, {
  tab: 'Settle',
});
await shot('07-profile-mobile.png', `${base}/profile`);
await browser.close();

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (key && url) {
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  for (const trip of codeToTrip) {
    await fetch(`${url}/rest/v1/trips?id=eq.${trip.id}`, {
      method: 'DELETE',
      headers,
    });
  }
  const members = await (
    await fetch(`${url}/rest/v1/members?user_id=eq.${account.id}&select=id`, {
      headers,
    })
  ).json();
  for (const member of members) {
    await fetch(`${url}/rest/v1/members?id=eq.${member.id}`, {
      method: 'DELETE',
      headers,
    });
  }
  await fetch(`${url}/rest/v1/users?id=eq.${account.id}`, {
    method: 'DELETE',
    headers,
  });
  console.log('test account cleaned up');
}
