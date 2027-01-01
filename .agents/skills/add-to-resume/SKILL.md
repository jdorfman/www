---
name: add-to-resume
description: "Adds a role or accomplishment to this site's resume.html and refreshes its PDF. Use for add-to-resume, add to my resume, or adding a résumé entry. For PDF-only regeneration, use resume instead."
---

# Add to résumé

Update `resume.html` in this repository with the user's supplied facts, then refresh `resume.pdf` using the existing `resume` skill. Accept entry details in natural language; no fixed argument format is required.

## Establish the entry

1. Read the repository's `AGENTS.md`, current `resume.html`, and working-tree diff before editing. Preserve existing content and any unrelated local edits.
2. Determine whether the request adds an accomplishment to an existing role, a new role at an existing organization, or a new organization. Match both organization and role: Sourcegraph, for example, has separate Senior Developer Advocate and Open Source Program Manager subunits. Do not assume which role an accomplishment belongs to.
3. Use facts supplied by the user or explicitly established in their source material. Ask for missing or conflicting facts before editing:
   - For an accomplishment: the target organization/role and what the user did or achieved.
   - For a new role: organization, role title, start month/year, end month/year or explicit confirmation that it is current, and responsibilities or accomplishments.
   - Include location, metrics, links, and attribution only when provided. Optional details may be omitted; ask if their absence changes the requested meaning.
4. Do not invent dates, impact, employers, titles, metrics, or personal credit. Tighten wording without strengthening the claim. If a similar entry already exists, explain the overlap and ask whether to update it rather than adding a duplicate.

## Make the smallest content edit

- Add an accomplishment as an `<li>` in the correct role's existing `<ul>`. Follow neighboring prose and `<strong>` labels where appropriate; create a list inside that role's description if needed.
- For a new organization, reuse the existing `<article class="experience-item">` structure: `experience-header`, `experience-company`, `experience-role`, `experience-meta`, and `experience-description`. Use `experience-duration` and optional `experience-location` for metadata.
- For another role at the same organization, follow the existing `experience-subunit`, `experience-subunit-title`, and `experience-subunit-date` pattern. Put newer roles before older roles within that organization. Only change an organization's headline role/date range when established facts require it; ask before marking an existing role as ended.
- For a new organization, follow the surrounding ordering, placing a newly started current role before older roles without reordering existing entries. Ask about placement when overlapping appointments make it unclear.
- Format dates like neighboring entries (`Month YYYY - Month YYYY` or `Month YYYY - Present`). On a current organization's `experience-duration`, follow the existing `data-start-date="YYYY-MM"` and `data-start-text="Month YYYY"` convention; runtime JavaScript computes its elapsed duration. Do not add those attributes to completed roles or guess a start month.
- Keep semantic HTML, existing indentation and CSS classes, dark-only styling, and the current print layout. Escape supplied text for HTML; add links only for supplied, verified URLs, following neighboring link conventions.
- Update the existing `last-updated` text to the edit's current month and year. Leave the summary, contact details, other roles, site portfolio, CSS, and duration JavaScript alone unless the user explicitly asks to change them.

## Verify and refresh the PDF

1. Review the diff: only the intended résumé entry and last-updated text should change in HTML. Check that existing entries remain intact, the entry is in the correct role, and every new factual claim is supported by the user's details.
2. Use the `start-local-server` skill to preview the actual edited résumé at `/resume.html`. Inspect the rendered entry at desktop and narrow widths; capture and inspect screenshots for overflow, broken hierarchy, and misplaced content. Keep an existing healthy preview server running.
3. Unless the user requested HTML-only changes, load the repository's `resume` skill and follow its PDF workflow, using `./scripts/generate-resume-pdf.sh` rather than hand-editing the PDF or printing manually. Inspect the generated PDF for the new entry, clipping, and page breaks. Verify the file is nonempty and report its size and modification time.
4. If preview or PDF generation fails, report the actual failure and whether HTML was updated. Do not claim the PDF is current or discard the valid HTML edit. If PDF regeneration was skipped, explicitly say the PDF was not refreshed.
5. Report what was added and where, with preview evidence when available. Leave the changes uncommitted and unpushed unless the user requests otherwise.

## Example requests

- "Use add-to-resume to add this accomplishment under my current Sourcegraph role: [facts]."
- "Use add-to-resume to add a new role: [organization], [title], [start month/year] to [end month/year or Present], [responsibilities]."

These are input templates, not facts to insert. A request containing only "add to my resume" needs a question for the entry details, not a placeholder edit.
