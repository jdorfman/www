#!/usr/bin/env node
// Recount the Blood Drive donors on sourcegraph.com and re-render /blood/.
// The nightly "Blood Drive" workflow runs this; run it by hand after editing the donor list.
import { readData, writeData, fetchCounts, updatePage } from './blood-drive-lib.mjs';

const data = readData();
const counts = await fetchCounts(data.donors);
const old = data.counts;

if (old.donors !== counts.donors || old.files !== counts.files || old.lines !== counts.lines) {
  data.counts = { ...counts, updatedAt: new Date().toISOString().slice(0, 10) };
  writeData(data);
  console.log(`Blood Drive: ${counts.donors} donors, ${counts.files} files, ${counts.lines} lines`);
} else {
  console.log('Blood Drive: counts unchanged');
}
updatePage(data);
