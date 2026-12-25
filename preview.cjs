const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
process.chdir(__dirname);
async function preview() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
    page.on('pageerror', (e) => console.error(e));
    await page.goto(pathToFileURL(__dirname + '/index.html').href);
    await page.waitForSelector('#splash', { state: 'detached', timeout: 60000 });
    await page.waitForTimeout(320);
    await page.screenshot({ path: 'preview.jpg', quality: 94 });
    await page.click('#config');
    await page.click('#night');
    await page.click('#resume');
    await page.waitForTimeout(550);
    await page.screenshot({ path: 'night.jpg', quality: 94 });
    await page.click('#config');
    await page.click('#night');
    await page.click('#resume');
    await page.click('#loot');
    await page.click('#mineLink');
    await page.waitForSelector('#interact');
    await page.waitForTimeout(550);
    await page.screenshot({ path: 'mine.jpg', quality: 94 });
    await page.click('#interact');
    // Aim for the sapphire on the first swing and photograph the returning claw.
    await page.waitForTimeout(350);
    await page.keyboard.press('f');
    await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      const start = await frame();
      while ((await frame()) - start < 995) {}
      document.getElementById('dropClaw').click();
    });
    await page.waitForFunction(
      () => document.getElementById('digInfo').textContent.includes('蓝宝石'),
      null,
      { timeout: 3000 },
    );
    await page.waitForTimeout(240);
    await page.screenshot({ path: 'mining.jpg', quality: 94 });
    await page.click('#pauseDig');
    await page.click('#leaveMine');
    // This browser context is temporary and isolated from the player's game.
    await page.evaluate(() => {
      localStorage.setItem(
        'bubu-windbell-v1',
        JSON.stringify({ got: Array.from({ length: 24 }, (_, i) => i), seen: [0, 1, 2, 3, 4, 5, 6, 7] }),
      );
    });
    await page.reload();
    await page.waitForSelector('#splash', { state: 'detached', timeout: 60000 });
    await page.click('#loot');
    await page.click('#missionGo');
    await page.click('#interact');
    await page.waitForSelector('#crossing');
    await page.waitForTimeout(2800);
    await page.screenshot({ path: 'voyage.jpg', quality: 94 });
    await page.waitForSelector('#crossing', { state: 'hidden', timeout: 60000 });
    await page.keyboard.down('w');
    await page.waitForSelector('#interact');
    await page.waitForTimeout(220);
    await page.keyboard.up('w');
    await page.waitForTimeout(620);
    await page.screenshot({ path: 'rescue.jpg', quality: 94 });
    await page.keyboard.press('f');
    await page.waitForSelector('#toast.shown');
    await page.waitForTimeout(240);
    await page.screenshot({ path: 'reunion.jpg', quality: 94 });
  } finally {
    await browser.close();
  }
}
preview().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
