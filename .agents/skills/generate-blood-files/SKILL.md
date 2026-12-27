---
name: generate-blood-files
description: Finds new public Blood repos on GitHub for the Blood Drive (/blood/) and prints two copyable lists, one for Sourcegraph admin and one for the blood-bank search context; once Justin says they are indexed, adds them as donors. Use when the user types /generate-blood-files or asks for new Blood repos, the admin list, or the search context config.
---

# Generate Blood files

Two lists come out of one run of the script:

- **Admin list**: new repos that clear the bar and are not on sourcegraph.com yet. Justin pastes it into Sourcegraph admin to get them indexed.
- **Search context config**: every current donor plus every new repo, as a full JSON array. Justin replaces the `@justin.dorfman-zcrvm/blood-bank` search context config with it.

## 1. Run the script

From the repo root, as a background command, because GitHub code search allows 10 requests a minute and a full run takes about 30 minutes:

```bash
node .agents/skills/generate-blood-files/scripts/find-blood-repos.mjs
```

It needs `gh` signed in to GitHub. It caches progress under `.tmp/blood-scan/`, so a rerun after an interruption resumes. `--skip-search` reuses the last candidate list and only rescans, which takes a few minutes.

The script keeps a new repo only when it has 3 or more stars, is not a fork, has at least 50 KB of its own Blood code (files from anomalyco/blood and files first seen in an older repo do not count), is not a copy of another repo, is not a dotfiles or Nix repo, has an anomalyco-style manifest (`Package {` or `Workspace {`), and is not a SHA-256 repo, which Sourcegraph cannot clone. It skips current donors and the repos in `excluded.json`. The "What counts" list in the /blood/ widget (`renderBlock` in `scripts/blood-drive-lib.mjs`) states these rules for visitors; when a rule changes, update it there too and run `node scripts/update-blood-drive.mjs`.

## 2. Give Justin both lists

Put the script's ADMIN output and SEARCH CONTEXT output in two copyable code blocks, exactly as printed, each with one line above it saying how many repos it holds:

````
Here's the admin list: **12 repos** that need indexing on sourcegraph.com.

```text copy Copy Admin List
    "owner/repo",
    "owner/other-repo",
```

Here's the search context config: **175 repos**, every donor plus the new ones. It replaces the whole config.

```json copy Copy Search Context Config
[
  {
    "repository": "github.com/owner/repo",
    "revisions": [
      "HEAD"
    ]
  }
]
```
````

Below the blocks, add a short note on the filter and name any new repos the script reports as already indexed. Leave the site unchanged at this step. When the admin list is empty, say so and still give the search context config.

## 3. Add the indexed repos as donors

When Justin says the repos are indexed:

1. Check each new repo on sourcegraph.com: a GraphQL `repository(name: "github.com/owner/repo") { commit(rev: "HEAD") { oid } }` query must return a commit. Leave out any that do not, read their `mirrorInfo { cloned lastError }`, and tell Justin why.
2. Append the indexed repos to `donors` in `data/blood-drive.json`, keeping the list sorted case-insensitively.
3. Run `node scripts/update-blood-drive.mjs`. It fails and changes nothing if any donor is missing from sourcegraph.com. When the donor count passes the `goal` in `data/blood-drive.json`, ask Justin for a new goal.
4. Refresh the Sandbox preview image with the site served on port 8080 (`amp orb services ensure` starts it):

   ```bash
   agent-browser open http://127.0.0.1:8080/blood/
   agent-browser set viewport 1200 700 2 && sleep 1 && agent-browser screenshot /tmp/blood2x.png
   magick /tmp/blood2x.png -crop 1400x788+464+200 +repage -resize 1200x675 -strip assets/projects/blood-bank.png
   ```

5. Look at the rendered `/blood/` page and the new preview image, run `node scripts/check.mjs`, and commit.
6. Run `node scripts/sync-blood-bank-context.mjs --dry-run` and show Justin what it would add and remove. With his OK, run it without `--dry-run` so the blood-bank search context matches the donors; it needs `SOURCEGRAPH_TOKEN`. The nightly workflow also runs it.
7. Ask Justin before pushing to main; a push redeploys the site.

When Justin rejects a repo, add it to `excluded.json` with the reason so later runs skip it.
