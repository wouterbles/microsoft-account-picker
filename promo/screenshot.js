/**
 * Screenshot Generator for Browser Extension Stores
 *
 * Usage:
 *   cd promo
 *   npm install
 *   npm run screenshots
 */

const fs = require('fs/promises');
const path = require('path');
const puppeteer = require('puppeteer');

const OUTPUT_DIR = path.join(__dirname, 'screenshots');
const HTML_FILE = path.join(__dirname, 'screenshots.html');
const VIEWPORT = {
  width: 1600,
  height: 4000,
  deviceScaleFactor: 1
};

const SCREENSHOTS = [
  { id: 'screenshot-browser', filename: 'screenshot-1.png' },
  { id: 'screenshot-features', filename: 'screenshot-2.png' },
  { id: 'screenshot-how', filename: 'screenshot-3.png' },
  { id: 'promo-marquee', filename: 'promo-marquee.png' },
  { id: 'promo-small', filename: 'promo-small.png' }
];

async function ensureOutputDirectory() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
}

async function openPage(browser) {
  const page = await browser.newPage();
  await page.setViewport(VIEWPORT);
  await page.goto(`file://${HTML_FILE}`, { waitUntil: 'networkidle0' });
  return page;
}

async function captureScreenshot(page, screenshot) {
  const element = await page.$(`#${screenshot.id}`);

  if (!element) {
    return {
      filename: screenshot.filename,
      success: false,
      reason: `Element #${screenshot.id} not found`
    };
  }

  const filePath = path.join(OUTPUT_DIR, screenshot.filename);
  await element.screenshot({ path: filePath });

  const { size } = await fs.stat(filePath);
  return {
    filename: screenshot.filename,
    success: true,
    sizeInKb: (size / 1024).toFixed(1)
  };
}

function logCaptureResult(result) {
  if (!result.success) {
    console.log(`  x ${result.reason}`);
    return;
  }

  console.log(`  - ${result.filename} (${result.sizeInKb} KB)`);
}

async function main() {
  await ensureOutputDirectory();

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await openPage(browser);

    console.log('');
    console.log('Generating screenshots...');
    console.log('');

    for (const screenshot of SCREENSHOTS) {
      const result = await captureScreenshot(page, screenshot);
      logCaptureResult(result);
    }

    console.log('');
    console.log(`Done. Output: ${OUTPUT_DIR}`);
    console.log('');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
