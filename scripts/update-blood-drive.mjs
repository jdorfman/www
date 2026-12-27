#!/usr/bin/env node
// Recount the Blood Drive donors on sourcegraph.com and re-render /blood/.
// The nightly "Blood Drive" workflow runs this; run it by hand after editing the donor list.
// Re-renders the share cards when the counts change; pass --card to re-render them anyway, such as after a design change.
import fs from 'fs';
import { readData, writeData, fetchCounts, updatePage, renderCards, CARD_PNG, TOP_PNG, DROPS_PNG } from './blood-drive-lib.mjs';

const data = readData();
const counts = await fetchCounts(data.donors);
const old = data.counts;
const changed =
  old.donors !== counts.donors || old.files !== counts.files || old.lines !== counts.lines ||
  JSON.stringify(old.repos) !== JSON.stringify(counts.repos);

if (changed) {
  data.counts = { ...counts, updatedAt: new Date().toISOString().slice(0, 10) };
  writeData(data);
  console.log(`Blood Drive: ${counts.donors} donors, ${counts.files} files, ${counts.lines} lines`);
} else {
  console.log('Blood Drive: counts unchanged');
}
updatePage(data);
if (changed || process.argv.includes('--card') || [CARD_PNG, TOP_PNG, DROPS_PNG].some((png) => !fs.existsSync(png))) renderCards(data);
