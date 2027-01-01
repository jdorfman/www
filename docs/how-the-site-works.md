# How the site works

Every change reaches justindorfman.com the same way: commit to `main`, push to GitHub, and Cloudflare publishes the repo folder about a minute later. Visitors get every page, image, and MP3 from Cloudflare, not GitHub. Videos are the one exception: YouTube streams them.

The interactive version of this chart is the [How the site works](https://ampcode.com/artifacts/visuals/how-the-site-works-2df7c42d-9acb-4d7c-9ed8-cab1ddf4d73f) artifact in Amp (only Justin can open it unless he shares it). Update both when a flow changes.

## Publishing: a push goes live in about a minute, but any file over 25 MiB stops the deploy

1. Push to `main` on GitHub.
2. Cloudflare Workers Builds runs `wrangler deploy` for the `www` Worker.
3. `wrangler.jsonc` uses the repo root as the asset directory. `.assetsignore` allows only the public pages, assets, and listed root files. Add new top-level pages or directories there before deploying.
4. Cloudflare uploads each remaining file. **It refuses any single file over 25 MiB.** One oversized file fails the whole deploy, and the previous version keeps serving.
5. The new version is live on justindorfman.com.

Alongside the deploy, GitHub runs `node scripts/check.mjs` (the "Check" workflow) and a GitHub Pages build. Neither one blocks Cloudflare's deploy. The check fails if `index.html` doesn't match the data files, if an article image or podcast MP3 the page links to is missing, or if the `/tncc` archive is out of sync.

Cloudflare reads `_redirects` to send removed pages such as `/man` to their replacements. The public GitHub repo still exposes all tracked files, including docs, scripts, and source data. Git and Wrangler apply their ignore rules independently.

## Podcast episodes: pressing play streams the MP3 from Cloudflare

1. A visitor presses play on a card in the Podcasts tab. The players are set to `preload="none"`, so nothing downloads until then.
2. The browser requests `/assets/podcasts/<file>.mp3`.
3. A nearby Cloudflare data center answers, usually from its cache.
4. Cloudflare serves the copy it uploaded at the last deploy. If GitHub disappeared, the site would keep playing those files.
5. The whole file streams. Each MP3 is 64 kbps mono, 13–22 MB, so it stays under the 25 MiB limit.

The guest's name links to the original show notes. Committing to Cloud Native's site is gone, so its links go to the Wayback Machine.

The Podcasts tab is hand-edited in `index.html`; there is no data file or script for it. To add an episode, re-encode it first: `ffmpeg -i in.mp3 -map 0:a -ac 1 -b:a 64k -map_metadata 0 -id3v2_version 3 assets/podcasts/<show>-<ep>-<guest>.mp3`. At 64 kbps, an episode longer than about 54 minutes still crosses 25 MiB, so lower the bitrate for those. Moving the audio to Cloudflare R2 is a to-do in `README.md`.

## Articles: adding one downloads its share image into the repo

1. Run `node scripts/add-article.mjs "<url>" ["Title"] ["Category"]` (or `/add-article <URL>`).
2. The script reads the post's `og:title`, `og:image` (or `twitter:image`), `og:site_name` (the category), and `article:published_time`. **With no share image, it stops and changes nothing.**
3. It saves the image unchanged as `assets/articles/<slug>.png` or `.jpg`. Current images are 0.2–1.1 MB.
4. It adds the article to the top of `data/articles.json`. A URL that is already listed is updated in place.
5. It regenerates the cards between the `ARTICLES` markers in `index.html`: 5 featured, the rest under More. It also rewrites the same 5 as links between the `ARTICLES` markers in `llms.txt`. Push to publish.

## Videos: adding one stores only its YouTube ID

1. Run `node scripts/add-video.mjs "<youtube-url>" ["Title"] ["Category"]` (or `/add-video <URL>`). The default category is Demos.
2. The script pulls the 11-character ID from the URL. A video that is already listed stops here.
3. It asks YouTube's oEmbed API for the title. If that fails, the title falls back to "Video"; fix it in `data/videos.json` and run `node scripts/render-videos.mjs`.
4. It adds `{ id, title, category }` to the top of `data/videos.json`. No video file enters the repo.
5. It regenerates the YouTube embeds between the `VIDEOS` markers in `index.html`, and the 5 newest as links between the `VIDEOS` markers in `llms.txt`. Visitors stream from YouTube.

## Blood Drive: a nightly job recounts donor repos on Sourcegraph and pushes only when the counts change

1. Visitors who click Donate .blood on `/blood/` fill out a Google Form. Nothing joins the drive automatically.
2. After approving a repo and getting it indexed on sourcegraph.com, add it to `donors` in `data/blood-drive.json` and run `node scripts/update-blood-drive.mjs`.
3. Run `node scripts/update-blood-drive.mjs --preflight` to check all Sourcegraph HEADs without updating the site. For missing names the script verifies GitHub redirects by repository ID and preserves join dates and bag membership. Unresolved, forked or empty donors block publication. A full recount sums `totalLines` at each pinned commit, skipping dependency directories such as `vendor/`, `third_party/` and `.blood/`, generated directories such as `generated/`, and files with generator notices in the first eight lines. Tests and workspace packages count unless they match those exclusions. Rerun after an interruption: `.tmp/blood-counts/` stores completed counts by repo, revision and counting code. GitHub Actions saves this cache even on failure.
4. When the totals differ from the saved ones, it saves them with today's date and re-renders the widget between the `BLOOD_DRIVE` markers in `blood/index.html`. It screenshots the share card, `assets/blood-drive-card.png` (1200×630), with headless Chrome. X caches page metadata and images separately, so each card's share buttons, `og:url`, `og:image` and `twitter:image` use the same `?v=` value derived from that PNG. A design change gets a new version even if the counts stay the same. The canonical URL stays clean. It saves every donor's files and lines in `counts.repos`, biggest first. It also gives each new donor today's date in `joined` and, whenever 300 (`bagSize`) donors are waiting, closes a bag in `bags`: the oldest donors fill it, alphabetical within a day, and the donor that fills it dates it. Filled bags sit on a shelf beside the bag being filled, and pressing one opens its stats (donors, fill date, days to fill, files, lines, biggest donor, and the repo that filled it). From the counts it renders the Top donors list and the Every drop treemap on `/blood/`, and two more cards: `assets/blood-drive-top.png` and `assets/blood-drive-drops.png`. Each card is the preview for a generated share URL, `/blood/top/` and `/blood/drops/`, which sends visitors straight to that section; the section's share button posts it. Run `node scripts/update-blood-drive.mjs --card` to re-render all three cards after changing their design; set `CHROME_PATH` when Chrome isn't on `PATH`.
5. The "Blood Drive" GitHub workflow runs every night at 09:00 UTC. When the counts change, it opens a pull request from a unique `blood-drive/counts-…` branch with a GitHub-signed commit of the data, three pages and three cards. It posts the required `check` status after running the tests and site check. It squash-merges the tested head directly when clean and requests auto-merge when blocked. The merge redeploys the site.
6. The workflow then fetches `main` and runs `node scripts/sync-blood-bank-context.mjs` to make `@justin.dorfman-zcrvm/blood-bank` match only merged `donors`, never `indexOnly` or pending changes. The script needs the `SOURCEGRAPH_TOKEN` secret (a sourcegraph.com access token that can edit the context); `--dry-run` lists the changes without making them.

### How to audit a large Blood donor

Compare counts at **the same Sourcegraph commit**, not across two nights. Start with the largest directories and files, then check `.gitattributes`, the workspace manifest, generator scripts, file headers, licenses and third-party notices. A large initial commit or a port alone does not establish that a file was generated or vendored. Keep handwritten tests, runtimes, generators and ports. A generated test or a test shipped inside a dependency is still excluded. Filtering changes file and line totals, not donor membership, join dates or filled bags.

- **Check Git's attributes first.** `git check-attr --source=HEAD linguist-vendored linguist-generated -- path/to/file.blood` resolves nested rules. [Aorta](https://github.com/aarushvan/Aorta/blob/9f59bfdfbe15d949c35fdb67d143568ec1445c96/.gitattributes) marks `pkg/` and `std/` as vendored. [bloody-tsc](https://github.com/smolcars/bloody-tsc/blob/a7a0ad381ad7343ac8f95b2d60ff0b2a39fd7faa/.gitattributes) marks `tsc/gen/` as generated. The recount honors both attributes without checking out or running donor code.
- **Check what a directory means.** `vendor/`, `third_party/`, `.blood/` and `generated/` are exclusion signals. `pkg/`, `packages/`, `std/` and `gen/` alone are not. The recount reads the first eight lines for markers such as `Generated by` and `Do not edit`. It does not discard a file just for mentioning generated data.
- **Separate tables from runtime code.** Apple Silicon Port Factory's [port-manifest](https://github.com/mweinbach/apple-silicon-port-factory/tree/4070beb643d7ead801e4586ccc879ca93cc7c490/blood/packages/port-manifest) labels `api_sets_data.blood`, `crt_forwards_data.blood` and `d3dx_forwards_data.blood` as verbatim extracts. All 3,126 rows matched the [archived Rust tables](https://github.com/mweinbach/apple-silicon-port-factory/tree/fc7cf0c2ad05c57704bf7f64b2efdf97e30e56d1/crates/port-manifest/src). Skip those three files and keep the lookup functions, ports and tests.
- **Check unmarked output against the source.** For example, [stlaplus](https://github.com/vjeux/stlaplus/blob/b7d39d9b0f0ca10d9cb5dd1cfb1f853f6717ffd4/README.md#L87-L94) documents machine translation from Java. Its `cpp/`, `ocaml/` and `sml/` READMEs identify additional translator outputs and distinguish them from the handwritten runtimes. Keep `cpp/runtime/` once, not the copies in the generated solver trees. In `4dwaffle/bloody-teams`, `teams/chatsvc/tz_data.blood` explicitly identifies generated IANA data.
- **Check imports against upstream.** [blood-blender's vendor notes](https://github.com/lassejlv/blood-blender/blob/2e83d870a934cb5394f8aeae7cdf6dfb9ce48086/pkg/ui/VENDOR.md) identify `abi` and the `ui` family. [iceblood's notices](https://github.com/nicosuave/iceblood/blob/42d8196c0e384cc6736db9f86ad92299e5bdc79b/THIRD_PARTY_NOTICES.md#L10-L16) distinguish seven bundled packages from dependencies fetched at build time. `ryuzcorp/bless` documents regex, RSA and Brotli imports in its README and THIRD-PARTY.md. `ferdiunal/vein` carries Anomaly's Brotli license and matching sources. `yoshi-taka/ci-perf-lint` bundles YAML in `src/vendor_yaml/`. All 111 Blood files in `LordEmonad/bloodsynth`'s `pkg/audio/` matched blobs in `anomalyco/blood` history at review time.

For confirmed exceptions, add narrow, repository-relative Git patterns under the lowercase owner/repo in `DONOR_EXCLUSIONS` in `scripts/blood-drive-lib.mjs`. Record the evidence here. Recheck those patterns when a donor moves or replaces a package. Run `node --test scripts/blood-drive.test.mjs`, recount, compare the affected donors and top ten, then run `node scripts/check.mjs`. Unmarked copies and generator output can still slip through; the nightly job does not repeat the donor scan's full history comparison.

## Newsletter archive: old links redirect to /tncc pages built from the saved posts

1. All 62 issues of The Non-Code Contributor are saved in `data/tncc.json` and `data/tncc/<slug>.html`, with images in `assets/tncc/`.
2. Run `node scripts/render-tncc.mjs` after editing a saved post, `scripts/tncc-lib.mjs`, or `assets/tncc.css`. It rebuilds the archive from scratch.
3. It writes `tncc/index.html`, one page per issue at `tncc/<slug>/index.html`, and the site-wide `sitemap.xml`.
4. It also writes `data/tncc-redirects.csv`, which maps each old tncc-newsletter.com address to its new page. Cloudflare Bulk Redirects uses this list, **but the script doesn't upload it**: re-import a changed list by hand.
5. An old link such as `tncc-newsletter.com/issue-62-mikeal` gets a 301 to `justindorfman.com/tncc/issue-62-mikeal/`.

`scripts/check.mjs` re-renders the archive and compares it with `tncc/`, so a hand edit, a missing image, or a leftover link to the old Ghost site fails the check.

## Blog: posts are rendered by the same script as the newsletter archive

1. Each post is an entry in `data/blog.json` plus its body in `data/blog/<slug>.html`.
2. `node scripts/render-tncc.mjs` writes `blog/index.html` and `blog/<slug>/index.html` with the newsletter's page shell and styles, and adds both to `sitemap.xml`.
3. `scripts/check.mjs` re-renders the blog with the archive, so a hand edit under `blog/` fails the check.
