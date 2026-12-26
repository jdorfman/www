#!/usr/bin/env node
// Make the blood-bank search context on sourcegraph.com hold exactly the Blood Drive donors.
// Needs SOURCEGRAPH_TOKEN. Pass --dry-run to list the changes without making them.
import { readData, syncSearchContext } from './blood-drive-lib.mjs';

const dryRun = process.argv.includes('--dry-run');
const { added, removed } = await syncSearchContext(readData().donors, { dryRun });

const list = (label, repos) => repos.length && console.log(`${label} (${repos.length}):\n${repos.map((r) => `  ${r}`).join('\n')}`);
if (!added.length && !removed.length) console.log('blood-bank search context already matches the donors');
list(dryRun ? 'Would add' : 'Added', added);
list(dryRun ? 'Would remove' : 'Removed', removed);
