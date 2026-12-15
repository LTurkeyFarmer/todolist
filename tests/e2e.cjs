// End-to-end test of the whole flow against local emulators. See CLAUDE.md "Test" for how to run.
// Usage: node tests/e2e.cjs [screenshotDir]
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || '.';
const URL = 'http://localhost:5173/?emu';
const errs = [];
const ok = (cond, msg) => { if (!cond) throw new Error('CHECK FAILED: ' + msg); console.log('✓', msg); };
async function swipe(page, loc, dir) {
  await loc.waitFor(); await page.waitForTimeout(400); // let layout settle after cards appear/disappear
  const b = await loc.boundingBox(); const y = b.y + 18;
  const x0 = b.x + b.width * (dir > 0 ? 0.2 : 0.7);
  await page.mouse.move(x0, y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + dir * b.width * 0.07 * i, y);
  await page.mouse.up();
}
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const mk = async () => {
    const c = await browser.newContext({ ...devices['Pixel 7'], hasTouch: false, permissions: ['microphone'] });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    p.on('dialog', (d) => { p.lastDialog = d.message(); return p.dismissNext ? (p.dismissNext = false, d.dismiss()) : d.type() === 'prompt' ? d.accept(d.message().includes('Type DELETE') ? 'DELETE' : 'Neil') : d.accept(); });
    await p.goto(URL); await p.waitForFunction(() => window.__emuSignIn); return p;
  };
  const boss = await mk();
  await boss.evaluate(() => __emuSignIn('boss', 'Dave Boss'));
  await boss.getByText("I'm the boss").click(); await boss.waitForSelector('nav.tabs');
  const neil = await mk();
  await neil.evaluate(() => __emuSignIn('neil', 'Neil Worker'));
  await neil.waitForSelector('text=let in by the boss'); ok(true, 'Neil waits to be let in');
  await boss.getByRole('button', { name: /People/ }).click();
  await boss.getByRole('button', { name: 'Let in' }).click();
  await neil.waitForSelector('text=No jobs right now'); ok(true, 'Boss lets Neil in');

  await boss.getByRole('button', { name: /All jobs/ }).click();
  const add = async (t, g, voice) => {
    await boss.fill('form.add textarea', t); await boss.fill('form.add input', g || '');
    if (voice) {
      await boss.getByRole('button', { name: /Add voice note/ }).click(); await boss.waitForTimeout(2500);
      await boss.getByRole('button', { name: /Stop recording/ }).click(); await boss.waitForSelector('text=Voice note ready');
    }
    await boss.getByRole('button', { name: 'Add job' }).click(); await boss.waitForSelector(`.card >> text=${t}`);
  };
  await add('Fix the gate', 'Top field', true);
  await add('Check water troughs', 'Top field');
  await add('Feed the turkeys', '');
  await add('Secret: sell the old tractor', '');
  await boss.screenshot({ path: `${OUT}/1-boss-all-jobs.png` });

  await swipe(boss, boss.locator('.card', { hasText: 'Feed the turkeys' }), +1);
  await boss.waitForSelector('text=Feed the turkeys', { state: 'detached' });
  await boss.locator('section.group', { hasText: 'Top field' }).getByRole('button', { name: /Add all 2/ }).click();
  await boss.getByRole('button', { name: /Neil's day/ }).click();
  await boss.waitForSelector('text=Provisional list (3)'); ok(true, 'Swipe + "Add all" put 3 jobs on provisional list');
  await neil.waitForTimeout(800);
  ok((await neil.textContent('body')).includes('No jobs right now'), 'Neil cannot see the provisional list');

  // Order: Feed first, group second -> move Feed down
  await boss.locator('.card', { hasText: 'Feed the turkeys' }).getByRole('button', { name: 'Move down' }).click();
  await boss.waitForFunction(() => document.querySelector('.list .card .text')?.textContent.includes('Top field'));
  ok(true, 'Reordered: Top field group moved first');
  await boss.screenshot({ path: `${OUT}/2-boss-provisional.png` });
  await boss.getByRole('button', { name: /Send 3 jobs to Neil/ }).click();

  await neil.waitForSelector('text=Feed the turkeys');
  const body = await neil.textContent('body');
  ok(body.indexOf('Top field') < body.indexOf('Feed the turkeys'), 'Neil sees jobs in the boss\'s order');
  ok(!body.includes('Secret'), 'Neil never sees the Task List');
  ok(await neil.locator('.group-card').count() === 1, 'Group shown as one card');
  await neil.getByRole('button', { name: /Listen/ }).first().click(); await neil.waitForTimeout(800);
  ok((await neil.textContent('button.voice.playing').catch(() => '')).includes('Stop'), 'Voice note plays for Neil');
  await neil.screenshot({ path: `${OUT}/3-neil-today.png` });

  await neil.locator('.item', { hasText: 'Fix the gate' }).getByRole('button', { name: /Start/ }).click();
  await boss.waitForSelector('text=Started'); ok(true, 'Boss sees Neil has started a job');
  await neil.locator('.item', { hasText: 'Fix the gate' }).getByRole('button', { name: /Done/ }).click();
  await neil.waitForSelector('text=1 of 2 done'); ok(true, 'Ticking one job in group shows 1 of 2 done');
  await neil.locator('.item', { hasText: 'troughs' }).getByRole('button', { name: /Start/ }).click();
  await neil.locator('.item', { hasText: 'troughs' }).getByRole('button', { name: /Done/ }).click();
  await neil.waitForSelector('.group-card', { state: 'detached' }); ok(true, 'Group card disappears when all done');
  await swipe(neil, neil.locator('.card', { hasText: 'Feed the turkeys' }), +1);
  await neil.waitForSelector('text=Done today (3)'); ok(true, 'Neil swipes single job done');
  await neil.screenshot({ path: `${OUT}/4-neil-done.png` });
  await boss.waitForSelector('text=Done today (3)'); ok(true, 'Boss sees all 3 done live');
  await boss.screenshot({ path: `${OUT}/5-boss-day.png` });

  // Take a sent job back
  await boss.getByRole('button', { name: /All jobs/ }).click();
  await boss.locator('.card', { hasText: 'Secret' }).getByRole('button', { name: /→ Neil/ }).click();
  await boss.getByRole('button', { name: /Neil's day/ }).click();
  await boss.getByRole('button', { name: /Send 1 job/ }).click();
  await neil.waitForSelector('text=Secret: sell the old tractor');
  await neil.locator('.card', { hasText: 'Secret' }).getByRole('button', { name: /Start/ }).click();
  await boss.waitForSelector('.card:has-text("Secret") >> text=Started');
  boss.dismissNext = true;
  await boss.locator('.card', { hasText: 'Secret' }).getByRole('button', { name: /Back to list/ }).click();
  await boss.waitForTimeout(500);
  ok(boss.lastDialog.includes('already started') && (await neil.textContent('body')).includes('Secret'), 'Recalling a started job warns the boss; cancel keeps it with Neil');
  await swipe(boss, boss.locator('.card', { hasText: 'Secret' }), -1);
  await neil.waitForSelector('text=The boss took back'); ok(true, 'Neil is told the job was taken back');
  await neil.waitForSelector('.card:has-text("Secret")', { state: 'detached' }); ok(true, 'Confirmed recall takes it off Neil\'s phone');
  await boss.getByRole('button', { name: 'Done', exact: true }).click();
  await boss.waitForSelector('text=Neil ·'); ok(true, 'History shows finished jobs');

  // One-way test mode
  ok(await boss.evaluate(() => document.body.classList.contains('test-mode')) && await neil.evaluate(() => document.body.classList.contains('test-mode')), 'TEST MODE banner on both phones');
  await boss.getByRole('button', { name: /People/ }).click();
  await boss.getByRole('button', { name: /Finish testing/ }).click();
  await boss.waitForSelector('text=All jobs (0)');
  await boss.waitForFunction(() => !document.body.classList.contains('test-mode'));
  ok(await boss.locator('text=Finish testing').count() === 0, 'Finish testing wipes jobs and the switch disappears');
  await neil.waitForSelector('text=let in by the boss'); ok(true, 'Test worker is logged out of the job list');
  await neil.waitForFunction(() => !document.body.classList.contains('test-mode')); ok(true, 'Banner gone for everyone');
  ok(!(await neil.textContent('body')).includes('false'), 'No stray text on Neil\'s screen');
  ok(errs.length === 0, 'No page errors ' + JSON.stringify(errs));
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message, errs); process.exit(1); });
