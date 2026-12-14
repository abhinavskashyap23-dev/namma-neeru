// Records a captioned walkthrough of the product as a video.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, launchBrowser, PASSWORD, startApp } from './harness.js';

const OUT = fileURLToPath(new URL('../submission/', import.meta.url));
const TMP = fileURLToPath(new URL('./output/', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });

const server = await startApp();
const browser = await launchBrowser();
const size = { width: 1280, height: 720 };
const context = await browser.newContext({ viewport: size, recordVideo: { dir: TMP, size }, locale: 'en-IN' });
const page = await context.newPage();
page.setDefaultTimeout(10000);

const pause = (ms) => page.waitForTimeout(ms);
/** Shows a caption over the page and leaves time to read it. */
async function say(text, ms = 3200) {
  await page.evaluate((t) => {
    let el = document.getElementById('demo-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-caption';
      el.style.cssText =
        'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#10272c;color:#fff;' +
        'padding:12px 22px;border-radius:8px;font-size:21px;font-weight:600;z-index:2147483647;' +
        'max-width:900px;text-align:center;pointer-events:none;box-shadow:0 0 0 3px #f5b81f';
    }
    // A modal dialog covers everything outside it, so the caption has to live inside.
    (document.querySelector('dialog[open]') ?? document.body).append(el);
    el.textContent = t;
  }, text);
  await pause(ms);
}
const type = (locator, text) => locator.pressSequentially(text, { delay: 45 });
async function enter(email, caption) {
  await page.goto(`${BASE}/login`);
  await say(caption, 2200);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Sign out' }).waitFor();
}
async function leave() {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
}
const scrollTo = (locator) => locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));

await page.goto(BASE);
await say('Namma Neeru: fair-price water tankers for Bengaluru', 3500);
await scrollTo(page.locator('.checker'));
await say('Anyone can check a tanker price, without an account');
await type(page.getByLabel('What were you charged?'), '2000');
await say('₹2,000 for a 6,000 L tanker is ₹1,400 over the cap', 3800);

await enter('citizen@demo.neeru.in', '1. The citizen signs in');
await page.getByRole('link', { name: 'Book a tanker' }).click();
await page.getByLabel('Locality').selectOption('Koramangala');
await type(page.getByLabel('Address'), '12, Sample Cross, 5th Block');
await say('Books 6,000 litres, and sees the highest price they can pay');
await page.getByRole('button', { name: 'Book tanker' }).click();
await page.getByTestId('otp').waitFor();
const bookingUrl = page.url();
const code = (await page.getByTestId('otp').innerText()).trim();
await say('They get a private delivery code');
await leave();

await enter('operator@demo.neeru.in', '2. A verified tanker operator signs in');
const job = page.getByRole('listitem').filter({ hasText: 'Koramangala' });
await job.waitFor();
await say('Only jobs within 10 km appear. The address is still hidden.');
await job.getByRole('button', { name: 'Take job' }).click();
await say('The price cannot go above the cap for that distance');
await page.getByRole('dialog').getByRole('button', { name: 'Take job' }).click();
await page.getByRole('button', { name: 'Start delivery' }).waitFor();
await say('After accepting, the operator sees the address and phone number');
await page.getByRole('button', { name: 'Start delivery' }).click();
await type(page.getByLabel("Customer's 4-digit code"), code);
await say('At the door, the customer shares the code');
await page.getByRole('button', { name: 'Confirm delivery' }).click();
await page.getByText('Code confirmed at the door').waitFor();
await say('The delivery is confirmed', 2200);
await leave();

await enter('citizen@demo.neeru.in', '3. The citizen reports what they really paid');
await page.goto(bookingUrl);
await type(page.getByLabel('Amount paid'), '1000');
await page.getByRole('button', { name: '2★' }).click();
await say('₹1,000 was demanded, although ₹600 was agreed');
await page.getByRole('button', { name: 'Confirm payment' }).click();
await page.getByText('₹400 over the agreed price.').waitFor();
await say('An overcharging case opens by itself', 3500);
await leave();

await enter('official@demo.neeru.in', '4. A water official signs in');
await page.getByText('reported payments broke the cap').waitFor();
await say('They see demand by locality, and whether the caps are holding', 3800);
await page.getByRole('navigation').getByRole('link', { name: 'Complaints' }).click();
const item = page.getByRole('listitem').filter({ hasText: 'Asha Demo' }).first();
await item.getByRole('button', { name: 'Decide' }).click();
const dialog = page.getByRole('dialog');
await type(dialog.getByLabel('Explanation'), 'The agreed price covers delivery to the tank.');
await dialog.getByLabel('Suspend this operator').check();
await say('They uphold the case, set a penalty and suspend the operator');
await dialog.getByRole('button', { name: 'Uphold complaint' }).click();
await item.getByText('Penalty ₹5,000').waitFor();
await say('Both sides can read the decision');
await leave();

await enter('admin@demo.neeru.in', '5. An admin signs in');
await page.getByRole('link', { name: 'Users' }).click();
await say('Admins manage accounts and create officials');
await page.getByRole('link', { name: 'Audit log' }).click();
await page.getByRole('cell', { name: 'Upheld complaint' }).first().waitFor();
await say('Every official decision is in the audit log', 3800);
await page.goto(BASE);
await say('Namma Neeru. Built with MongoDB, Express, React and Node.js', 3500);

const video = page.video();
await context.close();
await video.saveAs(path.join(OUT, 'Namma-Neeru-demo.webm'));
await browser.close();
server.kill();
fs.rmSync(TMP, { recursive: true, force: true });
console.log('Saved submission/Namma-Neeru-demo.webm');
process.exit(0);
