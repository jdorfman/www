#!/usr/bin/env node
// Pre-deploy check: index.html matches data/*.json and every article image exists.
import fs from 'fs';
import path from 'path';
import * as videos from './video-lib.mjs';
import * as articles from './article-lib.mjs';
import * as tncc from './tncc-lib.mjs';
import * as bloodDrive from './blood-drive-lib.mjs';

const errors = [];
const html = fs.readFileSync(videos.INDEX_HTML, 'utf8');

// Cloudflare skips new top-level pages unless .assetsignore explicitly includes them.
const assetRules = new Set(fs.readFileSync(path.join(articles.ROOT, '.assetsignore'), 'utf8').split(/\r?\n/));
for (const entry of fs.readdirSync(articles.ROOT, { withFileTypes: true })) {
  if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
  const directory = entry.isDirectory();
  const page = directory ? `${entry.name}/index.html` : entry.name;
  if (!page.endsWith('.html') || !fs.existsSync(path.join(articles.ROOT, page))) continue;
  const rule = `!/${entry.name}${directory ? '/' : ''}`;
  if (!assetRules.has(rule)) {
    errors.push(`Cloudflare will skip ${page}. Add \`${rule}\` to .assetsignore to publish it.`);
  }
}

if (articles.renderIndexHtml(videos.renderIndexHtml(html)) !== html) {
  errors.push(
    'index.html is out of sync with data/*.json. Run `node scripts/render-videos.mjs && node scripts/render-articles.mjs` and commit the result (do not hand-edit generated blocks).'
  );
}

const llms = fs.readFileSync(videos.LLMS_TXT, 'utf8');
if (articles.renderLlmsTxt(videos.renderLlmsTxt(llms)) !== llms) {
  errors.push(
    'llms.txt is out of sync with data/*.json. Run `node scripts/render-videos.mjs && node scripts/render-articles.mjs` and commit the result.'
  );
}

// llms.txt repeats the /about/ FAQ word for word so answer engines quote the same text
const aboutHtml = fs.readFileSync(path.join(articles.ROOT, 'about', 'index.html'), 'utf8');
for (const [, question, answer] of aboutHtml.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)) {
  if (!llms.includes(`### ${question}\n\n${answer}\n`)) {
    errors.push(`llms.txt FAQ does not match /about/ for "${question}". Copy the question and answer from about/index.html.`);
  }
}

for (const article of articles.readArticles()) {
  if (!fs.existsSync(path.join(articles.ROOT, article.image))) {
    errors.push(`Missing image for "${article.title}": ${article.image}`);
  }
}

for (const [, src] of html.matchAll(/src="\/(assets\/podcasts\/[^"]+)"/g)) {
  if (!fs.existsSync(path.join(articles.ROOT, src))) {
    errors.push(`Missing podcast audio in index.html: /${src}`);
  }
}

for (const [file, content] of tncc.renderAll()) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) {
    errors.push(`${path.relative(articles.ROOT, file)} is out of sync with data/tncc* or data/blog*. Run \`node scripts/render-tncc.mjs\` and commit the result.`);
  }
  for (const [, src] of content.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!fs.existsSync(path.join(articles.ROOT, decodeURI(src)))) {
      errors.push(`Missing asset in ${path.relative(articles.ROOT, file)}: ${src}`);
    }
  }
  if (/__GHOST_URL__|ghost\.io|tncc-newsletter\.com\/content/.test(content)) {
    errors.push(`${path.relative(articles.ROOT, file)} still references Ghost-hosted content`);
  }
}

const bloodPage = fs.readFileSync(bloodDrive.PAGE_HTML, 'utf8');
if (bloodDrive.renderPage(bloodPage, bloodDrive.readData()) !== bloodPage) {
  errors.push('blood/index.html is out of sync with data/blood-drive.json. Run `node scripts/update-blood-drive.mjs` and commit the result.');
}
for (const [file, render] of [[bloodDrive.TOP_HTML, bloodDrive.renderTopPage], [bloodDrive.DROPS_HTML, bloodDrive.renderDropsPage]]) {
  if (!fs.existsSync(file) || render(bloodDrive.readData()) !== fs.readFileSync(file, 'utf8')) {
    errors.push(`${path.relative(articles.ROOT, file)} is out of sync with data/blood-drive.json. Run \`node scripts/update-blood-drive.mjs\` and commit the result.`);
  }
}
for (const card of [bloodDrive.CARD_PNG, bloodDrive.TOP_PNG, bloodDrive.DROPS_PNG]) {
  if (!fs.existsSync(card)) {
    errors.push(`Missing ${path.relative(articles.ROOT, card)}. Run \`node scripts/update-blood-drive.mjs --card\` and commit it.`);
  }
}

if (errors.length) {
  errors.forEach((error) => console.error(`✗ ${error}`));
  process.exit(1);
}
console.log('✓ index.html, llms.txt, /tncc, /blog, and /blood in sync, all article and newsletter images present');
