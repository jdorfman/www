#!/usr/bin/env node
// Include search-only repos without counting them toward the Blood Drive.
// Needs SOURCEGRAPH_TOKEN. Pass --dry-run to list the changes without making them.
import { readData, syncSearchContext } from './blood-drive-lib.mjs';

const dryRun = process.argv.includes('--dry-run');
const { donors, searchOnly } = readData();
const { added, removed } = await syncSearchContext([...donors, ...searchOnly], { dryRun });

const list = (label, repos) => repos.length && console.log(`${label} (${repos.length}):\n${repos.map((r) => `  ${r}`).join('\n')}`);
if (!added.length && !removed.length) console.log('blood-bank search context already matches the donors and search-only repos');
list(dryRun ? 'Would add' : 'Added', added);
list(dryRun ? 'Would remove' : 'Removed', removed);
