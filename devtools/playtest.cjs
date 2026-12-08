// Grand Soccer — automated play-through in a real browser.
// 1. Loads the menu, starts a Quick Match through the real UI clicks.
// 2. Sends keyboard input, checks the match is live (clock running).
// 3. Opens pause, simulates to full-time, checks the result screen.
// 4. Checks the shootout screen opens and a kick resolves.
// Fails (exit 1) on any console/page error or any failed assertion.
const { chromium } = require('/home/hatch/workspace/pwtest2/node_modules/playwright-core');

const BASE = 'http://localhost:8083/index.html';
let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures++;
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  check('menu visible', await page.locator('#screen-menu').isVisible());
  check('demo match running behind menu', await page.evaluate(() => !!window.__game && !!window.__game.app.demo));

  // Quick Match flow through the real UI.
  await page.click('#btn-quick');
  await page.waitForTimeout(200);
  check('team select visible', await page.locator('#screen-teams').isVisible());
  const cards = page.locator('.team-card');
  check('16 teams listed', (await cards.count()) === 16, `count=${await cards.count()}`);
  await cards.nth(0).click();
  await page.waitForTimeout(150);
  await cards.nth(1).click();
  await page.waitForTimeout(300);
  check('lineup screen visible', await page.locator('#screen-lineup').isVisible());
  check('lineup has 11 rows', (await page.locator('.ll-row').count()) === 11, `count=${await page.locator('.ll-row').count()}`);
  await page.click('#btn-kickoff');
  await page.waitForTimeout(1500);
  check('HUD visible in match', await page.locator('#hud').isVisible());
  const clock1 = await page.locator('#hud-clock').textContent();
  // Keyboard input: move + sprint + pass.
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(2500);
  const clock2 = await page.locator('#hud-clock').textContent();
  check('match clock counts down', clock1 !== clock2, `${clock1} -> ${clock2}`);
  check('scoreboard shows teams', (await page.locator('#hud-score').textContent() || '').includes('–'));

  // Pause -> simulate to full-time -> result screen.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('pause screen visible', await page.locator('#screen-pause').isVisible());
  await page.click('#btn-sim-rest');
  await page.waitForTimeout(600);
  check('result screen visible', await page.locator('#screen-result').isVisible());
  const resultScore = await page.locator('#result-score').textContent();
  check('result shows a score', /\d+ – \d+/.test(resultScore || ''), resultScore || '');
  check('man of the match shown', (await page.locator('#result-motm').textContent() || '').includes('Man of the match'));

  // Shootout flow.
  await page.click('#btn-result-menu');
  await page.waitForTimeout(300);
  await page.click('#btn-shootout');
  await page.waitForTimeout(200);
  await cards.nth(2).click();
  await page.waitForTimeout(500);
  check('shootout screen visible', await page.locator('#screen-shootout').isVisible());
  await page.click('.aim-btn[data-aim="left"]');
  await page.waitForTimeout(1200);
  const soBoard = await page.locator('#shootout-board').textContent();
  check('first kick recorded on the board', (soBoard || '').includes('✓') || (soBoard || '').includes('✗'), soBoard || '');

  if (errors.length > 0) {
    console.log('ERRORS during playtest:', errors.join(' | '));
    failures++;
  }
  console.log(failures === 0 ? 'PLAYTEST: all checks passed' : `PLAYTEST: ${failures} failure(s)`);
  await browser.close();
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error('PLAYTEST CRASH:', e); process.exit(1); });
