// Grand Soccer — determinism gate. Loads ?sim=1 twice with the same
// seed and once with a different seed; the two same-seed results must
// be byte-identical. Exits 1 on mismatch.
const { chromium } = require('/home/hatch/workspace/pwtest2/node_modules/playwright-core');

async function sim(page, seed) {
  await page.goto(`http://localhost:8083/index.html?sim=1&seed=${seed}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__simDone === true, null, { timeout: 120000 });
  return page.locator('#sim-result').textContent();
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const a = await sim(page, 20261208);
  const b = await sim(page, 20261208);
  const c = await sim(page, 424242);
  const ra = JSON.parse(a);
  console.log(`seed 20261208 run 1: ${ra.home} ${ra.score[0]}-${ra.score[1]} ${ra.away} (MOTM ${ra.motm.name})`);
  console.log(`same seed identical: ${a === b}`);
  console.log(`different seed result: ${JSON.parse(c).home} ${JSON.parse(c).score[0]}-${JSON.parse(c).score[1]} ${JSON.parse(c).away}`);
  if (a !== b) { console.log('DETERMINISM FAIL: same seed gave different results'); process.exitCode = 1; }
  if (errors.length > 0) { console.log('ERRORS:', errors.join(' | ')); process.exitCode = 1; }
  await browser.close();
}

main().catch((e) => { console.error('DETERMINISM CRASH:', e); process.exit(1); });
