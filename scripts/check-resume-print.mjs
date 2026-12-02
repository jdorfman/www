#!/usr/bin/env node
// Renders resume.html with print styles (what the PDF uses) and fails when any
// visible text is hard to read on paper, such as dark-theme colors leaking into print.

import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const MIN_CONTRAST = 4.5; // WCAG AA for normal text
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resumeUrl = pathToFileURL(path.join(rootDir, 'resume.html')).href;

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const page = await browser.newPage();
await page.emulateMedia({ media: 'print' });
await page.goto(resumeUrl, { waitUntil: 'load' });

const { canvas, failures, checked } = await page.evaluate((minContrast) => {
  /** Parse "rgb(a)(...)" into [r, g, b, a] */
  function parseColor(value) {
    const parts = value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    return [parts[0], parts[1], parts[2], parts[3] ?? 1];
  }

  /** Relative luminance per WCAG */
  function luminance([r, g, b]) {
    const channel = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  /** Background the text sits on: nearest opaque-ish ancestor, else white paper */
  function backgroundOf(el) {
    for (let node = el; node; node = node.parentElement) {
      const bg = parseColor(getComputedStyle(node).backgroundColor);
      if (bg[3] > 0.5) return bg;
    }
    return [255, 255, 255, 1];
  }

  const rootStyle = getComputedStyle(document.documentElement);
  const failures = [];
  let checked = 0;

  for (const el of document.querySelectorAll('body *')) {
    const hasText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (!hasText || el.getClientRects().length === 0) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue;

    checked += 1;
    const fg = parseColor(style.color);
    const bg = backgroundOf(el);
    const ratio = contrast(fg, bg);
    if (ratio < minContrast) {
      failures.push({
        text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 60),
        color: style.color,
        background: `rgb(${bg.slice(0, 3).join(', ')})`,
        ratio: ratio.toFixed(2),
      });
    }
  }

  return {
    canvas: {
      colorScheme: rootStyle.colorScheme,
      htmlBackground: rootStyle.backgroundColor,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
    },
    failures,
    checked,
  };
}, MIN_CONTRAST);

await browser.close();

const problems = [];

// A dark color-scheme makes Chrome paint the page margins dark in the PDF.
if (canvas.colorScheme.includes('dark')) {
  problems.push(`Print color-scheme is "${canvas.colorScheme}"; it must be light.`);
}
for (const [name, value] of [['html', canvas.htmlBackground], ['body', canvas.bodyBackground]]) {
  const [r, g, b, a] = value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  if ((a ?? 1) > 0 && Math.min(r, g, b) < 240) {
    problems.push(`Print ${name} background is ${value}; it must be white.`);
  }
}
for (const f of failures) {
  problems.push(`Low contrast ${f.ratio}:1 (${f.color} on ${f.background}): "${f.text}"`);
}

if (problems.length > 0) {
  console.error(`Resume print check failed (${problems.length} problems, ${checked} text elements checked):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(`Resume print check passed: ${checked} text elements meet ${MIN_CONTRAST}:1 contrast on white.`);
