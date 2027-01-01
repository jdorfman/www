# Repository Memory

Read `docs/how-the-site-works.md` before adding large files or changing deploys, assets, or any of the flows below. Cloudflare deploys on every push to `main` and rejects individual uploads over 25 MiB.

**When adding a new public file or directory at the repo root, update `.assetsignore` in the same change.** Cloudflare skips new top-level paths by default. For example, add `!/talks/` for `talks/index.html` or `!/press.html` for `press.html`. Files inside existing public directories such as `assets/`, `blog/`, and `tncc/` need no new entry. For new top-level pages, also update `renderSitemap` in `scripts/tncc-lib.mjs`, run `node scripts/render-tncc.mjs`, then run `node scripts/check.mjs`.

**Todo:** before acting on any prompt, read the [Blood Drive todo](https://ampcode.com/artifacts/blood-drive-todo-7951be6b-776b-4a11-856e-85c2a65b058d) with the `artifact` tool (`read` with that URL). If the prompt touches an open item, follow that item's note, and check it off in the artifact once it's done.

## Build/Test Commands
- Preview site locally: `npx --yes live-server --port=8080 --host=127.0.0.1 --no-browser` — or user command `/start-local-server`
- Validation: Check HTML validity with W3C validator
- Pre-deploy check (also runs in CI): `node scripts/check.mjs`

## Code Style Guidelines

### HTML
- Use HTML5 doctype
- Include proper meta tags (charset, viewport)
- Indentation: 2 spaces
- Use semantic HTML elements

### CSS
- CSS variables for theming
- Use descriptive class names
- Prefer class selectors over tag selectors

### JavaScript
- Use ES6+ features with function declarations
- Follow camelCase naming for functions and variables
- Modular functionality (theme handling, etc.)
- Include comments for function purpose

### General
- Keep code simple and maintainable
- Focus on accessibility (semantic HTML, color contrast)
- Dark mode only (do not add light-mode / prefers-color-scheme overrides)

### Local server
Always use `npx live-server` to serve the site locally (`/start-local-server` skill)

## Portfolio videos

- **Source of truth:** `data/videos.json` (newest-first array of `{ id, title, category }`)
- **Add a video:** `node scripts/add-video.mjs "<youtube-url>" ["Title"] ["Category"]` — or user command `/add-video <URL>`
- **Re-render only:** `node scripts/render-videos.mjs` after editing `videos.json`
- **Do not** edit the generated blocks between `<!-- VIDEOS:START -->` / `<!-- VIDEOS:END -->` or `<!-- MORE_VIDEOS:START -->` / `<!-- MORE_VIDEOS:END -->` in `index.html`, or between the `VIDEOS` markers in `llms.txt`, by hand
- Shorts carousel remains hand-edited in `index.html`

## Portfolio articles

- **Source of truth:** `data/articles.json` (newest-first array of `{ slug, url, title, category, image, publishedAt? }`)
- **Add an article:** `node scripts/add-article.mjs "<url>" ["Title"] ["Category"]` — or user command `/add-article <URL>`
- **Re-render only:** `node scripts/render-articles.mjs` after editing `articles.json`
- **OG images** saved to `assets/articles/`; script requires `og:image` (no placeholder)
- **Duplicate URL** updates metadata/image in place without changing list position
- **Do not** edit the generated blocks between `<!-- ARTICLES:START -->` / `<!-- ARTICLES:END -->` or `<!-- MORE_ARTICLES:START -->` / `<!-- MORE_ARTICLES:END -->` in `index.html`, or between the `ARTICLES` markers in `llms.txt`, by hand

## Newsletter archive (/tncc)

- **Source of truth:** `data/tncc.json` (newest-first `{ slug, title, publishedAt, description?, image? }`) and `data/tncc/<slug>.html` (original Ghost post bodies; images in `assets/tncc/`)
- **Re-render:** `node scripts/render-tncc.mjs` writes `tncc/index.html`, `tncc/<slug>/index.html`, `data/tncc-redirects.csv` (Cloudflare Bulk Redirects list for tncc-newsletter.com), and the site-wide `sitemap.xml` (add new top-level pages to `renderSitemap` in `scripts/tncc-lib.mjs`)
- **Do not** edit files under `tncc/` by hand; change `scripts/tncc-lib.mjs` or `assets/tncc.css` and re-render

## Blog (/blog)

- **Source of truth:** `data/blog.json` (newest-first `{ slug, title, publishedAt, description, image? }`) and `data/blog/<slug>.html` (post body; sections are `<h2>`)
- **Add a post:** add its entry to the top of `data/blog.json`, save its body as `data/blog/<slug>.html`, and run `node scripts/render-tncc.mjs`, which also writes `blog/index.html`, `blog/<slug>/index.html`, and the post's `sitemap.xml` entries. Update the Blog line in `llms.txt` to name the newest post
- **Do not** edit files under `blog/` by hand; the renderer lives in `scripts/tncc-lib.mjs` and shares `assets/tncc.css`

## Blood Drive (/blood)

- **Source of truth:** `data/blood-drive.json` (`bagSize`, `donateUrl`, the hand-curated `donors` list of GitHub `owner/repo`, and the generated `joined` dates, filled `bags`, and `counts`)
- **Find new donors:** user command `/generate-blood-files` (`.agents/skills/generate-blood-files`) searches GitHub and prints the Sourcegraph admin list and the search context config
- **Add a donor:** append the repo to `donors` after Justin approves it from the Donate form, then run `node scripts/update-blood-drive.mjs`. Every donor must already be indexed on sourcegraph.com and must not be a fork, or the script fails
- **Search context:** `node scripts/sync-blood-bank-context.mjs` makes the blood-bank search context match `donors` (needs `SOURCEGRAPH_TOKEN`; `--dry-run` only lists changes). The nightly workflow runs it after the recount
- **Counts** come from Sourcegraph's GraphQL API (`fileNames` and `totalLines`), not search, which returns partial results. The nightly "Blood Drive" workflow recounts and opens a self-merging pull request only when counts change
- **Bags:** every `bagSize` (300) donors fill a bag. `update-blood-drive.mjs` dates new donors in `joined` and closes a bag in `bags` as soon as enough donors are waiting, oldest first and alphabetical within a day; filled bags sit on the widget's shelf and open their stats. Do not edit `joined` or `bags` by hand
- **Look:** the widget follows blood-lang.org (OpenMono Kinky and OpenMono Cond from `assets/fonts/`, one red, halftone bags); the rest of `/blood/` keeps the site's look
- **Share cards:** `assets/blood-drive-card.png` (the page's og:image, `renderCardSvg`) `assets/blood-drive-top.png` (top 10 donors, og:image of the generated `blood/top/` share page, `renderTopCardSvg`), and `assets/blood-drive-drops.png` (every-donor treemap, og:image of `blood/drops/`, `renderDropsCardSvg`) are rendered by headless Chrome from `scripts/blood-drive-lib.mjs` whenever counts change; after editing their design run `node scripts/update-blood-drive.mjs --card`. Do not edit `blood/top/` or `blood/drops/` by hand
- **Do not** edit the block between `<!-- BLOOD_DRIVE:START -->` / `<!-- BLOOD_DRIVE:END -->` in `blood/index.html` by hand, or the og:image / twitter:image tags, which `renderPage` also writes

## llms.txt

- The FAQ in `llms.txt` must match the FAQ on `about/index.html` word for word; `scripts/check.mjs` fails otherwise. Edit both together.

<!-- entire-agent:begin -->
Read .entire/agent-guide.md for this repository's workflow, source inspection, and verification guidance.
@.entire/agent-guide.md
<!-- entire-agent:end -->
<!-- entire-brain-remember:begin -->
When you verify a new decision, failure cause, or constraint, check the earlier Brain results.
Save each new lesson and its reason after the final commit and before you push.
If you do not commit, save new lessons before your final answer.
Skip known facts, routine checks, temporary failures, and inconclusive measurements.
Use entire brain remember "<lesson and reason>" --path project.development.lesson --json
Choose a specific three-part path when possible, for example constraints.testing.fixtures.
<!-- entire-brain-remember:end -->
