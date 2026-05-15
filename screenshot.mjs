import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const puppeteer = require('C:/Users/Niki_/AppData/Local/Temp/puppeteer-test/node_modules/puppeteer');
import { existsSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';

const url    = process.argv[2] || 'http://localhost:3000';
const label  = process.argv[3] || '';
const outDir = './temporary screenshots';
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

const existing = readdirSync(outDir).filter(f => f.endsWith('.png'));
const n = existing.length + 1;
const fname = label ? `screenshot-${n}-${label}.png` : `screenshot-${n}.png`;
const outPath = join(outDir, fname);

const browser = await puppeteer.launch({ headless: true });
const page    = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
await page.screenshot({ path: outPath, fullPage: false });
console.log('Saved:', outPath);

// Mobile screenshot
if (!label) {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
  const mPath = join(outDir, `screenshot-${n}-mobile.png`);
  await page.screenshot({ path: mPath, fullPage: false });
  console.log('Saved (mobile):', mPath);
}

await browser.close();
