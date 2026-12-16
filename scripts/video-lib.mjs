import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const VIDEOS_JSON = path.join(ROOT, 'data', 'videos.json');
export const INDEX_HTML = path.join(ROOT, 'index.html');
export const LLMS_TXT = path.join(ROOT, 'llms.txt');
export const START_MARKER = '<!-- VIDEOS:START -->';
export const END_MARKER = '<!-- VIDEOS:END -->';
export const MORE_START_MARKER = '<!-- MORE_VIDEOS:START -->';
export const MORE_END_MARKER = '<!-- MORE_VIDEOS:END -->';
export const DEFAULT_CATEGORY = 'Demos';

export function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function readVideos() {
  const raw = fs.readFileSync(VIDEOS_JSON, 'utf8');
  return JSON.parse(raw);
}

export function writeVideos(videos) {
  fs.writeFileSync(VIDEOS_JSON, JSON.stringify(videos, null, 2) + '\n');
}

export function extractVideoId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  throw new Error(`Could not extract video ID from URL: ${url}`);
}

export async function fetchYouTubeTitle(videoId) {
  const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
  const response = await fetch(oembedUrl);

  if (!response.ok) {
    throw new Error(`oEmbed request failed (${response.status})`);
  }

  const data = await response.json();
  return data.title;
}

function renderCard(video, size, comment, indent) {
  const cardClass = size === 'horizontal' ? 'video-card-horizontal' : 'video-card-small';
  const pad = ' '.repeat(indent);
  const innerPad = pad + '  ';
  const titleAttr = escapeHtml(video.title);
  const commentLine = comment ? `${pad}<!-- ${comment} -->\n` : '';

  return `${commentLine}${pad}<article class="video-card ${cardClass}">
${innerPad}<div class="video-thumbnail video-thumbnail-16-9">
${innerPad}  <button type="button" class="video-facade" data-video-id="${video.id}" data-title="${titleAttr}" aria-label="Play ${titleAttr}">
${innerPad}    <img src="https://i.ytimg.com/vi/${video.id}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">
${innerPad}    <span class="video-facade-play" aria-hidden="true"></span>
${innerPad}  </button>
${innerPad}</div>
${innerPad}<div class="video-info">
${innerPad}  <span class="video-category">${escapeHtml(video.category)}</span>
${innerPad}  <h3 class="video-card-title">${escapeHtml(video.title)}</h3>
${innerPad}</div>
${pad}</article>`;
}

export function renderFeaturedVideosHtml(videos) {
  const featured = videos.slice(0, 5);
  const lines = [];

  const featuredComments = [
    'Horizontal Video Card 1',
    'Horizontal Video Card 2',
    'Small Video Card 1',
    'Small Video Card 2',
    'Small Video Card 3',
  ];
  const featuredSizes = ['horizontal', 'horizontal', 'small', 'small', 'small'];

  for (let i = 0; i < featured.length; i++) {
    lines.push(
      renderCard(featured[i], featuredSizes[i], featuredComments[i], 10)
    );
  }

  return lines.join('\n');
}

export function renderMoreVideosHtml(videos) {
  const archived = videos.slice(5);
  const lines = [
    '        <div class="more-section" id="more-videos" style="display: none;">',
    '          <div class="video-grid">',
    '            <!-- Archived videos appear here -->',
  ];

  for (const video of archived) {
    lines.push(renderCard(video, 'small', null, 12));
  }

  lines.push('          </div>');
  lines.push('        </div>');

  return lines.join('\n');
}

function replaceMarkedSection(html, startMarker, endMarker, content) {
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);

  if (startIdx === -1 || endIdx === -1) {
    throw new Error(
      `Markers not found in index.html. Expected ${startMarker} and ${endMarker}`
    );
  }

  const before = html.slice(0, startIdx + startMarker.length);
  const after = html.slice(endIdx);
  const body = content ? `\n${content}\n          ` : '\n          ';
  return before + body + after;
}

// Returns html with the video sections regenerated from videos.json
export function renderIndexHtml(html) {
  const videos = readVideos();
  html = replaceMarkedSection(
    html,
    START_MARKER,
    END_MARKER,
    renderFeaturedVideosHtml(videos)
  );
  html = replaceMarkedSection(
    html,
    MORE_START_MARKER,
    MORE_END_MARKER,
    renderMoreVideosHtml(videos)
  );
  return html;
}

// Returns llms.txt with the featured videos list regenerated from videos.json
export function renderLlmsTxt(text) {
  const startIdx = text.indexOf(START_MARKER);
  const endIdx = text.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error(`Markers not found in llms.txt. Expected ${START_MARKER} and ${END_MARKER}`);
  }
  const list = readVideos()
    .slice(0, 5)
    .map((video) => `- [${video.title.replace(/[[\]]/g, '\\$&')}](https://www.youtube.com/watch?v=${video.id})`)
    .join('\n');
  return text.slice(0, startIdx + START_MARKER.length) + `\n${list}\n` + text.slice(endIdx);
}

export function updateIndexHtml() {
  fs.writeFileSync(INDEX_HTML, renderIndexHtml(fs.readFileSync(INDEX_HTML, 'utf8')));
  fs.writeFileSync(LLMS_TXT, renderLlmsTxt(fs.readFileSync(LLMS_TXT, 'utf8')));
}
