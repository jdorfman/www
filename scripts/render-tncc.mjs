#!/usr/bin/env node
// Regenerate the /tncc newsletter archive pages, redirect map, and site sitemap from data/tncc.json and data/tncc/*.html.
import fs from 'fs';
import path from 'path';
import { renderAll, TNCC_DIR } from './tncc-lib.mjs';

const files = renderAll();
fs.rmSync(TNCC_DIR, { recursive: true, force: true });
for (const [file, content] of files) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
console.log(`✓ Rendered ${files.size - 3} issues, the /tncc index, data/tncc-redirects.csv, and sitemap.xml`);
