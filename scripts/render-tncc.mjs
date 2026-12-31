#!/usr/bin/env node
// Regenerate the /tncc newsletter archive, the /blog pages, the redirect map, and the site sitemap from data/tncc*, data/blog*.
import fs from 'fs';
import path from 'path';
import { renderAll, readIssues, readPosts, TNCC_DIR, BLOG_DIR } from './tncc-lib.mjs';

const files = renderAll();
fs.rmSync(TNCC_DIR, { recursive: true, force: true });
fs.rmSync(BLOG_DIR, { recursive: true, force: true });
for (const [file, content] of files) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
console.log(`✓ Rendered ${readIssues().length} issues, the /tncc index, ${readPosts().length} blog posts, the /blog index, data/tncc-redirects.csv, and sitemap.xml`);
