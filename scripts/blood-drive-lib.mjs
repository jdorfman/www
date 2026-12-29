import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createHash } from 'node:crypto';
import { ROOT, escapeHtml } from './video-lib.mjs';

export const DATA_JSON = path.join(ROOT, 'data', 'blood-drive.json');
export const PAGE_HTML = path.join(ROOT, 'blood', 'index.html');
export const START_MARKER = '<!-- BLOOD_DRIVE:START -->';
export const END_MARKER = '<!-- BLOOD_DRIVE:END -->';
export const CARD_PNG = path.join(ROOT, 'assets', 'blood-drive-card.png');
export const TOP_PNG = path.join(ROOT, 'assets', 'blood-drive-top.png');
export const TOP_HTML = path.join(ROOT, 'blood', 'top', 'index.html');
export const DROPS_PNG = path.join(ROOT, 'assets', 'blood-drive-drops.png');
export const DROPS_HTML = path.join(ROOT, 'blood', 'drops', 'index.html');
const TOP_SIZE = 10;
const PAGE_URL = 'https://www.justindorfman.com/blood/';
const TOP_URL = 'https://www.justindorfman.com/blood/top/';
const DROPS_URL = 'https://www.justindorfman.com/blood/drops/';
const ANTON_WOFF2 = path.join(ROOT, 'assets', 'fonts', 'anton.woff2');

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
  const listing = await graphql(`{ repository(name: ${JSON.stringify(name)}) { isFork commit(rev: "HEAD") { oid fileNames } } }`);
  const commit = listing.repository?.commit;
  if (!commit) throw new Error(`${repo} is not on sourcegraph.com yet. Get it indexed or remove it from data/blood-drive.json.`);
  if (listing.repository.isFork) throw new Error(`${repo} is a fork, and forks don't count. Remove it from data/blood-drive.json.`);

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

// Totals across every donor, plus each donor's counts from biggest to smallest; throws rather than returning a partial count
export async function fetchCounts(donors) {
  let files = 0;
  let lines = 0;
  const repos = [];
  for (const repo of donors) {
    const counts = await countRepo(repo);
    files += counts.files;
    lines += counts.lines;
    repos.push({ repo, ...counts });
  }
  repos.sort((a, b) => b.lines - a.lines || a.repo.localeCompare(b.repo));
  return { donors: donors.length, files, lines, repos };
}

// The biggest donors by lines
function topDonors(counts) {
  return counts.repos.slice(0, TOP_SIZE);
}

// Share of all counted lines held by the top donors, as a whole percent
function topShare(counts) {
  return Math.round((topDonors(counts).reduce((sum, r) => sum + r.lines, 0) / counts.lines) * 100);
}

// Squarified treemap: lays out items (biggest first, each with .lines) in the rectangle, keeping cells close to square
function squarify(items, x, y, w, h) {
  const total = items.reduce((sum, r) => sum + r.lines, 0);
  const cells = items.map((r) => ({ ...r, area: (r.lines / total) * w * h }));
  const worst = (row, side) => {
    const sum = row.reduce((t, r) => t + r.area, 0);
    return Math.max((side * side * row[0].area) / (sum * sum), (sum * sum) / (side * side * row[row.length - 1].area));
  };
  const out = [];
  let rest = cells;
  while (rest.length) {
    const side = Math.min(w, h);
    let i = 1;
    while (i < rest.length && worst(rest.slice(0, i + 1), side) <= worst(rest.slice(0, i), side)) i++;
    const row = rest.slice(0, i);
    rest = rest.slice(i);
    const sum = row.reduce((t, r) => t + r.area, 0);
    if (w >= h) {
      const cw = sum / h;
      let cy = y;
      for (const r of row) { out.push({ ...r, x, y: cy, w: cw, h: r.area / cw }); cy += r.area / cw; }
      x += cw; w -= cw;
    } else {
      const ch = sum / w;
      let cx = x;
      for (const r of row) { out.push({ ...r, x: cx, y, w: r.area / ch, h: ch }); cx += r.area / ch; }
      y += ch; h -= ch;
    }
  }
  return out;
}

// A donor repo's page on Sourcegraph
function repoUrl(repo) {
  return `https://sourcegraph.com/r/github.com/${repo}`;
}

// Every donor with Blood code as one block sized by lines; top donors in bright red. links adds a Sourcegraph link and tooltip text (data-tip, shown by the page's script) per block.
function renderTreemap(counts, { x = 0, y = 0, w, h, font, links = false }) {
  const live = counts.repos.filter((r) => r.lines > 0);
  const f = (v) => +v.toFixed(1);
  return squarify(live, x, y, w, h).map((c, i) => {
    const name = c.repo.split('/')[1];
    const fits = Math.floor((c.w - 10) / (font * 0.62));
    const label = c.w > font * 6 && c.h > font * 2.8
      ? `<text x="${f(c.x + 6)}" y="${f(c.y + font + 4)}" font-size="${font}" font-weight="600" fill="#fff">${escapeHtml(name.length > fits ? `${name.slice(0, Math.max(1, fits - 1))}…` : name)}</text><text x="${f(c.x + 6)}" y="${f(c.y + font * 2.2 + 4)}" font-size="${font * 0.85}" fill="#ffd6dc">${shortCount(c.lines)}</text>`
      : '';
    const opacity = i < TOP_SIZE ? 1 : (0.35 + 0.5 * (1 - i / live.length)).toFixed(2);
    const rect = `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="${i < TOP_SIZE ? '#dc1f3a' : '#7a1424'}" fill-opacity="${opacity}" stroke="#0a0a0a" stroke-width="1"/>`;
    return links
      ? `<a href="${escapeHtml(repoUrl(c.repo))}" target="_blank" rel="noopener noreferrer" tabindex="-1" data-tip="${escapeHtml(c.repo)} · ${c.lines.toLocaleString('en-US')} lines">${rect}${label}</a>`
      : rect + label;
  }).join('');
}

// 2945717 -> 2.95M, 748053 -> 748K
function shortCount(value) {
  if (value >= 1e6) return `${(value / 1e6).toFixed(value >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')}M`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
  return String(value);
}

const SEARCH_CONTEXT = '@justin.dorfman-zcrvm/blood-bank';

// Sync the requested repos, keeping the context's name, description, visibility, and query.
// Returns the repos added and removed; with dryRun it only reports them.
export async function syncSearchContext(repos, { dryRun = false } = {}) {
  const { searchContextBySpec: context } = await graphql(
    `query ($spec: String!) { searchContextBySpec(spec: $spec) { id name description public query viewerCanManage repositories { repository { name } } } }`,
    { spec: SEARCH_CONTEXT },
  );
  if (!context) throw new Error(`Search context ${SEARCH_CONTEXT} not found`);

  const key = (name) => name.toLowerCase();
  const wanted = new Map(repos.map((repo) => [key(`github.com/${repo}`), `github.com/${repo}`]));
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

// Stamp today's date on new donors, then close every bag the donors have filled.
// The oldest unbagged donors (by join date, then name) fill each bag, and the donor that fills it dates it.
// Returns true when it changed the data.
export function fillBags(data, today = new Date().toISOString().slice(0, 10)) {
  const before = JSON.stringify([data.joined, data.bags]);
  const joined = data.joined ?? {};
  data.joined = Object.fromEntries(data.donors.map((repo) => [repo, joined[repo] ?? today]));
  data.bags ??= [];
  const bagged = new Set(data.bags.flatMap((bag) => bag.donors));
  const queue = data.donors
    .filter((repo) => !bagged.has(repo))
    .sort((a, b) => data.joined[a].localeCompare(data.joined[b]) || a.localeCompare(b));
  while (queue.length >= data.bagSize) {
    const donors = queue.splice(0, data.bagSize);
    data.bags.push({ filledAt: data.joined[donors.at(-1)], donors });
  }
  return JSON.stringify([data.joined, data.bags]) !== before;
}

// Whole days from one ISO date to another
function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
}

// The bag being filled and the stats of each filled bag, from the saved bags and the latest counts
function bagProgress({ bagSize, bags = [], joined = {}, donors, counts }) {
  const byRepo = new Map(counts.repos.map((r) => [r.repo, r]));
  const bagged = new Set(bags.flatMap((bag) => bag.donors));
  const filled = bags.map((bag, i) => {
    const repos = bag.donors.map((repo) => byRepo.get(repo)).filter(Boolean);
    const startedAt = i ? bags[i - 1].filledAt : bag.donors.map((repo) => joined[repo]).filter(Boolean).sort()[0] ?? bag.filledAt;
    return {
      number: i + 1,
      filledAt: bag.filledAt,
      days: daysBetween(startedAt, bag.filledAt),
      donors: bag.donors.length,
      files: repos.reduce((sum, r) => sum + r.files, 0),
      lines: repos.reduce((sum, r) => sum + r.lines, 0),
      biggest: repos.reduce((top, r) => (r.lines > top.lines ? r : top), repos[0]),
      filledBy: bag.donors.at(-1),
    };
  });
  return { bagSize, filled, number: bags.length + 1, inBag: donors.filter((repo) => !bagged.has(repo)).length };
}

// Progress copy shared by the widget and the landscape social card.
function progressText({ bagSize, inBag, number }) {
  const remaining = bagSize - inBag;
  return number === 1
    ? `${remaining} more public Blood ${remaining === 1 ? 'repo' : 'repos'} to fill bag 1.`
    : `${remaining} more to fill bag ${number}.`;
}

// X caches page metadata and images separately. Version both from the final PNG.
function shareUrls(page, png) {
  const version = createHash('sha256').update(fs.readFileSync(png)).digest('hex').slice(0, 12);
  return {
    url: `${page}?v=${version}`,
    image: new URL(`/assets/${path.basename(png)}?v=${version}`, page).href,
  };
}

// Text for the Share on X button; X unfurls the page URL into the share card
function shareText(data) {
  const { counts } = data;
  const { bagSize, filled, number, inBag } = bagProgress(data);
  const remaining = bagSize - inBag;
  const bag = filled.length ? `bag ${number}` : 'the bag';
  const full = filled.length ? `${filled.length === 1 ? 'Bag 1 is' : `${filled.length} bags are`} full. ` : '';
  return `${counts.donors}${filled.length ? '' : ` of ${bagSize}`} donors and ${counts.lines.toLocaleString('en-US')} lines of Blood so far, counted with @sourcegraph. ${full}${remaining} more ${remaining === 1 ? 'repo fills' : 'repos fill'} ${bag} 🩸`;
}

// Text for a filled bag's Share on X button
function bagShareText(bag) {
  return `Bag ${bag.number} of the Blood Drive is full: ${bag.donors} public Blood repos and ${bag.lines.toLocaleString('en-US')} lines of Blood, filled in ${bag.days} ${bag.days === 1 ? 'day' : 'days'}. Biggest donor: ${bag.biggest.repo} 🩸`;
}

// Text for the top donors' Share on X button; X unfurls /blood/top/ into the leaderboard card
function topShareText({ counts }) {
  const lines = topDonors(counts).slice(0, 3).map((r, i) => `${i + 1}. ${r.repo}, ${shortCount(r.lines)} lines`);
  return `The biggest Blood repos in the Blood Drive:\n\n${lines.join('\n')}\n\nIs yours on it? 🩸`;
}

// Text for the Every drop Share on X button; X unfurls /blood/drops/ into the treemap card
function dropsShareText({ counts }) {
  return `${TOP_SIZE} repos hold ${topShare(counts)}% of all the Blood in the Blood Drive. The other ${counts.donors - TOP_SIZE} hold the rest.\n\nEvery block is a public Blood repo. Add yours 🩸`;
}

// The 1200×630 share card frame: fonts, styles, background, and the Blood Bank footer around body
function renderCardFrame(body) {
  const anton = fs.readFileSync(ANTON_WOFF2).toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">
  <style>
    @font-face { font-family: 'Anton'; src: url(data:font/woff2;base64,${anton}) format('woff2'); }
    .anton { font-family: 'Anton', Impact, sans-serif; }
  </style>
  <filter id="ink" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.025 0.0325" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.9" xChannelSelector="R" yChannelSelector="G"/></filter>
  <rect width="1200" height="630" fill="#151518"/>
  ${body}
  <line x1="60" x2="1140" y1="528" y2="528" stroke="#2a2a30"/>
  <g fill="#dc1f3a" filter="url(#ink)">
    <path d="M 494.75 307.36 A 20 20 0 0 1 529.25 307.36 L 648.24 510 A 158 158 0 1 1 375.76 510 Z" transform="translate(60 549) scale(${44 / 450.54}) translate(-354 -297.48)"/>
    <text x="102" y="593" class="anton" font-size="51" letter-spacing="1">BLOOD BANK</text>
  </g>
  <text x="1140" y="590" text-anchor="end" font-size="22" fill="#8b8b8b">justindorfman.com/blood · counted with Sourcegraph</text>
</svg>
`;
}

// The download's landscape counterpart: one row of totals leaves room for the logo.
export function renderCardSvg(data) {
  const { counts } = data;
  const progress = bagProgress(data);
  const { bagSize, number, inBag } = progress;
  const font = (file) => fs.readFileSync(path.join(ROOT, 'assets', 'fonts', file)).toString('base64');
  const stat = (x, value, label) =>
    `<text x="${x}" y="523" class="head" font-size="54">${value.toLocaleString('en-US')}</text><text x="${x}" y="563">${label}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" font-family="Kinky" font-size="22" fill="#aaa">
  <style>
    @font-face { font-family: Anton; src: url(data:font/woff2;base64,${font('anton.woff2')}); }
    @font-face { font-family: Cond; src: url(data:font/woff2;base64,${font('openmono-cond-500.woff2')}); }
    @font-face { font-family: Kinky; src: url(data:font/woff2;base64,${font('openmono-kinky-400.woff2')}); }
    .head { font-family: Cond; fill: #f0f0f0; }
    .bag-rim { fill: none; stroke: #edece7; stroke-width: 1.5; }
    .bag-body { fill: #0a0a0a; }
    .bag-tick { stroke: white; stroke-width: 1.2; }
    .bag-line { stroke: #dc1f3a; stroke-width: 2; }
  </style>
  ${WIDGET_DEFS}
  <rect width="1200" height="630" fill="#151518"/>
  <g fill="#dc1f3a">
    <path d="M 494.75 307.36 A 20 20 0 0 1 529.25 307.36 L 648.24 510 A 158 158 0 1 1 375.76 510 Z" transform="translate(378 26) scale(${73 / 450.54}) translate(-354 -297.48)"/>
    <text x="444" y="99" font-family="Anton" font-size="84">BLOOD BANK</text>
  </g>
  <rect x="40" y="126" width="1120" height="474" rx="18" fill="#0a0a0a" stroke="#303030" stroke-width="2"/>
  <text x="82" y="190" class="head" font-size="46"><tspan fill="#dc1f3a">blood</tspan> drive</text>
  <text x="1118" y="190" text-anchor="end" font-size="24">last change ${formatDate(counts.updatedAt).toLowerCase()} · checked nightly</text>
  <path d="M82 220H1118 M318 453H1118" stroke="#303030" stroke-width="2"/>
  ${renderHalftoneBag(inBag / bagSize, ' x="76" y="240" width="211.2" height="360"')}
  <text x="318" y="352"><tspan class="head" font-size="128">${inBag}</tspan><tspan dx="24" font-size="36">of ${bagSize} in bag ${number}</tspan></text>
  <text x="318" y="414" font-size="28">${progressText(progress)}</text>
  ${stat(318, counts.donors, 'donors (repos)')}
  ${stat(532, counts.files, 'units (.blood files)')}
  ${stat(826, counts.lines, 'lines of Blood')}
</svg>`;
}

// The top donors leaderboard card, the /blood/top/ og:image
export function renderTopCardSvg({ counts }) {
  const top = topDonors(counts);
  const max = top[0].lines;
  const rows = top.map((r, i) => {
    const y = 196 + i * 32;
    const width = Math.max(4, (r.lines / max) * 600);
    const first = i === 0;
    return `<text x="60" y="${y + 22}" font-size="19" fill="#8b8b8b">${i + 1}</text>
  <text x="92" y="${y + 22}" font-family="ui-monospace, Menlo, monospace" font-size="20" fill="${first ? '#f0f0f0' : '#c9c9c9'}"${r.repo.length > 28 ? ' textLength="336" lengthAdjust="spacingAndGlyphs"' : ''}>${escapeHtml(r.repo)}</text>
  <rect x="440" y="${y + 6}" width="${width.toFixed(1)}" height="21" rx="3" fill="#dc1f3a" fill-opacity="${first ? 1 : 0.55}"/>
  <text x="${(452 + width).toFixed(1)}" y="${y + 23}" font-size="20" fill="#f0f0f0" font-weight="${first ? 600 : 400}">${shortCount(r.lines)}</text>`;
  }).join('\n  ');
  return renderCardFrame(`<text x="60" y="124" class="anton" font-size="64" fill="#f0f0f0" letter-spacing="0.5">THE BIGGEST BLOOD REPO: ${shortCount(max)} LINES</text>
  <text x="60" y="166" font-size="24" fill="#8b8b8b">Top ${top.length} of ${counts.donors} Blood Drive donors by lines of .blood code</text>
  ${rows}`);
}

// The Every drop treemap card, the /blood/drops/ og:image
export function renderDropsCardSvg({ counts }) {
  const live = counts.repos.filter((r) => r.lines > 0).length;
  return renderCardFrame(`<text x="60" y="124" class="anton" font-size="64" fill="#f0f0f0" letter-spacing="0.5">${TOP_SIZE} REPOS HOLD ${topShare(counts)}% OF ALL BLOOD</text>
  <text x="60" y="166" font-size="24" fill="#8b8b8b">Each block is one of ${live} donor repos, sized by lines of .blood code</text>
  ${renderTreemap(counts, { x: 60, y: 190, w: 1080, h: 320, font: 17 })}`);
}

// A share URL whose preview is one of the cards; visitors go straight to that section of /blood/
function renderSharePage({ url, anchor, image, title, description, alt, linkText }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} | Blood Bank</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${PAGE_URL}">
  <meta http-equiv="refresh" content="0; url=/blood/#${anchor}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:site" content="@jdorfman">
  <meta name="twitter:creator" content="@jdorfman">
  <style>:root { color-scheme: dark; } body { margin: 0; padding: 2rem; background: #151518; color: #f0f0f0; font-family: system-ui, sans-serif; } a { color: #9DCBFF; }</style>
</head>
<body>
  <p><a href="/blood/#${anchor}">${linkText}</a></p>
</body>
</html>
`;
}

// /blood/top/, previewed by the leaderboard card
export function renderTopPage({ counts }) {
  const top = topDonors(counts)[0];
  return renderSharePage({
    ...shareUrls(TOP_URL, TOP_PNG),
    anchor: 'top-donors',
    title: 'Top Blood Drive donors',
    description: `The biggest of the ${counts.donors} public Blood repos in the Blood Drive, by lines of .blood code.`,
    alt: `Top Blood Drive donor: ${top.repo}, ${top.lines.toLocaleString('en-US')} lines of Blood`,
    linkText: 'See the top Blood Drive donors',
  });
}

// /blood/drops/, previewed by the treemap card
export function renderDropsPage({ counts }) {
  return renderSharePage({
    ...shareUrls(DROPS_URL, DROPS_PNG),
    anchor: 'every-drop',
    title: 'Every drop in the Blood Drive',
    description: `Every public Blood repo in the Blood Drive, sized by lines of .blood code. ${TOP_SIZE} repos hold ${topShare(counts)}% of it.`,
    alt: `Treemap of the ${counts.donors} Blood Drive donors: ${TOP_SIZE} repos hold ${topShare(counts)}% of all lines of Blood`,
    linkText: 'See every drop in the Blood Drive',
  });
}

// Find Chrome for rendering the share card: $CHROME_PATH, else the first browser on PATH
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try {
      return execFileSync('which', [name], { encoding: 'utf8' }).trim();
    } catch {}
  }
  throw new Error('Rendering the Blood Drive share card needs Chrome. Install it or set CHROME_PATH.');
}

// Screenshot the share cards with headless Chrome into assets/blood-drive-{card,top,drops}.png
export function renderCards(data = readData()) {
  const chrome = findChrome();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blood-card-'));
  for (const [svgText, png] of [[renderCardSvg(data), CARD_PNG], [renderTopCardSvg(data), TOP_PNG], [renderDropsCardSvg(data), DROPS_PNG]]) {
    const svg = path.join(dir, 'card.svg');
    fs.writeFileSync(svg, svgText);
    execFileSync(chrome, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--window-size=1200,630', `--screenshot=${png}`, `file://${svg}`,
    ], { stdio: 'ignore' });
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

// Shared SVG definitions for the widget: the ink edge on red underlines, the halftone screens, and the bag's gradients
const WIDGET_DEFS = `<svg class="drive-defs" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="drive-ink" x="-12%" y="-25%" width="124%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.055 0.085" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G"/></filter>
          <pattern id="drive-dots" width="2.6" height="2.6" patternUnits="userSpaceOnUse"><circle cx="1.3" cy="1.3" r="1" fill="#fff"/></pattern>
          <pattern id="drive-dots-fine" width="1.7" height="1.7" patternUnits="userSpaceOnUse"><circle cx="0.85" cy="0.85" r="0.8" fill="#fff"/></pattern>
          <mask id="drive-screen" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="200"><rect x="-20" y="-20" width="140" height="200" fill="url(#drive-dots)"/></mask>
          <mask id="drive-screen-fine" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="200"><rect x="-20" y="-20" width="140" height="200" fill="url(#drive-dots-fine)"/></mask>
          <linearGradient id="drive-glass" x1="0" x2="1" y1="0" y2="0.3"><stop offset="0" stop-color="#8a8a8a"/><stop offset="0.25" stop-color="#3a3a3a"/><stop offset="1" stop-color="#151515"/></linearGradient>
          <radialGradient id="drive-blood" cx="0.3" cy="0.15" r="0.95"><stop offset="0" stop-color="#ff93ae"/><stop offset="0.22" stop-color="#ff1739"/><stop offset="0.6" stop-color="#dc1f3a"/><stop offset="1" stop-color="#5a0216"/></radialGradient>
          <radialGradient id="drive-gloss" cx="0.32" cy="0.3" r="0.75"><stop offset="0" stop-color="#fff3ec"/><stop offset="0.14" stop-color="#ff7c83"/><stop offset="0.45" stop-color="#ff1739"/><stop offset="0.8" stop-color="#b0102c"/><stop offset="1" stop-color="#5a0216"/></radialGradient>
          <clipPath id="drive-bag-clip"><rect x="10" y="28" width="68" height="96" rx="14"/></clipPath>
        </defs>
      </svg>`;

// The widget's IV bag: halftone glass and dithered, glossy blood filled to fill (0 to 1)
function renderHalftoneBag(fill, attrs = '') {
  const top = 28;
  const height = 96;
  const level = (top + height * (1 - fill)).toFixed(1);
  const depth = (top + height - level).toFixed(1);
  const ticks = [0.25, 0.5, 0.75].map((t) => `<line x1="62" x2="72" y1="${top + height * t}" y2="${top + height * t}" class="bag-tick"/>`).join('');
  return `<svg class="drive-bag" viewBox="0 0 88 150"${attrs}>
          <rect x="36" y="2" width="16" height="14" rx="3" class="bag-rim"/>
          <line x1="44" y1="16" x2="44" y2="${top}" class="bag-rim"/>
          <rect x="10" y="${top}" width="68" height="${height}" rx="14" class="bag-body"/>
          <rect x="10" y="${top}" width="68" height="${height}" rx="14" fill="url(#drive-glass)" mask="url(#drive-screen)"/>
          <g clip-path="url(#drive-bag-clip)">
            <rect x="10" y="${level}" width="68" height="${depth}" fill="url(#drive-blood)" mask="url(#drive-screen-fine)"/>
            <rect x="10" y="${level}" width="68" height="${depth}" fill="url(#drive-blood)" opacity="0.35"/>
            ${fill > 0.02 ? `<rect x="10" y="${level}" width="68" height="2" fill="#ff7c83" mask="url(#drive-screen-fine)"/>` : ''}
            <ellipse cx="24" cy="${top + 26}" rx="5" ry="16" fill="#fff" opacity="0.75" mask="url(#drive-screen)"/>
          </g>
          <line x1="44" y1="${top + height}" x2="44" y2="150" class="bag-line"/>
          <rect x="10" y="${top}" width="68" height="${height}" rx="14" class="bag-rim"/>
          ${ticks}
        </svg>`;
}

// A filled bag on the shelf: a small glossy red bag that opens its stats
function renderShelfBag(bag, open) {
  return `<button type="button" class="drive-mini" aria-expanded="${open}" aria-controls="drive-bag-${bag.number}">
            <svg viewBox="0 0 88 128" aria-hidden="true"><rect x="36" y="2" width="16" height="14" rx="3" class="bag-rim" stroke-width="4"/><line x1="44" y1="16" x2="44" y2="28" class="bag-rim" stroke-width="4"/><rect x="10" y="28" width="68" height="96" rx="16" fill="url(#drive-gloss)"/><ellipse cx="28" cy="50" rx="7" ry="11" fill="#fff" opacity="0.85"/></svg>
            <span class="drive-mini-stem"></span><span class="drive-mini-num">${bag.number}</span><span class="sr-only">Bag ${bag.number} stats</span>
          </button>`;
}

// A filled bag's stats, shown when its shelf bag is pressed
function renderBagStats(bag, open, shareUrl) {
  const n = (value) => value.toLocaleString('en-US');
  return `<div class="drive-bagcard" id="drive-bag-${bag.number}" role="region" aria-label="Bag ${bag.number} stats"${open ? '' : ' hidden'}>
        <div class="drive-bagcard-head"><h3 class="drive-bagcard-title"><span>bag ${bag.number}</span> · full</h3><button type="button" class="drive-bagcard-close" aria-label="Close bag ${bag.number} stats">close</button></div>
        <dl class="drive-bagcard-stats">
          <div><dt>donors</dt><dd>${bag.donors}</dd></div>
          <div><dt>filled</dt><dd>${formatDate(bag.filledAt).replace(/, \d+$/, '').toLowerCase()}</dd></div>
          <div><dt>days to fill</dt><dd>${bag.days}</dd></div>
          <div><dt>.blood files</dt><dd>${n(bag.files)}</dd></div>
          <div><dt>lines of Blood</dt><dd>${shortCount(bag.lines)}</dd></div>
        </dl>
        <p class="drive-label">biggest donor <a class="drive-repo" href="${escapeHtml(repoUrl(bag.biggest.repo))}" target="_blank" rel="noopener noreferrer">${escapeHtml(bag.biggest.repo)}</a>, ${n(bag.biggest.lines)} lines. filled by <a class="drive-repo" href="${escapeHtml(repoUrl(bag.filledBy))}" target="_blank" rel="noopener noreferrer">${escapeHtml(bag.filledBy)}</a>.</p>
        <a class="drive-share" href="https://x.com/intent/post?text=${encodeURIComponent(bagShareText(bag))}&amp;url=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener noreferrer">share bag ${bag.number}</a>
      </div>`;
}

export function renderBlock(data) {
  const { counts, donateUrl, searchUrl } = data;
  const { url } = shareUrls(PAGE_URL, CARD_PNG);
  const bag = bagProgress(data);
  const { bagSize, filled, number, inBag } = bag;
  const done = filled.length === 0 ? '' : filled.length === 1 ? '<b>bag 1 is full.</b> ' : `<b>${filled.length} bags filled.</b> `;
  const progress = `${done}${progressText(bag)}${filled.length ? ' tap a full bag for its stats.' : ''}`;
  const n = (value) => value.toLocaleString('en-US');
  // The newest full bag starts open
  const newest = filled.at(-1);
  const shelf = filled.length
    ? `<div class="drive-shelf" role="group" aria-label="Filled bags">
          ${filled.map((bag) => renderShelfBag(bag, bag === newest)).join('\n          ')}
        </div>`
    : '';
  return `${START_MARKER}
    <section class="drive" aria-labelledby="drive-title">
      ${WIDGET_DEFS}
      <div class="drive-head">
        <h2 id="drive-title" class="drive-title"><span>blood</span> drive</h2>
        <button type="button" class="drive-download" aria-label="Download PNG" hidden>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 1v9m-4-4 4 4 4-4M2 10v4h12v-4"/></svg>
          PNG
        </button>
        <p class="drive-updated">last change ${formatDate(counts.updatedAt).toLowerCase()} · checked nightly</p>
      </div>
      <div class="drive-iv">
        ${shelf}
        <div class="drive-bagcol" aria-hidden="true">
          ${renderHalftoneBag(inBag / bagSize)}
          <div class="drive-tube"></div>
        </div>
      </div>
      <div class="drive-goal">
        <p><span class="drive-big">${inBag}</span> <span class="drive-of">of ${bagSize} in bag ${number}</span></p>
        <p class="drive-copy">${progress}</p>
        ${filled.map((bag) => renderBagStats(bag, bag === newest, url)).join('\n        ')}
      </div>
      <dl class="drive-stats">
        <div><dt>donors (repos)</dt><dd><a class="drive-link" href="${escapeHtml(searchUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Search the ${counts.donors} donor repos on Sourcegraph">${n(counts.donors)}</a></dd></div>
        <div><dt>units (.blood files)</dt><dd>${n(counts.files)}</dd></div>
        <div><dt>lines of Blood</dt><dd>${n(counts.lines)}</dd></div>
      </dl>
      <section class="drive-top" id="top-donors" aria-labelledby="top-donors-title">
        <div class="drive-top-head">
          <h3 id="top-donors-title" class="drive-rules-title">top donors</h3>
          <a class="drive-share" href="https://x.com/intent/post?text=${encodeURIComponent(topShareText({ counts }))}&amp;url=${encodeURIComponent(shareUrls(TOP_URL, TOP_PNG).url)}" target="_blank" rel="noopener noreferrer">share top ${TOP_SIZE}</a>
        </div>
        <ol class="drive-top-list">
          ${topDonors(counts).map((r) => `<li><a class="drive-top-repo" href="${escapeHtml(repoUrl(r.repo))}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.repo)}</a><span class="drive-top-lines">${n(r.lines)}</span></li>`).join('\n          ')}
        </ol>
        <p class="drive-label">ranked by lines of Blood. updated with the nightly count.</p>
      </section>
      <section class="drive-top" id="every-drop" aria-labelledby="every-drop-title">
        <div class="drive-top-head">
          <h3 id="every-drop-title" class="drive-rules-title">every drop</h3>
          <a class="drive-share" href="https://x.com/intent/post?text=${encodeURIComponent(dropsShareText({ counts }))}&amp;url=${encodeURIComponent(shareUrls(DROPS_URL, DROPS_PNG).url)}" target="_blank" rel="noopener noreferrer">share</a>
        </div>
        <figure class="drive-drops" role="img" aria-label="Treemap of every donor repo sized by lines of Blood. The top ${TOP_SIZE} hold ${topShare(counts)}% of all lines.">
          <svg class="drive-drops-wide" viewBox="0 0 480 260" aria-hidden="true" font-family="'OpenMono Kinky', ui-monospace, monospace">${renderTreemap(counts, { w: 480, h: 260, font: 11, links: true })}</svg>
          <svg class="drive-drops-narrow" viewBox="0 0 230 260" aria-hidden="true" font-family="'OpenMono Kinky', ui-monospace, monospace">${renderTreemap(counts, { w: 230, h: 260, font: 10, links: true })}</svg>
        </figure>
        <p class="drive-label">each block is a donor repo, sized by lines of Blood. the top ${TOP_SIZE} hold ${topShare(counts)}%. click or tap a block to open the repo on Sourcegraph.</p>
      </section>
      <div class="drive-rules">
        <h3 class="drive-rules-title">what counts</h3>
        <ul class="drive-rules-list">
          <li>3+ GitHub stars</li>
          <li>50 KB+ of its own Blood code</li>
          <li>at least half its Blood written by the project, not copied or vendored</li>
          <li>a <code>package.blood</code> or <code>workspace.blood</code> manifest</li>
        </ul>
        <p class="drive-label">forks, copies, dotfiles, Nix configs, other languages named Blood, and SHA-256 repos don't count.</p>
      </div>
      <div class="drive-donate">
        <a class="drive-button" href="${escapeHtml(donateUrl)}" target="_blank" rel="noopener noreferrer">donate .blood</a>
        <p class="drive-label">built something in Blood? <a class="drive-link" href="${escapeHtml(donateUrl)}" target="_blank" rel="noopener noreferrer">add your repo</a>.</p>
        <a class="drive-share" href="https://x.com/intent/post?text=${encodeURIComponent(shareText(data))}&amp;url=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">share on x</a>
      </div>
    </section>
    ${END_MARKER}`;
}

// Match the social metadata to the share button, leaving the SEO canonical URL clean.
function renderShareMeta(html, data) {
  const { counts } = data;
  const { bagSize, number, inBag } = bagProgress(data);
  const { url, image } = shareUrls(PAGE_URL, CARD_PNG);
  const alt = escapeHtml(`Blood Drive: ${inBag} of ${bagSize} in bag ${number}. ${counts.donors} donors, ${counts.files.toLocaleString('en-US')} .blood files, ${counts.lines.toLocaleString('en-US')} lines of Blood.`);
  const set = (text, pattern, tag) => {
    if (!pattern.test(text)) throw new Error(`Missing ${tag} in blood/index.html`);
    return text.replace(pattern, tag);
  };
  html = set(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  html = set(html, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${image}">`);
  html = set(html, /<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${alt}">`);
  return set(html, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${image}">`);
}

export function renderPage(html, data) {
  const start = html.indexOf(START_MARKER);
  const end = html.indexOf(END_MARKER);
  if (start === -1 || end === -1) throw new Error(`Missing ${START_MARKER} / ${END_MARKER} in blood/index.html`);
  return renderShareMeta(html.slice(0, start) + renderBlock(data) + html.slice(end + END_MARKER.length), data);
}

export function updatePage(data = readData()) {
  const html = fs.readFileSync(PAGE_HTML, 'utf8');
  fs.writeFileSync(PAGE_HTML, renderPage(html, data));
  for (const [file, render] of [[TOP_HTML, renderTopPage], [DROPS_HTML, renderDropsPage]]) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, render(data));
  }
}
