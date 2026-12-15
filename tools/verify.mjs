// Twinlight Atelier verification: self-test, playthrough, screenshots.
// Usage: node tools/verify.mjs [shots]   (playwright resolved from MAKEFUN_NODE_MODULES or local)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(join(process.env.HOME, 'workspace/makefun/node_modules/playwright'))); }

const PORT = 8791;
const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: root, stdio: 'ignore' });
const base = `http://127.0.0.1:${PORT}`;
await new Promise((r) => setTimeout(r, 700));

const browser = await chromium.launch();
const errors = [];
async function newPage(w = 1280, h = 800) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return page;
}
const results = {};
try {
  // 1) Pixel self-test over every level + daily + endless sample.
  const page = await newPage();
  await page.goto(`${base}/?selftest=1`);
  await page.waitForFunction(() => window.__selftest !== undefined);
  results.selftest = await page.evaluate(() => ({
    ok: window.__selftest.ok,
    levels: window.__selftest.levels.map((l) => ({
      name: l.name, elements: l.elements, diffs: l.diffs, ok: l.ok,
      minChanged: Math.min(...l.checks.map((c) => c.changedPixels)),
      labels: l.checks.map((c) => c.label),
    })),
  }));

  // 2) Playthrough: complete level 1 by real canvas clicks on the forgery panel.
  await page.goto(`${base}/`);
  await page.waitForFunction(() => window.__twinlight !== undefined);
  await page.evaluate(() => window.__twinlight.startLevel(0));
  await page.waitForTimeout(250);
  const diffs = await page.evaluate(() => window.__twinlight.state().diffs);
  const box = await page.locator('#game').boundingBox();
  for (const d of diffs) {
    // Forgery panel origin (670, 80) in 1280x800 logical space.
    await page.mouse.click(box.x + ((670 + d.x) / 1280) * box.width, box.y + ((80 + d.y) / 800) * box.height);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1400);
  results.playthrough = await page.evaluate(() => window.__twinlight.state());

  // 3) Mistake + hint + fail path on level 2.
  await page.evaluate(() => window.__twinlight.startLevel(1));
  await page.waitForTimeout(200);
  results.hintBefore = await page.evaluate(() => window.__twinlight.state().hints);
  await page.keyboard.press('h');
  await page.waitForTimeout(150);
  results.hintAfter = await page.evaluate(() => window.__twinlight.state().hints);
  // Three deliberate mistakes in a corner far from diffs (retry offsets until counted).
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const st = window.__twinlight.state();
      outer: for (let y = 30; y < 540; y += 24) {
        for (let x = 30; x < 580; x += 24) {
          if (st.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > 70)) {
            window.__twinlight.clickScene(x, y, 1);
            break outer;
          }
        }
      }
    });
    await page.waitForTimeout(120);
  }
  results.failPath = await page.evaluate(() => window.__twinlight.state());

  // 4) Mobile portrait layout renders without errors.
  const mobile = await newPage(430, 900);
  await mobile.goto(`${base}/?shot=cover`);
  await mobile.waitForTimeout(600);
  results.mobileState = await mobile.evaluate(() => window.__twinlight.state().screen);
  await mobile.screenshot({ path: '/tmp/twinlight-mobile.png' });

  // 5) The four entry screenshots, real renders at 1280x800.
  if (process.argv.includes('shots')) {
    const shots = [
      ['cover', '1-cover.jpg'], ['map', '2-level-map.jpg'],
      ['loupe', '3-loupe.jpg'], ['results', '4-results.jpg'],
    ];
    for (const [mode, file] of shots) {
      const p = await newPage(1280, 800);
      await p.goto(`${base}/?shot=${mode}`);
      await p.waitForTimeout(900);
      await p.screenshot({ path: join(root, 'screenshots', file), type: 'jpeg', quality: 86 });
      await p.close();
    }
    results.shots = shots.map((s) => s[1]);
  }
} finally {
  await browser.close();
  server.kill();
}
results.consoleErrors = errors;
console.log(JSON.stringify(results, null, 2));
const ok = results.selftest?.ok && results.playthrough?.screen === 'results'
  && results.playthrough?.result?.won && results.failPath?.overlay === 'fail'
  && errors.length === 0;
console.log(ok ? 'VERIFY OK' : 'VERIFY FAILED');
process.exit(ok ? 0 : 1);
