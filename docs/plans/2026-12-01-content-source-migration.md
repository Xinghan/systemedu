# Content source migration implementation plan

**Goal:** Make `systemeduidea` the authoring home for all standalone teaching content currently shipped by the web and iPad apps, without changing lesson identities, URLs, or records.

**Architecture:** Keep the existing full courses in `systemeduidea/projects_data`. Move the application-specific content into `systemeduidea/app_content`, preserving relative paths so media links and authoring scripts remain understandable. `systemedu` materializes ignored build inputs from a versioned delivery manifest; it owns application code, rendering, experiments implemented as app components, persistence, and deployment. Existing `systemeduidea/project_lines` drafts are preserved, not overwritten by application snapshots.

**Tech stack:** Python standard library, JSON manifests, existing npm builds, Git.

## Decisions and boundaries

- Preserve bytes and all existing student-facing resource paths. Do not regenerate courses or videos during relocation.
- App source includes public teaching/media assets, course/mission JSON, iPad expedition story, standalone lessons, prompts, storyboards, and content generators. Generic app icons, vendor libraries, tests, runtime components and their interface messages remain application code.
- Course-factory implementation and tests are software, not a second generated-content source. The established `systemeduidea/course_factory` remains the course generation entry point.
- Old authoring/verification records can move with their original relative layout; screenshots of app behavior remain app QA artifacts.
- Preserve both repositories' pre-existing uncommitted edits. Where a moved file was already dirty, commit its previous committed bytes in the new location and retain the user's working changes unstaged there.
- A copy manifest is preferred to cross-repository symlinks: packaged deployments work without a sibling repository. An explicit packaged-content mode checks every file hash. Missing source during normal development fails with a useful message.
- The manifest and build receipts detect local mirror edits and path traversal; no blanket overwrite or automatic stale-file deletion.

## Implementation

1. Save Git status baselines and current offline catalog/record identities; inventory source files, hashes and conflicting legacy copies.
2. Add `scripts/prepare-content.py` and tests for source sync, local changes, invalid paths, and packaged verification. Add npm prebuild/predev/pretypecheck hooks and packaging integration.
3. Extract the remaining iPad-specific hardcoded course metadata and stage-film copy into JSON. Keep loaders and storage-key code in the application.
4. Copy the selected source bytes to `systemeduidea/app_content`, record an explicit migration map, and remove only those original paths from the application Git index. Keep working mirrors for current consumers.
5. Document content ownership, generation entry points, registering new files, validation, and agent write boundaries in the content repository. Preserve earlier project-line drafts and record conflicts.
6. Verify file hashes, all catalog node IDs/versions/paths, expedition references and existing record restoration checks; run runtime typecheck/build and web typecheck. Add a per-node destination table.
7. Review scoped staged changes. Commit and push the content repository, then pin its revision in the application manifest and commit/push application integration. Verify both remote branch tips.

## Risks and validation

- Dirty workspaces: use exact path lists and compare against the saved baselines.
- Broken media/import URLs: retain original materialized paths and compare exports before/after.
- Missing content on a fresh checkout: builds must prepare content first; release tarballs include a verified receipt and materialized files.
- Historical generators with absolute paths: preserve sources, document historical status, and adapt maintained generators to content-root output and application dependency-root input.
- This is relocation, not a course rewrite or production deployment. No node removals, ID migrations, account mutations, or media generation.
