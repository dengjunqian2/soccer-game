// Grand Soccer — screenshot capture. Serves game/, opens each staged
// scene from shots.json, waits for window.__shotReady, and saves a
// 1280x800 JPEG under screenshots/. Each file must stay under 256 KiB.
const { chromium } = require('/home/hatch/workspace/pwtest2/node_modules/playwright-core');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'shots.json'), 'utf8'));

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  for (const shot of SHOTS) {
    await page.goto(`http://localhost:8083/index.html${shot.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
    const out = path.join(ROOT, 'screenshots', shot.name);
    await page.screenshot({ path: out, type: 'jpeg', quality: 85 });
    const bytes = fs.statSync(out).size;
    console.log(`${shot.name}: ${bytes} bytes${bytes > 262144 ? '  OVER 256 KiB!' : ''}`);
    if (bytes > 262144) process.exitCode = 1;
  }
  if (errors.length > 0) {
    console.log('ERRORS during shots:', errors.join(' | '));
    process.exitCode = 1;
  }
  await browser.close();
}

main().catch((e) => { console.error('SHOTS CRASH:', e); process.exit(1); });
