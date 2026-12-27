import fs from 'fs';
import path from 'path';
import { ROOT, escapeHtml } from './video-lib.mjs';

export const DATA_JSON = path.join(ROOT, 'data', 'blood-drive.json');
export const PAGE_HTML = path.join(ROOT, 'blood', 'index.html');
export const START_MARKER = '<!-- BLOOD_DRIVE:START -->';
export const END_MARKER = '<!-- BLOOD_DRIVE:END -->';

const GRAPHQL_URL = 'https://sourcegraph.com/.api/graphql';
const BLOBS_PER_QUERY = 100;

export function readData() {
  return JSON.parse(fs.readFileSync(DATA_JSON, 'utf8'));
}

export function writeData(data) {
  fs.writeFileSync(DATA_JSON, JSON.stringify(data, null, 2) + '\n');
}

// Run one GraphQL query against sourcegraph.com and fail loudly on any error.
// Sends SOURCEGRAPH_TOKEN when it is set; reads work anonymously, search context edits need it.
async function graphql(query, variables) {
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.SOURCEGRAPH_TOKEN) headers.Authorization = `token ${process.env.SOURCEGRAPH_TOKEN}`;
  const response = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`Sourcegraph GraphQL request failed (${response.status})`);
  const body = await response.json();
  if (body.errors) throw new Error(`Sourcegraph GraphQL error: ${body.errors.map((e) => e.message).join('; ')}`);
  return body.data;
}

// Count one donor's .blood files and their lines at the default branch on sourcegraph.com
async function countRepo(repo) {
  const name = `github.com/${repo}`;
  const listing = await graphql(`{ repository(name: ${JSON.stringify(name)}) { commit(rev: "HEAD") { oid fileNames } } }`);
  const commit = listing.repository?.commit;
  if (!commit) throw new Error(`${repo} is not on sourcegraph.com yet. Get it indexed or remove it from data/blood-drive.json.`);

  const files = commit.fileNames.filter((file) => file.endsWith('.blood'));
  let lines = 0;
  for (let i = 0; i < files.length; i += BLOBS_PER_QUERY) {
    const batch = files.slice(i, i + BLOBS_PER_QUERY);
    const aliases = batch.map((file, j) => `f${j}: blob(path: ${JSON.stringify(file)}) { totalLines }`).join(' ');
    const blobs = await graphql(`{ repository(name: ${JSON.stringify(name)}) { commit(rev: "${commit.oid}") { ${aliases} } } }`);
    batch.forEach((file, j) => {
      const blob = blobs.repository.commit[`f${j}`];
      if (!blob) throw new Error(`Sourcegraph returned no blob for ${repo}/${file}`);
      lines += blob.totalLines;
    });
  }
  return { files: files.length, lines };
}

// Totals across every donor; throws rather than returning a partial count
export async function fetchCounts(donors) {
  let files = 0;
  let lines = 0;
  for (const repo of donors) {
    const counts = await countRepo(repo);
    files += counts.files;
    lines += counts.lines;
  }
  return { donors: donors.length, files, lines };
}

const SEARCH_CONTEXT = '@justin.dorfman-zcrvm/blood-bank';

// Make the blood-bank search context hold exactly the donors, keeping its name, description, visibility, and query.
// Returns the repos added and removed; with dryRun it only reports them.
export async function syncSearchContext(donors, { dryRun = false } = {}) {
  const { searchContextBySpec: context } = await graphql(
    `query ($spec: String!) { searchContextBySpec(spec: $spec) { id name description public query viewerCanManage repositories { repository { name } } } }`,
    { spec: SEARCH_CONTEXT },
  );
  if (!context) throw new Error(`Search context ${SEARCH_CONTEXT} not found`);

  const key = (name) => name.toLowerCase();
  const wanted = new Map(donors.map((repo) => [key(`github.com/${repo}`), `github.com/${repo}`]));
  const current = new Map(context.repositories.map((r) => [key(r.repository.name), r.repository.name]));
  const added = [...wanted].filter(([k]) => !current.has(k)).map(([, name]) => name);
  const removed = [...current].filter(([k]) => !wanted.has(k)).map(([, name]) => name);
  if (dryRun || (added.length === 0 && removed.length === 0)) return { added, removed };
  if (!context.viewerCanManage) throw new Error(`Set SOURCEGRAPH_TOKEN to a token that can edit ${SEARCH_CONTEXT}`);

  // The mutation takes repository IDs and replaces the whole list
  const names = [...wanted.values()];
  const ids = [];
  for (let i = 0; i < names.length; i += BLOBS_PER_QUERY) {
    const batch = names.slice(i, i + BLOBS_PER_QUERY);
    const data = await graphql(`{ ${batch.map((name, j) => `r${j}: repository(name: ${JSON.stringify(name)}) { id }`).join(' ')} }`);
    batch.forEach((name, j) => {
      if (!data[`r${j}`]) throw new Error(`${name} is not on sourcegraph.com`);
      ids.push(data[`r${j}`].id);
    });
  }
  await graphql(
    `mutation ($id: ID!, $context: SearchContextEditInput!, $repos: [SearchContextRepositoryRevisionsInput!]!) { updateSearchContext(id: $id, searchContext: $context, repositories: $repos) { id } }`,
    {
      id: context.id,
      context: { name: context.name, description: context.description, public: context.public, query: context.query },
      repos: ids.map((repositoryID) => ({ repositoryID, revisions: ['HEAD'] })),
    },
  );
  return { added, removed };
}

function formatDate(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function renderBag(fill) {
  const top = 28;
  const height = 96;
  const level = top + height * (1 - fill);
  const ticks = [0.25, 0.5, 0.75]
    .map((t) => `<line x1="62" x2="74" y1="${top + height * t}" y2="${top + height * t}" class="bag-tick"/>`)
    .join('');
  return `<svg class="drive-bag" viewBox="0 0 88 150">
          <defs><clipPath id="bag-clip"><rect x="10" y="${top}" width="68" height="${height}" rx="14"/></clipPath></defs>
          <rect x="36" y="2" width="16" height="14" rx="3" class="bag-port"/>
          <line x1="44" y1="16" x2="44" y2="${top}" class="bag-port"/>
          <rect x="10" y="${top}" width="68" height="${height}" rx="14" class="bag-body"/>
          <rect x="10" y="${level.toFixed(1)}" width="68" height="${(top + height - level).toFixed(1)}" class="bag-blood" clip-path="url(#bag-clip)"/>
          ${ticks}
          <line x1="44" y1="${top + height}" x2="44" y2="150" class="bag-line"/>
        </svg>`;
}

export function renderBlock({ goal, counts, donateUrl, searchUrl }) {
  const fill = Math.min(counts.donors / goal, 1);
  const remaining = goal - counts.donors;
  const progress =
    remaining > 0
      ? `${remaining} more public Blood ${remaining === 1 ? 'repo' : 'repos'} to fill the bag.`
      : 'Goal reached. The bag is full, and the drive keeps going.';
  const n = (value) => value.toLocaleString('en-US');
  const donorsLink = (text) =>
    `<a class="drive-link" href="${escapeHtml(searchUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Search the ${counts.donors} donor repos on Sourcegraph">${text}</a>`;
  return `${START_MARKER}
    <section class="drive" aria-labelledby="drive-title">
      <div class="drive-head">
        <h2 id="drive-title" class="drive-title"><span>Blood</span> Drive</h2>
        <p class="drive-updated">Last change ${formatDate(counts.updatedAt)} · checked nightly</p>
      </div>
      <div class="drive-iv" aria-hidden="true">
        ${renderBag(fill)}
        <div class="drive-tube"></div>
      </div>
      <div class="drive-goal">
        <p><span class="drive-big">${donorsLink(counts.donors)}</span> <span class="drive-label">of ${goal} donors</span></p>
        <p class="drive-copy">${progress}</p>
      </div>
      <dl class="drive-stats">
        <div><dt>donors (repos)</dt><dd>${donorsLink(n(counts.donors))}</dd></div>
        <div><dt>units (<code>.blood</code> files)</dt><dd>${n(counts.files)}</dd></div>
        <div><dt>lines of Blood</dt><dd>${n(counts.lines)}</dd></div>
      </dl>
      <div class="drive-rules">
        <h3 class="drive-rules-title">What counts</h3>
        <ul class="drive-rules-list">
          <li>3+ GitHub stars</li>
          <li>50 KB+ of its own Blood code</li>
          <li>A <code>package.blood</code> or <code>workspace.blood</code> manifest</li>
        </ul>
        <p class="drive-label">Forks, copies, dotfiles, Nix configs, other languages named Blood, and SHA-256 repos don't count.</p>
      </div>
      <div class="drive-donate">
        <a class="drive-button" href="${escapeHtml(donateUrl)}" target="_blank" rel="noopener noreferrer">Donate .blood</a>
        <p class="drive-label">Built something in Blood? <a class="drive-link" href="${escapeHtml(donateUrl)}" target="_blank" rel="noopener noreferrer">Add your repo</a>. I review each one before it joins the drive.</p>
      </div>
    </section>
    ${END_MARKER}`;
}

export function renderPage(html, data) {
  const start = html.indexOf(START_MARKER);
  const end = html.indexOf(END_MARKER);
  if (start === -1 || end === -1) throw new Error(`Missing ${START_MARKER} / ${END_MARKER} in blood/index.html`);
  return html.slice(0, start) + renderBlock(data) + html.slice(end + END_MARKER.length);
}

export function updatePage(data = readData()) {
  const html = fs.readFileSync(PAGE_HTML, 'utf8');
  fs.writeFileSync(PAGE_HTML, renderPage(html, data));
}
