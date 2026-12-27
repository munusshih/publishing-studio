# Editing a Social post together

A member can start a post, share it, then hand the link to a teammate. Each person works privately until they use **Save to Shared**. A change to another project never requires a merge in the editor. Published snapshots remain independent.

## What happens when edits overlap

Suppose Alice and Bo open the same post. Alice moves slide 2 and saves. Bo updates its headline. Social flags the new revision the next time it checks the catalog or Bo attempts a stale save. Bo can choose **Review changes** to keep the headline on the moved slide.

If they wrote different headlines, the review shows the original line and both alternatives. Nothing is preselected. **Apply to draft** updates only Bo’s browser. Bo can inspect the result, edit the combined copy and use **Save to Shared**. If someone saved again in the meantime, the server still rejects the stale write.

**Keep a copy & open latest** remains available for an entirely different direction or an old draft with no common version. A copy marked **(recovered)** lives in Projects under My drafts. Recovery is local to that member, browser profile and site. Clearing site data removes that protection. Share work before switching devices.

## Design choices

| Source | Decision for Social |
| --- | --- |
| [Figma multiplayer](https://www.figma.com/blog/how-figmas-multiplayer-technology-works/) | Match objects by stable identity. Compare their properties independently. Keep the sequence of object IDs separate from their contents. Treat an entire short headline as one value. |
| [Git three-way merge](https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging) | Compare both current documents to the same known starting version. A revision hash identifies a version. Its contents tell us which fields changed. |
| [Automerge conflicts](https://automerge.org/docs/reference/documents/conflicts/) | Preserve competing edits for explicit resolution. A clock or network delay cannot decide which copy is correct. |
| [Google Docs write control](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate#writecontrol) | Require the exact reviewed revision at commit time, even after a successful local merge. |
| [Ink & Switch on local-first software](https://www.inkandswitch.com/essay/local-first/) | Keep the editing loop local. Network availability affects handoff. Authentication, uncached media and a fresh page load can still require a connection. |

The team needs asynchronous handoff and short pieces of copy. Three JSON snapshots cover that case without a continuous connection, operation log, new database or synchronization dependency. Consider a per-text collaborative document only if people regularly need to write inside the same paragraph simultaneously. Keep project revision checks even then.

## Ownership and costs

| Boundary | Stored data and work |
| --- | --- |
| Application repository | Editor, renderer, validation and server endpoints. No team projects or credentials. |
| Private content repository | Per-project source JSON, catalog, content-addressed media and published snapshots. The server checks membership and project revision. An unrelated branch update can be retried against a fresh repository state. |
| Member browser | IndexedDB holds a draft, small picker row, workspace pointer and one baseline per pending shared project. Browser files are indexed by content hash. The baseline contains references only. |
| Authentication | Firebase handles sign-in. The existing application session authorizes subsequent API requests. |

1. Opening a clean project retains its normalized starting JSON in memory. The first dirty autosave stores that baseline and revision alongside the draft in one local transaction. Subsequent autosaves check the small picker row and update the draft. They never rewrite that baseline or send an editing event to the server.
2. Focus and the project picker reuse the catalog for 30 seconds. Manual checks bypass freshness. There is no timer polling. A rejected save refreshes the catalog. Neither path replaces the open draft.
3. **Review changes** reads the exact local baseline, fetches the latest project once and computes the result in the browser. Missing or mismatched baselines stop review. Cancel leaves both versions alone.
4. **Apply to draft** validates the result. A single transaction checks the draft again, keeps a recovered copy for conflicting edits, updates the draft and sets the reviewed version as its next baseline. A failed transaction rolls back. A second tab with competing edits can save a separate copy. Client timestamps are local change guards only.
5. **Save to Shared** uses the existing revision-checked API. It shares the entire compact JSON document and only missing media bytes. A successful clean save removes the baseline. Edits made during upload stay dirty against the acknowledged version.

## Merge rules

- Equal values converge. A field changed on only one side takes that change. Different changes to the same value require a choice. Project timestamps never choose a winner.
- Slides and artwork have stable IDs. Deleting an unchanged item removes it. Editing an item the other person deleted requires a choice. Order compares IDs present in all three versions. Competing orders require a choice. Both sides’ inserted runs survive, anchored before the next surviving item, Shared first in a common gap. Order choices use the original numbering.
- Reuse matching file hashes. Merge independent edits to slots with unchanged unique material IDs. Sequences can collect distinct append-only additions. Replacements, repeated assets and reordered lists are compared as a unit when both people changed them. Declined local uploads survive in the backup and are excluded from the combined manifest if unused.
- Text layers without stable IDs, text cards with indexed styles, canvas size, focal points and backdrops are indivisible when both sides edit them. This avoids transferring a treatment to the wrong word or image.
- Reject invalid combinations, including an empty post or more than 100 slides. No silent trimming. A member can keep a copy, open the latest version and reconcile manually.

## Verification

Run `npm test` for deterministic merge and validation cases. With the app running, `npm run test:team` uses isolated browser contexts and intercepted storage calls. It checks stale writes, first-edit baseline cost, missing baselines, cancellation, rollback, a third write, reload, recovery and competing tabs. `npm run test:resources` checks the large project and picker. The browser suites also accept `STUDIO_TEST_URL` to exercise a deployed build without writing to production.
