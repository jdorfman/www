import fs from 'fs';
import path from 'path';
import { ROOT, escapeHtml } from './article-lib.mjs';

export const TNCC_JSON = path.join(ROOT, 'data', 'tncc.json');
export const TNCC_BODIES = path.join(ROOT, 'data', 'tncc');
export const TNCC_DIR = path.join(ROOT, 'tncc');
export const REDIRECTS_CSV = path.join(ROOT, 'data', 'tncc-redirects.csv');
export const SITEMAP_XML = path.join(ROOT, 'sitemap.xml');
export const BLOG_JSON = path.join(ROOT, 'data', 'blog.json');
export const BLOG_BODIES = path.join(ROOT, 'data', 'blog');
export const BLOG_DIR = path.join(ROOT, 'blog');

const SITE = 'https://www.justindorfman.com';
const NAME = 'The Non-Code Contributor';
const INTRO = 'Highlighting the open source contributors you never heard of.';
// Revue's image bucket went private when Revue shut down in 2023; these images are gone everywhere.
const DEAD_IMAGE = /<img[^>]*src="https:\/\/s3\.amazonaws\.com\/revue\/[^"]*"[^>]*>/;

export function readIssues() {
  return JSON.parse(fs.readFileSync(TNCC_JSON, 'utf8'));
}

export function readBody(slug) {
  return fs.readFileSync(path.join(TNCC_BODIES, `${slug}.html`), 'utf8');
}

export function readPosts() {
  return JSON.parse(fs.readFileSync(BLOG_JSON, 'utf8'));
}

// Format an ISO timestamp the way Ghost showed it (site timezone was UTC)
function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function textOf(html) {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

// Adapt archived Ghost HTML for display without changing the stored original
function prepareBody(html) {
  return html
    .replace(/(<figure[^>]*>(?:(?!<\/figure>).)*?<\/figure>)(\s*<h[1-6][^>]*>(.*?)<\/h[1-6]>)?/gs, (match, figure, heading = '', headingHtml = '') => {
      if (!DEAD_IMAGE.test(figure)) return match;
      const caption = figure.match(/<figcaption>(.*?)<\/figcaption>/s);
      // Link-preview thumbnails repeat the heading that follows them; drop the whole figure.
      if (caption && headingHtml && textOf(caption[1]) === textOf(headingHtml)) return heading.trimStart();
      const placeholder = '<div class="tncc-missing-image">Image no longer available</div>';
      return figure.replace(/(<a [^>]*>)?\s*<img[^>]*>\s*(<\/a>)?/, placeholder) + heading;
    })
    // Revue imports used empty paragraphs as spacers
    .replace(/<p><br><\/p>/g, '')
    .replace(/(<blockquote class="twitter-tweet">\s*<a href="([^"]+)">)(<\/a>)/g, '$1View post on X: $2$3')
    // YouTube's player probes compute-pressure; without it Chrome logs a permissions policy violation
    .replace(/(<iframe[^>]*\sallow="[^"]*)"/g, '$1; compute-pressure"');
}

function nav() {
  return `  <header class="nav">
    <nav class="nav-inner">
      <a href="/" class="nav-logo">
        <span class="nav-logo-bracket">{ </span><span class="nav-logo-key">"name"</span><span class="nav-logo-bracket">: </span><span class="nav-logo-value">"Justin Dorfman"</span><span class="nav-logo-bracket"> }</span>
      </a>
      <button type="button" class="nav-menu-toggle" aria-expanded="false" aria-controls="nav-menu" aria-label="Menu">
        <svg class="nav-menu-icon nav-menu-icon-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        <svg class="nav-menu-icon nav-menu-icon-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
      </button>
      <div class="nav-links" id="nav-menu">
        <a href="/" class="nav-link">Home</a>
        <a href="/about/" class="nav-link">About</a>
        <div class="nav-dropdown">
          <button type="button" class="nav-dropdown-toggle" aria-expanded="false" aria-controls="nav-writing-menu">
            Writing
            <svg class="nav-dropdown-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="nav-dropdown-menu" id="nav-writing-menu" role="group" aria-label="Writing">
            <a href="/#articles" class="nav-dropdown-link">Articles</a>
            <a href="/blog/" class="nav-dropdown-link">Blog</a>
            <a href="/tncc/" class="nav-dropdown-link">TNCC Archive</a>
          </div>
        </div>
        <a href="/resume" class="nav-link">Resume</a>
        <div class="nav-dropdown">
          <button type="button" class="nav-dropdown-toggle" aria-expanded="false" aria-controls="nav-contact-menu">
            Contact
            <svg class="nav-dropdown-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="nav-dropdown-menu" id="nav-contact-menu" role="group" aria-label="Contact">
            <a href="mailto:justindorfman+www-tncc@gmail.com" class="nav-dropdown-link">Email</a>
            <a href="https://x.com/jdorfman" target="_blank" rel="noopener noreferrer" class="nav-dropdown-link">X</a>
            <a href="https://github.com/jdorfman" target="_blank" rel="noopener noreferrer" class="nav-dropdown-link">GitHub</a>
            <a href="https://www.linkedin.com/in/justindorfman/" target="_blank" rel="noopener noreferrer" class="nav-dropdown-link">LinkedIn</a>
          </div>
        </div>
      </div>
    </nav>
  </header>`;
}

function footer() {
  return `  <footer class="footer">
    <div class="footer-inner">
      <div class="social-links">
        <a href="https://x.com/jdorfman" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="X (Twitter)">
          <svg class="social-icon" viewBox="0 0 24 24">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
          </svg>
        </a>
        <a href="https://github.com/jdorfman" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="GitHub">
          <svg class="social-icon" viewBox="0 0 24 24">
            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
          </svg>
        </a>
        <a href="https://www.linkedin.com/in/justindorfman/" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="LinkedIn">
          <svg class="social-icon" viewBox="0 0 24 24">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
          </svg>
        </a>
      </div>
      <p class="copyright">© <span class="copyright-year">2026</span> Justin Dorfman. All rights reserved.</p>
      <script>document.querySelector('.copyright-year').textContent = new Date().getFullYear();</script>
    </div>
  </footer>`;
}

// Points at the Person defined in the homepage JSON-LD
const AUTHOR = { '@type': 'Person', '@id': `${SITE}/#person`, name: 'Justin Dorfman', url: `${SITE}/` };

function page({ title, description, url, image, type, main, jsonLd, script = '', copyPage = false }) {
  const imageUrl = SITE + (image || '/assets/og-image.jpg');
  // "<\/" keeps a title containing "</script>" from closing the JSON-LD block early
  const structuredData = jsonLd
    ? `\n  <script type="application/ld+json">\n  ${JSON.stringify(jsonLd).replace(/<\//g, '<\\/')}\n  </script>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${SITE}${url}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="${type}">
  <meta property="og:url" content="${SITE}${url}">
  <meta property="og:image" content="${imageUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${imageUrl}">
  <meta name="twitter:site" content="@jdorfman">
  <meta name="twitter:creator" content="@jdorfman">
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <link rel="stylesheet" href="/assets/tncc.css">
  <script src="/assets/nav.js" defer></script>${copyPage ? `
  <link rel="stylesheet" href="/assets/copy-page.css">
  <script src="/assets/copy-page.js" defer></script>` : ''}${structuredData}
</head>
<body>
${nav()}

  <main class="tncc">
${main}
  </main>

${footer()}
${script}</body>
</html>
`;
}

function renderIndex(issues) {
  const items = issues
    .map(
      (issue) => `      <li class="tncc-list-item">
        <a class="tncc-list-link" href="/tncc/${issue.slug}/">
          <time class="tncc-list-date" datetime="${issue.publishedAt}">${formatDate(issue.publishedAt)}</time>
          <span class="tncc-list-title">${escapeHtml(issue.title)}</span>
        </a>
      </li>`
    )
    .join('\n');
  return page({
    title: `${NAME} · Justin Dorfman`,
    description: `${NAME}: ${INTRO} Archive of all ${issues.length} issues, 2021–2025.`,
    url: '/tncc/',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': `${SITE}/tncc/#blog`,
      name: NAME,
      description: INTRO,
      url: `${SITE}/tncc/`,
      author: AUTHOR,
    },
    main: `    <h1 class="tncc-logo"><img src="/assets/tncc/2023/10/Group.png" width="1840" height="569" alt="${NAME}"></h1>
    <p class="tncc-intro">${INTRO}</p>
    <p class="tncc-intro">I wrote ${issues.length} issues between ${formatDate(issues.at(-1).publishedAt)} and ${formatDate(issues[0].publishedAt)}. They're archived here.</p>
    <ol class="tncc-list" reversed>
${items}
    </ol>`,
  });
}

function pagerLink(issue, rel, label) {
  if (!issue) return '';
  return `      <a class="tncc-pager-${rel}" href="/tncc/${issue.slug}/" rel="${rel}"><span>${label}</span>${escapeHtml(issue.title)}</a>`;
}

function renderIssue(issue, newer, older) {
  const date = formatDate(issue.publishedAt);
  const pager = [pagerLink(older, 'prev', '← Older'), pagerLink(newer, 'next', 'Newer →')].filter(Boolean).join('\n');
  return page({
    title: `${issue.title} · ${NAME}`,
    description: issue.description || `${issue.title} of ${NAME}, published ${date}. ${INTRO}`,
    url: `/tncc/${issue.slug}/`,
    image: issue.image,
    type: 'article',
    copyPage: true,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: issue.title,
      description: issue.description || `${issue.title} of ${NAME}. ${INTRO}`,
      datePublished: issue.publishedAt,
      url: `${SITE}/tncc/${issue.slug}/`,
      image: SITE + (issue.image || '/assets/og-image.jpg'),
      author: AUTHOR,
      isPartOf: { '@type': 'Blog', '@id': `${SITE}/tncc/#blog`, name: NAME, url: `${SITE}/tncc/` },
    },
    main: `    <a class="tncc-back" href="/tncc/">← ${NAME}</a>
    <article>
      <div class="page-head">
        <h1 class="tncc-title">${escapeHtml(issue.title)}</h1>
        <div class="copy-page" data-copy-root="article"></div>
      </div>
      <time class="tncc-date" datetime="${issue.publishedAt}">${date}</time>
      <p class="tncc-origin">Originally published in <a href="/tncc/">${NAME}</a> on ${date}.</p>
      <div class="tncc-body">
${prepareBody(readBody(issue.slug))}      </div>
    </article>
    <nav class="tncc-pager" aria-label="More issues">
${pager}
    </nav>`,
    // Third-party images in old issues keep disappearing: hide broken bookmark art, mark other broken images
    script: `  <script>
    function handleBrokenImages() {
      document.querySelectorAll('.tncc-body img').forEach(function(img) {
        function replace() {
          if (img.closest('.kg-bookmark-container')) {
            img.style.display = 'none';
            return;
          }
          const placeholder = document.createElement('div');
          placeholder.className = 'tncc-missing-image';
          placeholder.textContent = 'Image no longer available';
          img.replaceWith(placeholder);
        }
        // SVGs without intrinsic size also report naturalWidth 0, so they rely on the error event alone
        if (img.complete && img.naturalWidth === 0 && !/\\.svg(\\?|$)/.test(img.src)) replace();
        img.addEventListener('error', replace);
      });
    }
    handleBrokenImages();
  </script>
`,
  });
}

const BLOG_NAME = 'Blog';
const BLOG_INTRO = 'Notes on software, open source, and developer relations.';

function renderBlogIndex(posts) {
  const items = posts
    .map(
      (post) => `      <li class="tncc-list-item">
        <a class="tncc-list-link" href="/blog/${post.slug}/">
          <time class="tncc-list-date" datetime="${post.publishedAt}">${formatDate(post.publishedAt)}</time>
          <span class="tncc-list-title">${escapeHtml(post.title)}</span>
        </a>
      </li>`
    )
    .join('\n');
  return page({
    title: `${BLOG_NAME} · Justin Dorfman`,
    description: `Justin Dorfman's blog. ${BLOG_INTRO}`,
    url: '/blog/',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': `${SITE}/blog/#blog`,
      name: `Justin Dorfman's ${BLOG_NAME}`,
      description: BLOG_INTRO,
      url: `${SITE}/blog/`,
      author: AUTHOR,
    },
    main: `    <h1 class="tncc-title">${BLOG_NAME}</h1>
    <p class="tncc-intro">${BLOG_INTRO}</p>
    <ol class="tncc-list" reversed>
${items}
    </ol>`,
  });
}

function blogPagerLink(post, rel, label) {
  if (!post) return '';
  return `      <a class="tncc-pager-${rel}" href="/blog/${post.slug}/" rel="${rel}"><span>${label}</span>${escapeHtml(post.title)}</a>`;
}

function renderPost(post, newer, older) {
  const pager = [blogPagerLink(older, 'prev', '← Older'), blogPagerLink(newer, 'next', 'Newer →')].filter(Boolean).join('\n');
  return page({
    title: `${post.title} · Justin Dorfman`,
    description: post.description,
    url: `/blog/${post.slug}/`,
    image: post.image,
    type: 'article',
    copyPage: true,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      datePublished: post.publishedAt,
      url: `${SITE}/blog/${post.slug}/`,
      image: SITE + (post.image || '/assets/og-image.jpg'),
      author: AUTHOR,
      isPartOf: { '@type': 'Blog', '@id': `${SITE}/blog/#blog`, url: `${SITE}/blog/` },
    },
    main: `    <a class="tncc-back" href="/blog/">← ${BLOG_NAME}</a>
    <article>
      <div class="page-head">
        <h1 class="tncc-title">${escapeHtml(post.title)}</h1>
        <div class="copy-page" data-copy-root="article"></div>
      </div>
      <time class="tncc-date" datetime="${post.publishedAt}">${formatDate(post.publishedAt)}</time>
      <div class="tncc-body">
${fs.readFileSync(path.join(BLOG_BODIES, `${post.slug}.html`), 'utf8')}      </div>
    </article>${pager ? `
    <nav class="tncc-pager" aria-label="More posts">
${pager}
    </nav>` : ''}`,
  });
}

// Cloudflare Bulk Redirects CSV (no header row). Most specific source wins, so "/" catches tags, authors, and RSS.
function renderRedirects(issues) {
  const row = (from, to) => `tncc-newsletter.com/${from},${SITE}${to},301,TRUE,TRUE,TRUE,FALSE`;
  return [row('', '/tncc/'), ...issues.map((issue) => row(issue.slug, `/tncc/${issue.slug}/`))].join('\n') + '\n';
}

// Site-wide sitemap for search and answer engines; lives here because the newsletter issues are most of its URLs
function renderSitemap(issues, posts) {
  const entry = (url, lastmod) =>
    `  <url><loc>${SITE}${url}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}</url>`;
  const urls = [
    entry('/'),
    entry('/about/'),
    entry('/blog/', posts[0].publishedAt),
    ...posts.map((post) => entry(`/blog/${post.slug}/`, post.publishedAt)),
    entry('/resume'),
    entry('/blood/'),
    entry('/tncc/', issues[0].publishedAt),
    ...issues.map((issue) => entry(`/tncc/${issue.slug}/`, issue.publishedAt)),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

// Every generated file, keyed by absolute path
export function renderAll() {
  const issues = readIssues();
  const posts = readPosts();
  const files = new Map([
    [path.join(TNCC_DIR, 'index.html'), renderIndex(issues)],
    [REDIRECTS_CSV, renderRedirects(issues)],
    [SITEMAP_XML, renderSitemap(issues, posts)],
    [path.join(BLOG_DIR, 'index.html'), renderBlogIndex(posts)],
  ]);
  posts.forEach((post, i) => {
    files.set(path.join(BLOG_DIR, post.slug, 'index.html'), renderPost(post, posts[i - 1], posts[i + 1]));
  });
  issues.forEach((issue, i) => {
    files.set(path.join(TNCC_DIR, issue.slug, 'index.html'), renderIssue(issue, issues[i - 1], issues[i + 1]));
  });
  return files;
}
