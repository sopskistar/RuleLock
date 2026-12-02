import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin = process.env.RULELOCK_URL || 'http://localhost:3040';
const browser = await chromium.launch({executablePath: process.env.RULELOCK_CHROMIUM});
try {
  await mkdir('qa', {recursive: true});
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin);
  } catch (error) {
    if (!String(error).includes('ERR_NETWORK_CHANGED')) throw error;
    await page.goto(origin);
  }
  assert.match(await page.title(), /RuleLock/);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  await page.evaluate(() => document.activeElement?.blur());
  for (const [label, width, height] of [['desktop', 1440, 1000], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    await page.setViewportSize({width, height});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({path: 'qa/' + label + '.png', fullPage: true});
  }
  await page.setViewportSize({width: 1440, height: 900});
  await page.getByRole('link', {name: 'Replay a real SOL market'}).click();
  await page.getByRole('heading', {name: 'Solana above $75?'}).waitFor();
  assert.match(page.url(), /replay#case/);
  await page.getByText('Results agree', {exact: true}).waitFor();
  await page.getByRole('button', {name: 'Highlight the final minute'}).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.getByRole('button', {name: 'Show all candles'}).getAttribute('aria-pressed'), 'true');
  await page.getByText('Original rules and evidence').click();
  await page.getByRole('link', {name: 'Binance observations'}).waitFor();
  await page.emulateMedia({reducedMotion: 'reduce'});
  assert.equal(await page.locator('.window').evaluate(node => getComputedStyle(node).animationName), 'none');

  const button = page.locator('#refresh');
  const venue = page.locator('#venue-link');
  await page.route('**/api/live', route => route.fulfill({json: {state: 'rate-limited'}}));
  await button.click();
  await page.getByText('Jupiter is rate-limiting requests. Try again shortly.').waitFor();
  assert.equal(await venue.isVisible(), false);
  await page.unroute('**/api/live');
  await page.route('**/api/live', route => route.fulfill({json: {state: 'live', fetchedAt: Date.now() - 31_000, cutoff: Date.now() + 60_000}}));
  await button.click();
  await page.getByText('The market check expired. Refresh availability to continue.').waitFor();
  assert.equal(await venue.isVisible(), false);
  await page.unroute('**/api/live');
  const response = page.waitForResponse('**/api/live');
  await button.click();
  const payload = await (await response).json();
  if (payload.state === 'live') {
    await venue.waitFor();
    assert.equal(await venue.getAttribute('href'), payload.venue);
    await page.locator('#live').screenshot({path: 'qa/live.png'});
    console.log('Actual Jupiter live market:', payload.marketId, payload.venue);
    if (process.env.REQUIRE_VENUE === '1') {
      const [tab] = await Promise.all([page.waitForEvent('popup'), venue.click()]);
      await tab.waitForLoadState('load', {timeout: 20000}).catch(() => {});
      assert.equal(tab.url(), payload.venue);
      const strike = tab.getByText(payload.strike, {exact: true}).first();
      const more = tab.getByText('More Markets', {exact: true});
      for (let attempt = 0; attempt < 4 && !(await strike.isVisible()); attempt++) {
        await more.click({timeout: 5000}).catch(() => {});
        await strike.waitFor({timeout: 2500}).catch(() => {});
      }
      await strike.waitFor({timeout: 5000});
      await strike.scrollIntoViewIfNeeded();
      await tab.screenshot({path: 'qa/venue.png'});
      console.log('Verified strike in Jupiter:', payload.strike);
    }
  } else {
    assert.equal(await venue.isVisible(), false);
    console.log('Actual Jupiter status:', payload.state);
    if (process.env.REQUIRE_LIVE === '1') throw new Error('A live market was required');
  }
  assert.deepEqual(errors, []);
  console.log('Browser smoke passed on desktop, tablet and mobile, including keyboard, reduced motion, stale and rate-limited states.');
} finally {
  await browser.close();
}
