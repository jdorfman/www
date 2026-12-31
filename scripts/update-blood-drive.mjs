#!/usr/bin/env node
// Recount the Blood Drive donors on sourcegraph.com and re-render /blood/.
// The nightly "Blood Drive" workflow runs this; run it by hand after editing the donor list.
// Dates new donors and closes each bag of bagSize donors as it fills.
// Re-renders the share cards when the counts change; pass --card to re-render them anyway, such as after a design change.
import fs from 'fs';
import { readData, writeData, donorHeads, fetchCounts, fillBags, updatePage, renderCards, CARD_PNG, TOP_PNG, DROPS_PNG } from './blood-drive-lib.mjs';

const data = readData();
const heads = await donorHeads(data);
if (process.argv.includes('--preflight')) {
  for (const repo of data.donors) {
    const head = heads.get(repo);
    if (head.oid && !head.fork) continue;
    console.error(`${repo}: ${head.fork ? 'fork' : head.error}`);
    process.exitCode = 1;
  }
  if (!process.exitCode) console.log(`Verified ${data.donors.length} non-fork Sourcegraph HEADs`);
  process.exit(process.exitCode ?? 0);
}
const counts = await fetchCounts(data.donors, '.tmp/blood-counts', heads);
const bagsChanged = fillBags(data);
const old = data.counts;
const { donors, files, lines } = counts;
const totalsChanged = old.donors !== donors || old.files !== files || old.lines !== lines;
const changed = totalsChanged || JSON.stringify(old.repos) !== JSON.stringify(counts.repos);

if (changed) {
  const at = new Date().toISOString();
  if (totalsChanged) data.history.push({ at, donors, files, lines });
  data.counts = { ...counts, updatedAt: at.slice(0, 10) };
  console.log(`Blood Drive: ${counts.donors} donors, ${counts.files} files, ${counts.lines} lines, ${data.bags.length} bags filled`);
} else {
  console.log('Blood Drive: counts unchanged');
}
if (changed || bagsChanged) writeData(data);
if (changed || bagsChanged || process.argv.includes('--card') || [CARD_PNG, TOP_PNG, DROPS_PNG].some((png) => !fs.existsSync(png))) renderCards(data);
updatePage(data);
