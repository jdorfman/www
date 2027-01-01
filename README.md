# Justin Dorfman's Portfolio

Personal portfolio website showcasing videos, projects, and professional work.

## Table of Contents

- [Skills](#skills)
  - [`/add-video`](#add-video---add-a-new-youtube-video)
  - [`/add-article`](#add-article---add-a-new-external-article)
  - [`/resume`](#resume---regenerate-the-resume-pdf)
  - [`/start-local-server`](#start-local-server---preview-the-site-locally)
  - [`/git`](#git---stage-commit-push--open-a-pr)
- [Resume](#resume)
- [Newsletter Archive](#newsletter-archive)
- [Deployment](#deployment)
- [To-do](#to-do)
- [Local Development](#local-development)

## Skills

This repository includes custom skills to automate common tasks.

### `/add-video` - Add a New YouTube Video

Automatically adds a new YouTube video to the portfolio with proper rotation.

**Usage:**
```
/add-video <YouTube URL>
```

**Examples:**
```
/add-video https://www.youtube.com/watch?v=abc123
/add-video https://youtu.be/abc123
```

**What it does:**
1. Runs `node scripts/add-video.mjs` with your URL
2. Extracts the video ID and fetches the title via YouTube's oEmbed API
3. Prepends the video to `data/videos.json` (newest first)
4. Regenerates the video section in `index.html` (Horizontal Card 1 featured; oldest archived to More)

**Manual CLI (same as the agent runs):**
```bash
node scripts/add-video.mjs "https://www.youtube.com/watch?v=abc123"
node scripts/render-videos.mjs   # re-render only, after editing data/videos.json
```

**Optional overrides:**
```
/add-video URL "Custom Title"
/add-video URL "Custom Title" "Category Name"
```

**Video rotation order:**
| Position | Action |
|----------|--------|
| Horizontal Card 1 | ← New video goes here |
| Horizontal Card 2 | ← Previous Horizontal Card 1 |
| Small Card 1 | ← Previous Horizontal Card 2 (changes to small) |
| Small Card 2 | ← Previous Small Card 1 |
| Small Card 3 | ← Previous Small Card 2 |
| More Section | ← Previous Small Card 3 (archived) |

**Skill location:** `.agents/skills/add-video/SKILL.md`

### `/add-article` - Add a New External Article

Adds a blog post or article with OG thumbnail, linking out to the original URL.

**Usage:**
```
/add-article <Article URL>
```

**Example:**
```
/add-article https://sourcegraph.com/blog/compliance-first-ai-proving-agent-provenance
```

**What it does:**
1. Runs `node scripts/add-article.mjs` with your URL
2. Fetches `og:title`, `og:image`, `og:site_name`, and publication date when available
3. Downloads the OG image to `assets/articles/`
4. Prepends the article to `data/articles.json` (newest first), or updates in place if the URL already exists
5. Regenerates the articles section in `index.html`

**Manual CLI (same as the agent runs):**
```bash
node scripts/add-article.mjs "https://sourcegraph.com/blog/compliance-first-ai-proving-agent-provenance"
node scripts/render-articles.mjs   # re-render only, after editing data/articles.json
```

**Optional overrides:**
```
/add-article URL "Custom Title"
/add-article URL "Custom Title" "Category Name"
```

**Article rotation order:**
| Position | Action |
|----------|--------|
| Horizontal Card 1 | ← New article goes here |
| Horizontal Card 2 | ← Previous Horizontal Card 1 |
| Small Card 1 | ← Previous Horizontal Card 2 (changes to small) |
| Small Card 2 | ← Previous Small Card 1 |
| Small Card 3 | ← Previous Small Card 2 |
| More Section | ← Previous Small Card 3 (archived) |

Articles with `"archived": true` in `data/articles.json` always go to the More section.

**Skill location:** `.agents/skills/add-article/SKILL.md`

### `/resume` - Regenerate the Resume PDF

Checks whether `resume.pdf` is stale, then regenerates it from `resume.html`.

**Usage:**
```
/resume
```

**What it does:**
1. Compares `resume.html` and `resume.pdf` timestamps
2. Rebuilds `resume.pdf` from the HTML using headless Chrome
3. Reuses the existing local server when available, or starts a temporary one
4. Verifies the generated PDF file

**Skill location:** `.agents/skills/resume/SKILL.md`

### `/start-local-server` - Preview the Site Locally

Starts `live-server` on `http://127.0.0.1:8080/`, or reports that it is already running.

**Usage:**
```
/start-local-server
```

**Skill location:** `.agents/skills/start-local-server/SKILL.md`

### `/git` - Stage, Commit, Push & Open a PR

Automates the full git workflow in one command.

**Usage:**
```
/git
```

**What it does:**
1. Stages all changes
2. Generates a commit message based on the diff
3. Pushes to the remote branch
4. Opens a pull request

**Skill location:** `~/.cursor/skills/git/SKILL.md` (global skill)

## Resume

The resume is static HTML with no build process. To update:

- **Content:** Edit [resume.html](resume.html) directly (experience, skills, summary, etc.)
- **"Last updated" date:** Change the text at the bottom of the page
- **Duration auto-calculation:** Elements with `data-start-date="YYYY-MM"` and `data-start-text="Month Year"` automatically show "Month Year - Present (X years Y months)" at runtime
- **PDF:** Run `./scripts/generate-resume-pdf.sh` or use `/resume` to regenerate `resume.pdf`
- **Print check:** The "Resume print check" workflow runs `scripts/check-resume-print.mjs` when `resume.html` changes

## Newsletter Archive

All issues of The Non-Code Contributor live at `/tncc`. The saved posts in `data/tncc.json` and `data/tncc/<slug>.html` are the source of truth; images are in `assets/tncc/`. After changing them, `scripts/tncc-lib.mjs`, or `assets/tncc.css`, run:

```bash
node scripts/render-tncc.mjs
```

It rebuilds `tncc/`, `sitemap.xml`, and `data/tncc-redirects.csv` (the Cloudflare Bulk Redirects list for tncc-newsletter.com, re-imported by hand). Don't edit files under `tncc/` directly.

## Deployment

This site is deployed on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/) as static assets. Every push to `main` triggers Workers Builds, which runs `wrangler deploy` for the `www` Worker. `wrangler.jsonc` uses the repo root, and `.assetsignore` lists the public files and directories. Cloudflare rejects any single file over 25 MiB. Redirects for removed pages go in `_redirects`. See [How the site works](docs/how-the-site-works.md) for details.

The "Check" workflow runs `node scripts/check.mjs` on every push and pull request. It fails if `index.html` or `tncc/` is out of sync with the data files, or if a linked image or podcast MP3 is missing. Run it locally before pushing.

## To-do

- [ ] **Decide whether to move podcast MP3s to Cloudflare R2** (backup plan, not urgent). The episodes in `assets/podcasts/` are committed to git and served as Cloudflare static assets, re-encoded to 64 kbps mono to fit the 25 MiB per-file limit. Revisit if the repo gets too big (around 50 episodes) or GitHub stops being a good home for the audio. R2 has no per-file limit, so the full-quality originals would fit, and at this size it costs nothing: the free tier covers 10 GB of storage and 10 million reads a month, and downloads are free. It needs a payment method on the Cloudflare account. Moving means creating a bucket, uploading the files, and pointing each `<audio src>` in `index.html` at the bucket.

## Local Development

```bash
npx --yes live-server --port=8080 --host=127.0.0.1 --no-browser
```

Or use `/start-local-server`. `live-server` doesn't apply `_redirects`; use `npx wrangler dev` to test those.
