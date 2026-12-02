#!/usr/bin/env node
// Pre-deploy check: index.html matches data/*.json and every article image exists.
import fs from 'fs';
import path from 'path';
import * as videos from './video-lib.mjs';
import * as articles from './article-lib.mjs';

const errors = [];
const html = fs.readFileSync(videos.INDEX_HTML, 'utf8');

if (articles.renderIndexHtml(videos.renderIndexHtml(html)) !== html) {
  errors.push(
    'index.html is out of sync with data/*.json. Run `node scripts/render-videos.mjs && node scripts/render-articles.mjs` and commit the result (do not hand-edit generated blocks).'
  );
}

for (const article of articles.readArticles()) {
  if (!fs.existsSync(path.join(articles.ROOT, article.image))) {
    errors.push(`Missing image for "${article.title}": ${article.image}`);
  }
}

if (errors.length) {
  errors.forEach((error) => console.error(`✗ ${error}`));
  process.exit(1);
}
console.log('✓ index.html in sync and all article images present');
