import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const output = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
  const capture = (filename) => page.screenshot({ path: join(output, filename), quality: 94 });
  page.on('pageerror', (e) => {
    console.error(e);
    process.exitCode = 1;
  });
  await page.goto(new URL('../dist/index.html', import.meta.url).href);
  await page.waitForSelector('#splash', { state: 'detached', timeout: 60000 });
  await page.waitForTimeout(320);
  await capture('preview.jpg');
  await page.click('#config');
  await page.click('#night');
  await page.click('#resume');
  await page.waitForTimeout(550);
  await capture('night.jpg');
  await page.click('#config');
  await page.click('#night');
  await page.click('#resume');
  await page.click('#loot');
  await page.click('#mineLink');
  await page.waitForSelector('#interact');
  await page.waitForTimeout(550);
  await capture('mine.jpg');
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
  await page.waitForFunction(() => document.getElementById('digInfo').textContent.includes('蓝宝石'), null, {
    timeout: 3000,
  });
  await page.waitForTimeout(240);
  await capture('mining.jpg');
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
  await capture('voyage.jpg');
  await page.waitForSelector('#crossing', { state: 'hidden', timeout: 60000 });
  await page.keyboard.down('w');
  await page.waitForSelector('#interact');
  await page.waitForTimeout(220);
  await page.keyboard.up('w');
  await page.waitForTimeout(620);
  await capture('rescue.jpg');
  await page.keyboard.press('f');
  await page.waitForSelector('#toast.shown');
  await page.waitForTimeout(240);
  await capture('reunion.jpg');
  await page.click('#loot');
  await page.click('#tailorLink');
  await page.waitForSelector('#interact');
  await page.waitForTimeout(2250);
  await capture('boutique.jpg');
  await page.click('#interact');
  await page.click('#enterShop');
  await page.getByRole('button', { name: '贴贴', exact: true }).click();
  await page.waitForTimeout(1120);
  await capture('wardrobe.jpg');
  await page.getByRole('button', { name: '坐好', exact: true }).click();
  for (const actor of ['布布', '一二']) {
    await page.getByRole('button', { name: actor, exact: true }).click();
    for (const [slot, item] of [
      ['头饰', '无头饰'],
      ['服装', '经典原色'],
    ]) {
      await page.getByRole('button', { name: slot, exact: true }).click();
      await page.getByRole('button', { name: item, exact: true }).click();
    }
  }
  await page.waitForTimeout(510);
  await capture('seated.jpg');
} finally {
  await browser.close();
}
