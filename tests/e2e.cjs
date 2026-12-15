// End-to-end test of the whole flow against local emulators. See CLAUDE.md "Test" for how to run.
// Usage: node tests/e2e.cjs [screenshotDir]
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || '.';
const URL = 'http://localhost:5173/?emu';
const errs = [];
const ok = (cond, msg) => { if (!cond) throw new Error('CHECK FAILED: ' + msg); console.log('✓', msg); };
async function swipe(page, loc, dir) {
  let b;
  for (let i = 0; i < 5 && !b; i++) { // live updates re-draw cards; retry if we grabbed one mid-redraw
    try { await loc.waitFor(); await page.waitForTimeout(400); await loc.scrollIntoViewIfNeeded({ timeout: 2000 }); b = await loc.boundingBox(); } catch {}
  } const y = b.y + 18;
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
  // Group remembered as a one-tap chip
  await boss.fill('form.add textarea', 'Check water troughs'); await boss.fill('form.add input', '');
  await boss.locator('button.gchip', { hasText: 'Top field' }).click();
  ok(await boss.inputValue('form.add input') === 'Top field', 'Previous group offered as a one-tap chip');
  await boss.getByRole('button', { name: 'Add job' }).click(); await boss.waitForSelector('.card >> text=Check water troughs');
  await add('Feed the turkeys', '');
  await add('Secret: sell the old tractor', '');
  await boss.screenshot({ path: `${OUT}/1-boss-all-jobs.png` });

  await swipe(boss, boss.locator('.card', { hasText: 'Feed the turkeys' }), +1);
  await boss.waitForSelector('text=Feed the turkeys', { state: 'detached' });
  await boss.locator('.group-card', { hasText: 'Top field' }).getByRole('button', { name: /Add all 2/ }).click();
  await boss.getByRole('button', { name: /Neil's day/ }).click();
  await boss.waitForSelector('text=Provisional list (3)'); ok(true, 'Swipe + "Add all" put 3 jobs on provisional list');
  await neil.waitForTimeout(800);
  ok((await neil.textContent('body')).includes('No jobs right now'), 'Neil cannot see the provisional list');

  // Order: Feed first, group second -> move Feed down
  await boss.locator('.card', { hasText: 'Feed the turkeys' }).getByRole('button', { name: 'Move down' }).click();
  await boss.waitForFunction(() => document.querySelector('.list .card')?.textContent.includes('Top field'));
  ok(true, 'Reordered: Top field group moved first');
  await boss.screenshot({ path: `${OUT}/2-boss-provisional.png` });
  await boss.getByRole('button', { name: /Send 3 jobs to Neil/ }).click();

  await neil.waitForSelector('text=Feed the turkeys');
  const body = await neil.textContent('body');
  ok(body.indexOf('Top field') < body.indexOf('Feed the turkeys'), 'Neil sees jobs in the boss\'s order');
  ok(!body.includes('Secret'), 'Neil never sees the Task List');
  ok(await neil.locator('.group-card').count() === 1, 'Group shown as one card');
  ok((await neil.locator('.num').allTextContents()).join(',') === '1,2', 'Neil\'s jobs are numbered 1, 2');
  // Reorder after sending -> Neil's phone follows
  await boss.locator('.card', { hasText: 'Feed the turkeys' }).getByRole('button', { name: 'Move up' }).click();
  await neil.waitForFunction(() => { const t = document.body.textContent; return t.indexOf('Feed the turkeys') < t.indexOf('Top field'); });
  ok(true, 'Reordering a sent list updates Neil\'s phone live');
  await neil.getByRole('button', { name: /Listen/ }).first().click(); await neil.waitForTimeout(800);
  ok((await neil.textContent('button.voice.playing').catch(() => '')).includes('Stop'), 'Voice note plays for Neil');
  await neil.screenshot({ path: `${OUT}/3-neil-today.png` });

  // Simulate a slow farm signal: Start must still flip to Done straight away (one tap).
  await neil.context().setOffline(true);
  await neil.locator('.item', { hasText: 'Fix the gate' }).getByRole('button', { name: /Start/ }).click();
  await neil.locator('.item', { hasText: 'Fix the gate' }).getByRole('button', { name: /Done/ }).waitFor({ timeout: 1500 });
  ok(true, 'One tap on Start flips to Done instantly, even offline');
  await neil.context().setOffline(false);
  await boss.waitForSelector('text=Started'); ok(true, 'Boss sees Neil has started a job');
  await boss.getByRole('button', { name: 'Done', exact: true }).click();
  await neil.locator('.item', { hasText: 'Fix the gate' }).getByRole('button', { name: /Done/ }).click();
  await neil.waitForSelector('text=1 of 2 done'); ok(true, 'Ticking one job in group shows 1 of 2 done');
  await boss.waitForSelector('.card.done >> text=Fix the gate', { timeout: 5000 }); ok(true, 'Boss\'s Done page updates live');
  await boss.getByRole('button', { name: /Neil's day/ }).click();
  await neil.locator('.item', { hasText: 'troughs' }).getByRole('button', { name: /Start/ }).click();
  await neil.locator('.item', { hasText: 'troughs' }).getByRole('button', { name: /Done/ }).click();
  await neil.waitForSelector('.group-card', { state: 'detached' }); ok(true, 'Group card disappears when all done');
  // Not finished -> boss sees it -> Resume
  const feed = () => neil.locator('.card', { hasText: 'Feed the turkeys' });
  await feed().getByRole('button', { name: /Start/ }).click();
  await feed().getByRole('button', { name: /Not finished/ }).click();
  await feed().getByRole('button', { name: /Resume/ }).waitFor();
  await boss.waitForSelector('text=Not finished ·'); ok(true, 'Not finished: Neil gets Resume, boss sees "Not finished"');
  await feed().getByRole('button', { name: /Resume/ }).click();
  await feed().getByRole('button', { name: /Done/ }).waitFor(); ok(true, 'Resume puts the job back in progress');
  await swipe(neil, feed(), +1);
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

  // Groups: whole card on All jobs; single jobs move out and come back into their group
  await boss.getByRole('button', { name: /All jobs/ }).click();
  await add('Muck out', 'Barn'); await add('Sweep the yard', 'Barn');
  const barn = () => boss.locator('.group-card', { hasText: 'Barn' });
  ok(await barn().locator('.gitem').count() === 2, 'Group shown as one card on All jobs');
  await barn().locator('.gitem', { hasText: 'Sweep' }).getByRole('button', { name: /→ Neil/ }).click();
  await boss.waitForFunction(() => document.querySelectorAll('.group-card .gitem').length === 1);
  ok(true, 'A single job can be moved out of a group');
  await boss.getByRole('button', { name: /Neil's day/ }).click();
  ok(await boss.locator('.group-card', { hasText: 'Barn' }).locator('text=Sweep the yard').count() === 1, 'Moved job remembers its group (shows under Barn)');
  await boss.locator('.group-card', { hasText: 'Barn' }).getByRole('button', { name: /Back to list/ }).click();
  await boss.getByRole('button', { name: /All jobs/ }).click();
  await boss.waitForFunction(() => [...document.querySelectorAll('.group-card')].some((c) => c.textContent.includes('Barn') && c.querySelectorAll('.gitem').length === 2));
  ok(true, 'Taken back, it returns into its group card');
  await barn().getByRole('button', { name: /Add all 2/ }).click();
  await boss.getByRole('button', { name: /Neil's day/ }).click();

  await boss.locator('.gitem', { hasText: 'Sweep' }).getByRole('button', { name: /this one/ }).click();
  await boss.waitForFunction(() => !document.body.textContent.includes('Sweep the yard'));
  ok(await boss.locator('text=Muck out').count() === 1, 'One job can be taken back out of a group on the provisional list');
  // "+" on a provisional group card adds straight into that group there
  await boss.locator('.group-card', { hasText: 'Barn' }).getByRole('button', { name: /Add a job to Barn/ }).click();
  await boss.fill('dialog textarea', 'Fix the barn door'); await boss.getByRole('button', { name: 'Add job' }).last().click();
  await boss.waitForFunction(() => [...document.querySelectorAll('.group-card')].some((c) => c.textContent.includes('Barn') && c.textContent.includes('Fix the barn door')));
  ok(true, '+ on a group card adds a job into that group (provisional list)');
  await boss.getByRole('button', { name: /All jobs/ }).click();
  await barn().getByRole('button', { name: /Add a job to Barn/ }).click();
  await boss.fill('dialog textarea', 'Clean the barn windows'); await boss.getByRole('button', { name: 'Add job' }).last().click();
  await boss.waitForSelector('.group-card:has-text("Barn") >> text=Clean the barn windows');
  ok(true, '+ on a group card adds a job into that group (All jobs)');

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
