// Browser test of the whole product: one booking, followed by every role.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BASE, launchBrowser, PASSWORD, signIn, startApp } from './harness.js';

const SHOTS = new URL('../docs/screenshots/', import.meta.url);
fs.mkdirSync(SHOTS, { recursive: true });

const server = await startApp();
const browser = await launchBrowser();
const results = [];
const problems = [];

async function person() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-IN' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => problems.push(`Page error: ${e.message}`));
  page.on('console', (m) => {
    // Failed requests are expected where a test checks a refusal.
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) problems.push(m.text());
  });
  return page;
}
const shot = async (page, name, options) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: new URL(`${name}.png`, SHOTS).pathname.replace(/^\/(\w:)/, '$1').replaceAll('%20', ' '), ...options });
};
async function test(name, fn) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - start });
    console.log(`PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - start, error: err.message });
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
}

const visitor = await person();
const citizen = await person();
const operator = await person();
const official = await person();
const admin = await person();
let bookingUrl;

await test('E1 A visitor checks a price without signing in', async () => {
  await visitor.goto(BASE);
  await visitor.getByText('₹600', { exact: true }).first().waitFor();
  await visitor.getByLabel('What were you charged?').fill('1500');
  await visitor.getByText('₹900 over the cap').waitFor();
  await shot(visitor, '01-home', { fullPage: true });
  await visitor.getByLabel('Delivered to').selectOption('Yelahanka');
  await visitor.getByText('No price cap applies').waitFor();
});

await test('E2 A citizen registers and books a tanker', async () => {
  await citizen.goto(`${BASE}/register`);
  await citizen.getByLabel('Full name').fill('Meera Test');
  await citizen.getByLabel('Email').fill('meera@test.in');
  await citizen.getByLabel('Mobile number').fill('123');
  await citizen.getByLabel('Password').fill(PASSWORD);
  await citizen.getByRole('button', { name: 'Create account' }).click();
  await citizen.getByText('Enter a 10-digit Indian mobile number').first().waitFor();
  await citizen.getByLabel('Mobile number').fill('9000000099');
  await citizen.getByRole('button', { name: 'Create account' }).click();
  await citizen.getByRole('heading', { name: 'My bookings' }).waitFor();
  await citizen.getByRole('link', { name: 'Book a tanker' }).click();
  await citizen.getByLabel('Locality').selectOption('Koramangala');
  await citizen.getByLabel('Address').fill('12, 1st Cross, 5th Block');
  await citizen.getByLabel('This is urgent').check();
  await citizen.getByLabel('Why is it urgent?').fill('No water in the building');
  await shot(citizen, '02-new-booking', { fullPage: true });
  await citizen.getByRole('button', { name: 'Book tanker' }).click();
  await citizen.getByTestId('otp').waitFor();
  bookingUrl = citizen.url();
});

await test('E3 A verified operator sees the job and takes it at the cap', async () => {
  await signIn(operator, 'operator@demo.neeru.in');
  const row = operator.getByRole('listitem').filter({ hasText: 'Koramangala' });
  await row.waitFor();
  assert.equal(await operator.getByText('1st Cross').count(), 0, 'address must stay hidden');
  await shot(operator, '03-open-jobs');
  await row.getByRole('button', { name: 'Take job' }).click();
  const price = operator.getByLabel('Your total price');
  await price.fill('900');
  await operator.getByRole('dialog').getByRole('button', { name: 'Take job' }).click();
  assert.equal(await price.evaluate((el) => el.validity.rangeOverflow), true, 'price above cap must be refused');
  await price.fill('600');
  await shot(operator, '04-take-job');
  await operator.getByRole('dialog').getByRole('button', { name: 'Take job' }).click();
  await operator.getByText('12, 1st Cross, 5th Block').waitFor();
});

await test('E4 Delivery needs the code the citizen holds', async () => {
  await operator.getByRole('button', { name: 'Start delivery' }).click();
  const codeInput = operator.getByLabel("Customer's 4-digit code");
  await citizen.reload();
  await citizen.getByText('Sample Tankers HSR').first().waitFor();
  await shot(citizen, '05-delivery-code');
  const code = (await citizen.getByTestId('otp').innerText()).trim();
  await codeInput.fill(code === '0000' ? '1111' : '0000');
  await operator.getByRole('button', { name: 'Confirm delivery' }).click();
  await operator.getByText('That code is wrong. 4 tries left.').waitFor();
  await codeInput.fill(code);
  await shot(operator, '06-confirm-delivery');
  await operator.getByRole('button', { name: 'Confirm delivery' }).click();
  await operator.getByRole('main').getByText('Code confirmed at the door').waitFor();
});

await test('E5 Reporting a higher payment opens a case automatically', async () => {
  await citizen.reload();
  await citizen.getByLabel('Amount paid').fill('1000');
  await citizen.getByRole('button', { name: '2★' }).click();
  await citizen.getByRole('button', { name: 'Confirm payment' }).click();
  await citizen.getByText('₹400 over the agreed price.').waitFor();
  await shot(citizen, '07-automatic-case', { fullPage: true });
});

await test('E6 The operator answers the complaint', async () => {
  await operator.getByRole('link', { name: 'Complaints' }).click();
  const item = operator.getByRole('listitem').filter({ hasText: '₹400 extra' }).first();
  await item.getByLabel('Your side of it').fill('Extra pipe was needed for the second floor');
  await item.getByRole('button', { name: 'Send response' }).click();
  await operator.getByText('Extra pipe was needed').waitFor();
  assert.equal(await operator.getByText('Meera').count(), 0, 'operator must not see who complained');
});

await test('E7 An official upholds the case and suspends the operator', async () => {
  await signIn(official, 'official@demo.neeru.in');
  await official.getByText('reported payments broke the cap').waitFor();
  await shot(official, '08-overview');
  await official.getByRole('navigation').getByRole('link', { name: 'Complaints' }).click();
  const item = official.getByRole('listitem').filter({ hasText: 'Meera Test' });
  await item.waitFor();
  await shot(official, '09-complaints');
  await item.getByRole('button', { name: 'Decide' }).click();
  const dialog = official.getByRole('dialog');
  await dialog.getByLabel('Explanation').fill('The agreed price covers delivery to the tank.');
  await dialog.getByLabel('Suspend this operator').check();
  await shot(official, '10-decision');
  await dialog.getByRole('button', { name: 'Uphold complaint' }).click();
  await dialog.waitFor({ state: 'detached' });
  await item.getByText('Penalty ₹5,000').waitFor();
  await operator.goto(`${BASE}/jobs`);
  await operator.getByText('Your account is suspended').waitFor();
});

await test('E8 An official verifies a new operator and changes a price cap', async () => {
  await official.getByRole('link', { name: 'Operators' }).click();
  await shot(official, '11-operators');
  const item = official.getByRole('listitem').filter({ hasText: 'Sample Tankers Kengeri' });
  await item.getByRole('button', { name: 'Verify' }).click();
  await item.getByText('Verified').waitFor();
  await official.getByRole('link', { name: 'Price caps' }).click();
  await official.getByLabel('Up to 5 km').first().fill('650');
  await official.getByRole('button', { name: 'Save' }).first().click();
  await official.waitForFunction(() => document.querySelector('.cap-form button').disabled);
  await shot(official, '12-price-caps');
  await visitor.goto(BASE);
  await visitor.getByText('₹650').first().waitFor();
});

await test('E9 An admin adds an official and sees every decision in the audit log', async () => {
  await signIn(admin, 'admin@demo.neeru.in');
  await admin.getByRole('link', { name: 'Users' }).click();
  await admin.getByRole('button', { name: 'Add official or admin' }).click();
  const dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Full name').fill('New Officer');
  await dialog.getByLabel('Email').fill('officer2@test.in');
  await dialog.getByLabel('Mobile number').fill('9000000098');
  await dialog.getByLabel('Password').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Add account' }).click();
  await admin.getByRole('rowheader', { name: 'New Officer' }).waitFor();
  await shot(admin, '13-users');
  await admin.getByRole('link', { name: 'Audit log' }).click();
  for (const text of ['Upheld complaint', 'Verified operator', 'Changed price cap']) {
    await admin.getByRole('cell', { name: text }).first().waitFor();
  }
  await shot(admin, '14-audit-log');
});

await test('E10 Pages of another role, and other people\'s bookings, stay closed', async () => {
  await citizen.goto(`${BASE}/users`);
  await citizen.getByRole('heading', { name: 'My bookings' }).waitFor();
  const other = await person();
  await other.goto(bookingUrl);
  await other.getByRole('heading', { name: 'Sign in' }).waitFor();
  await signIn(other, 'citizen2@demo.neeru.in');
  await other.goto(bookingUrl);
  await other.getByText('Booking not found').waitFor();
});

await test('E11 Every page fits a 360 px phone without sideways scrolling', async () => {
  const pages = [
    [visitor, ['/', '/login', '/register']],
    [citizen, ['/bookings', '/bookings/new', new URL(bookingUrl).pathname, '/complaints', '/account']],
    [operator, ['/jobs', '/bookings', '/complaints']],
    [official, ['/overview', '/complaints', '/operators', '/prices']],
    [admin, ['/users', '/audit']],
  ];
  for (const [page, paths] of pages) {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of paths) {
      await page.goto(BASE + path);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page.waitForLoadState('networkidle');
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(extra <= 0, `${path} is ${extra}px too wide`);
    }
  }
  await visitor.goto(BASE);
  await visitor.getByText('The most you should pay').waitFor();
  await shot(visitor, '15-mobile-home');
  await citizen.goto(bookingUrl);
  await citizen.getByRole('heading', { level: 1 }).waitFor();
  await shot(citizen, '16-mobile-booking');
});

await test('E12 No script errors or blocked resources on any page', async () => {
  assert.deepEqual(problems, []);
});

await test('E13 Signing out ends the session', async () => {
  await citizen.setViewportSize({ width: 1280, height: 800 });
  await citizen.getByRole('button', { name: 'Sign out' }).click();
  await citizen.getByRole('heading', { name: 'Sign in' }).waitFor();
  assert.equal(await citizen.evaluate(() => fetch('/api/auth/me').then((r) => r.status)), 401);
});

await browser.close();
server.kill();
fs.mkdirSync(new URL('../docs/test-results/', import.meta.url), { recursive: true });
fs.writeFileSync(
  new URL('../docs/test-results/e2e.json', import.meta.url),
  JSON.stringify({ ranAt: new Date().toISOString(), results }, null, 2),
);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
