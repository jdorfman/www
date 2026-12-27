#!/usr/bin/env node
// Find new public Blood repos on GitHub that clear the Blood Drive bar, then print
// the Sourcegraph admin list and the blood-bank search context config.
// Usage: node .agents/skills/generate-blood-files/scripts/find-blood-repos.mjs [--skip-search]
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, '.tmp', 'blood-scan');
const CANDIDATES = path.join(CACHE_DIR, 'candidates.txt');
const SCANS = path.join(CACHE_DIR, 'scans.json');

const MIN_STARS = 3;
const MIN_OWN_BYTES = 50_000; // about 1,500 lines of the repo's own Blood code
const COPY_SHARE = 0.5; // a repo whose Blood files are mostly in an older candidate is a copy
const SKIP_NAME = /dotfiles|nur-|\.nix$/i;

const donors = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'blood-drive.json'), 'utf8')).donors;
const excluded = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, 'excluded.json'), 'utf8'));
const lower = (list) => new Set(list.map((r) => r.toLowerCase()));
const donorSet = lower(donors);
const excludedSet = lower(Object.keys(excluded));

fs.mkdirSync(CACHE_DIR, { recursive: true });
const log = (msg) => process.stderr.write(`${msg}\n`);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Run `gh api` and parse JSON; null on 404/409 (missing or empty repo), retries otherwise
async function gh(args) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await new Promise((ok) => execFile('gh', ['api', ...args], { maxBuffer: 1 << 28 }, (e, out, err) => ok({ e, out, err })));
    if (!res.e) return JSON.parse(res.out);
    if (/HTTP 40[49]|Not Found|Git Repository is empty/i.test(res.err)) return null;
    await sleep(/rate limit|secondary/i.test(res.err) ? 60_000 : 5_000);
  }
  throw new Error(`gh api ${args.join(' ')} kept failing`);
}

// GitHub code search returns at most 1,000 hits per query, so split by file size
async function searchGitHub() {
  const found = new Set(fs.existsSync(CANDIDATES) ? fs.readFileSync(CANDIDATES, 'utf8').split('\n').filter(Boolean) : []);
  const sizes = ['<200', '200..500', '500..1000', '1000..2000', '2000..5000', '5000..20000', '>20000'];
  for (const base of ['filename:package.blood', 'filename:workspace.blood', 'extension:blood']) {
    for (const size of sizes) {
      for (let page = 1; page <= 10; page++) {
        const res = await gh(['-X', 'GET', 'search/code', '-f', `q=${base} size:${size}`, '-f', 'per_page=100', '-f', `page=${page}`]);
        const items = res?.items ?? [];
        items.forEach((item) => found.add(item.repository.full_name));
        await sleep(7_000); // code search allows 10 requests a minute
        if (items.length < 100) break;
      }
      fs.writeFileSync(CANDIDATES, [...found].sort().join('\n') + '\n');
      log(`searched ${base} size:${size}: ${found.size} repos so far`);
    }
  }
  return [...found];
}

// Metadata plus every .blood file (path, size, blob hash) at the default branch
async function scanRepo(repo) {
  const meta = await gh([`repos/${repo}`]);
  if (!meta) return { missing: true };
  const tree = await gh([`repos/${meta.full_name}/git/trees/${meta.default_branch}?recursive=1`]);
  const files = (tree?.tree ?? []).filter((x) => x.type === 'blob' && x.path.endsWith('.blood')).map((x) => ({ p: x.path, s: x.size, h: x.sha }));
  return { name: meta.full_name, fork: meta.fork, stars: meta.stargazers_count, created: meta.created_at, desc: meta.description, files };
}

async function scanAll(repos) {
  const scans = fs.existsSync(SCANS) ? JSON.parse(fs.readFileSync(SCANS, 'utf8')) : {};
  if (!scans.__stdlib) {
    const tree = await gh(['repos/anomalyco/blood/git/trees/HEAD?recursive=1']);
    scans.__stdlib = tree.tree.filter((x) => x.type === 'blob').map((x) => x.sha);
  }
  const todo = repos.filter((r) => !scans[r]);
  let done = 0;
  async function worker() {
    while (todo.length) {
      const repo = todo.shift();
      scans[repo] = await scanRepo(repo);
      if (++done % 50 === 0) {
        fs.writeFileSync(SCANS, JSON.stringify(scans));
        log(`scanned ${done} of ${done + todo.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  fs.writeFileSync(SCANS, JSON.stringify(scans));
  return scans;
}

// Score each repo by Blood code that is its own: not from anomalyco/blood, not first seen in an older candidate
function score(repos, scans) {
  const stdlib = new Set(scans.__stdlib);
  const owners = new Map();
  for (const r of repos) for (const f of scans[r].files ?? []) {
    if (!owners.has(f.h)) owners.set(f.h, new Set());
    owners.get(f.h).add(r);
  }
  return repos.filter((r) => !scans[r].missing).map((r) => {
    const s = scans[r];
    const own = s.files.filter((f) => !stdlib.has(f.h)
      && ![...owners.get(f.h)].some((o) => o !== r && scans[o].created < s.created)
      && !/(^|\/)(package|workspace)\.blood$/.test(f.p));
    const mine = s.files.filter((f) => !stdlib.has(f.h)).map((f) => f.h);
    const shared = new Map();
    for (const h of mine) for (const o of owners.get(h)) if (o !== r) shared.set(o, (shared.get(o) ?? 0) + 1);
    let copyOf = null;
    let copyShare = 0;
    for (const [o, n] of shared) {
      if (n / mine.length > copyShare && scans[o].created <= s.created) { copyShare = n / mine.length; copyOf = o; }
    }
    return { repo: s.name, fork: s.fork, stars: s.stars, desc: s.desc, files: s.files, ownBytes: own.reduce((a, f) => a + f.s, 0), copyOf, copyShare };
  });
}

// The manifest must use anomalyco's syntax; other languages also named Blood use .blood files
async function hasBloodManifest(row) {
  const manifest = row.files.filter((f) => /(^|\/)(package|workspace)\.blood$/.test(f.p))
    .sort((a, b) => a.p.split('/').length - b.p.split('/').length)[0];
  if (!manifest) return false;
  const blob = await gh([`repos/${row.repo}/git/blobs/${manifest.h}`]);
  const text = blob ? Buffer.from(blob.content, 'base64').toString() : '';
  return /^\s*(\/\/.*\n\s*)*(Package|Workspace)\s*\{/m.test(text);
}

// Sourcegraph cannot clone SHA-256 repos (64-character object IDs)
async function usesSha256(repo) {
  const out = await new Promise((ok) => execFile('git', ['-c', 'credential.helper=', 'ls-remote', `https://github.com/${repo}`, 'HEAD'], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }, (e, stdout) => ok(e ? '' : stdout)));
  return /^[0-9a-f]{64}\s/.test(out);
}

// Repos sourcegraph.com has cloned, checked 40 at a time over GraphQL
async function indexedOnSourcegraph(repos) {
  const indexed = new Set();
  for (let i = 0; i < repos.length; i += 40) {
    const chunk = repos.slice(i, i + 40);
    const query = '{' + chunk.map((r, k) => `r${k}: repository(name: ${JSON.stringify(`github.com/${r}`)}) { mirrorInfo { cloned } }`).join(' ') + '}';
    const res = await fetch('https://sourcegraph.com/.api/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
    const { data } = await res.json();
    chunk.forEach((r, k) => { if (data?.[`r${k}`]?.mirrorInfo?.cloned) indexed.add(r); });
  }
  return indexed;
}

const candidates = process.argv.includes('--skip-search') && fs.existsSync(CANDIDATES)
  ? fs.readFileSync(CANDIDATES, 'utf8').split('\n').filter(Boolean)
  : await searchGitHub();
const pool = candidates.filter((r) => !/^anomalyco\//i.test(r));
const scans = await scanAll(pool);
const rows = score(pool, scans);
const byName = new Map(rows.map((r) => [r.repo, r]));

const passing = rows.filter((r) => !donorSet.has(r.repo.toLowerCase()) && !excludedSet.has(r.repo.toLowerCase())
  && !r.fork && r.stars >= MIN_STARS && !SKIP_NAME.test(r.repo)
  // A copy stays only when it has more stars than the repo it matches, as when a library was vendored elsewhere first
  && (r.copyShare < COPY_SHARE ? r.ownBytes >= MIN_OWN_BYTES : r.stars > (byName.get(scans[r.copyOf]?.name)?.stars ?? 0)));

const fresh = [];
const skipped = [];
for (const row of passing) {
  if (!(await hasBloodManifest(row))) skipped.push(`${row.repo}: manifest is not anomalyco Blood syntax`);
  else if (await usesSha256(row.repo)) skipped.push(`${row.repo}: SHA-256 repo, which Sourcegraph cannot clone`);
  else fresh.push(row);
}
fresh.sort((a, b) => b.stars - a.stars);

const indexed = await indexedOnSourcegraph(fresh.map((r) => r.repo));
const admin = fresh.filter((r) => !indexed.has(r.repo)).map((r) => `    "${r.repo}",`);
const context = [...donors, ...fresh.map((r) => r.repo)]
  .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
  .map((r) => ({ repository: `github.com/${r}`, revisions: ['HEAD'] }));

fs.writeFileSync(path.join(CACHE_DIR, 'new-repos.json'), JSON.stringify(fresh.map((r) => ({ repo: r.repo, stars: r.stars, kb: Math.round(r.ownBytes / 1000), indexed: indexed.has(r.repo), desc: r.desc })), null, 2) + '\n');

console.log(`New repos that clear the bar: ${fresh.length} (${indexed.size} already on sourcegraph.com, ${admin.length} to add)`);
console.log(`Already indexed: ${[...indexed].join(', ') || 'none'}`);
if (skipped.length) console.log(`Skipped:\n${skipped.map((s) => `  ${s}`).join('\n')}`);
console.log('\n=== ADMIN ===');
console.log(admin.join('\n'));
console.log('\n=== SEARCH CONTEXT ===');
console.log(JSON.stringify(context, null, 2));
