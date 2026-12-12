#!/usr/bin/env node
// Pre-deploy check: index.html matches data/*.json and every article image exists.
import fs from 'fs';
import path from 'path';
import * as videos from './video-lib.mjs';
import * as articles from './article-lib.mjs';
import * as tncc from './tncc-lib.mjs';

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

for (const [, src] of html.matchAll(/src="\/(assets\/podcasts\/[^"]+)"/g)) {
  if (!fs.existsSync(path.join(articles.ROOT, src))) {
    errors.push(`Missing podcast audio in index.html: /${src}`);
  }
}

for (const [file, content] of tncc.renderAll()) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) {
    errors.push(`${path.relative(articles.ROOT, file)} is out of sync with data/tncc*. Run \`node scripts/render-tncc.mjs\` and commit the result.`);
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

if (errors.length) {
  errors.forEach((error) => console.error(`✗ ${error}`));
  process.exit(1);
}
console.log('✓ index.html and /tncc in sync, all article and newsletter images present');
