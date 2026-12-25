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
  } finally {
    await browser.close();
  }
}
preview().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
