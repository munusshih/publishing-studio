# Product requirements and implementation status

The [original brief](project-brief.md) is preserved verbatim and defines the product scope. This document records subsequent user decisions and the actual implementation status. A small prototype does not fulfill the original initial-version requirements.

## Confirmed changes to the original brief

- Use Astro for project setup and page structure.
- Latest decision: keep Astro and use Svelte for the interconnected interactive workspace, with focused JavaScript modules and plain CSS. Libraries are welcome for concrete needs. No custom Vite setup.
- Use focused, understandable components that are easy to update.
- Keep the visual interface minimal. Use progressive disclosure to reveal optional and context-specific controls.
- Keep the local preview running and refreshing while iterating.
- Create and push a public application repository and a private content repository.
- Never use AI-generated images. Do not use the middle dot as a separator.

These decisions change the implementation approach and interface. They do not cancel Google authentication, shared storage, carousel editing, animated templates, video export, or publishing history. A minimal setup still has to deliver the requested cooperative publishing workflow.

## Current design decisions

Latest instruction: each project uses a consistent layout; members do not switch templates during editing. They edit text directly and customize font, size, weight, alignment, text color, background or theme, for one slide or the whole series. This supersedes the earlier per-slide-template experiment. Shared content and existing source history remain preserved.

There is no duplicated text inspector, caption editor or More panel. Actual thumbnails and the searchable library are on the left; direct editing is central; contextual appearance/artwork controls are on the right. Document actions belong at the top, insertion in the canvas toolbar, navigation/status at the bottom, and export/history in a focused dialog. Artwork can be inserted, moved, proportionally scaled, rotated and deleted on canvas; path editing is not required. The existing Protocol SVG library retains its source manifest.

Schema 3 resolves global defaults and explicit per-slide appearance. Whole-series theme updates clear conflicting font/color overrides; new slides start empty. Old content and artwork survive migration. Legacy slide-template IDs may remain in old data but do not control the current renderer. Original published files and snapshots remain independent of these changes.

## Latest requested increment

The user has deferred stories and prioritized authentication, shared Git storage, carousel editing and immutable publishing snapshots, plus a CoAssembly feed series. The entire workspace requires sign-in. These latest decisions supersede the earlier framework choice and sequencing below. Original requirements remain preserved in the verbatim brief.

Implemented in this increment: Firebase Google popup and server membership verification; signed studio session; authenticated library/editor; actual private-repository reads/writes with source-revision checks and non-force commits; member-scoped recovery; add/duplicate/remove/reorder slides; five-slide CoAssembly series using existing website content/illustrations; individual feed JPEG and caption/carousel ZIP; append-only exact export records and manual-publishing snapshots/history. Svelte keeps state connected inside Astro.

Verified: mocked membership allow/deny paths, actual private-repository integration using a signed fixture session, static feed rendering and carousel behavior. Human Google sign-in and a deployed scoped GitHub App still require real configuration/browser verification. Local GitHub access uses a server-only CLI development bridge. See [setup](setup.md) and [interface research](interface-research.md).

The historical audit below describes the previous local-only commit; it is retained as the baseline, not the current implementation status. Stories, motion/p5/video, complete media tooling and production deployment remain unfinished.

## Product intent

A small cooperative can collectively create, edit, export, manually publish and archive social publications. Members sign in with Google and do not need Git or GitHub accounts. Git is the source of truth. Structured content is standardized, templates are handcrafted in code, and user customization is deliberately limited. Changing a template changes presentation while preserving all content. No AI dependencies, conventional database, generic template engine or freeform design editor.

## Previous-prototype requirements audit (before this increment)

Status is based on the current source code and existing tests, rather than the intended architecture. “Partial” means the implementation covers only part of the requirement.

| Original section | Required behavior | Current status and gap |
| --- | --- | --- |
| 1. Philosophy | Small, client-first, open-source cooperative publishing studio | Partial: small local editor exists; collective publishing workflow does not. |
| 2. Code quality | Readable components, native APIs, minimal dependencies and explicit data flow | Established foundation: Astro components, plain JavaScript/CSS, native Canvas/IndexedDB and lazy HTML capture. Continue these constraints as functionality is added. |
| 3. Authentication | Inspect Protocol, verify Google identities and authorized membership, equal access without GitHub accounts | Partial: Protocol inspected and findings recorded. No implemented sign-in, membership authorization or session handling. Independent allowlist approach is a proposal, not a completed reuse decision. |
| 4. Shared content | Common schema for title, headline, subtitle, body, credits, images/videos, slides, caption, accessibility, settings and history | Partial: shared in-memory/IndexedDB object exists. Subtitle, video metadata, schema validation/migration and revision/history integration remain incomplete. Title exists in data but is not editable. |
| 5. Handcrafted templates | Explicit small registry; HTML/CSS and creative-code templates kept easy to modify | Partial: static Type and image-only templates exist in separate folders. Animated CSS and p5 templates are missing. |
| 6. Limited customization | Curated palette/font/background/size/crop and appropriate motion controls | Partial: two palettes, system fonts, image fit and focal points. Background override, bounded size control and motion settings remain incomplete. Expose controls contextually. |
| 7. Template switching | Immediately preserve content, media, slide order, captions, accessibility and compatible settings | Implemented for the two static designs. Unit/browser checks cover preservation and returning to saved design settings. Motion/video and full-carousel behavior remain unverified. |
| 8. Carousels/stories | Add, remove, duplicate and reorder slides; one design per carousel; automatic story output for each feed slide | Partial: schema contains a slides array, but UI and export hard-code `slides[0]`. Feed/story dimensions and static adaptation work for one slide. No carousel controls or automatic complete story set. |
| 9. Imported designs | Image/video-only template using the same caption, carousel, export and archive flow | Partial: image upload, fit, focal point and feed/story rendering. Video import and the collective export/archive workflow are missing. |
| 10. Rendering/animation | Static HTML/CSS, CSS motion, SVG/Canvas/p5, deterministic time/seed, preview/seek, JPEG/poster and H.264 MP4 | Partial: static HTML/CSS preview and JPEG export work in local Chrome. `renderAt` is a no-op in both current templates. No animated CSS/p5 implementation, playback/seeking, poster selection, encoder or MP4 test. This is required early technical work. |
| 11. Media processing | Batch images, resize/compress/convert, video processing, thumbnails, crop, metadata removal, quality/size controls and practical deduplication | Partial: one-image upload, native resize/JPEG conversion, metadata removal, focal point and content-hash storage. No batch UI, video processing, thumbnails, quality setting or size preview. Repeated uploads are optimized again; there is no source-level deduplication. |
| 12. Git storage | Public app/private content repos, stable IDs, source/media separation, atomic saves, on-demand reads, revision conflicts, local recovery | Partial: both repos exist and are pushed; stable IDs and IndexedDB recovery exist. App never reads/writes the content repo. No atomic shared saves, on-demand private media loading or revision-conflict checks. Local storage is draft recovery, not the shared source of truth. |
| 13. Minimal backend | Serverless identity/membership verification and secure scoped GitHub App access | Missing. No backend endpoint, deployed credential management or configured Google/GitHub integration. Never place credentials in client code. |
| 14. Interface | Library, editor, published archive and account; minimal semantic UI with progressive disclosure | Partial: minimal single editor exists. Library, archive and account are missing. Add these with minimal navigation and context-specific controls. |
| 15. Publishing/archive | Individual downloads, full carousel/story/packages; mark exact exported revision published; immutable media/caption/date/template/source/member snapshot | Partial: one current-format JPEG download. Packages, full sets, publish action and immutable archive are missing. Editable sources must not overwrite history. |
| 16. Distribution | Fork/self-host; org auth/member/repo configuration; tokens/templates; setup and HTML/CSS/p5 authoring docs | Partial: public MIT repository, Astro build, CI and basic component docs. No complete deployment/configuration example, auth/storage setup or working p5 integration guide. |
| 17. Initial implementation | All listed initial-version features and an early actual animation/export feasibility test | Incomplete. Static JPEG checks are not evidence for animation or MP4 support. Most cooperative-workflow requirements remain unfinished. |

## Implementation order without reducing scope

1. Test the risky export path early: deterministic animated CSS and seeded p5 at explicit times, JPEG/poster capture, short silent H.264 MP4 at feed/story dimensions. Record decoded output dimensions, timing and visible-content checks, actual browser support and failure behavior. Do not build a video editor or generic rendering engine.
2. Complete shared content and ordered slide operations. All four handcrafted templates consume the same data and adapt feed/story composition. Switching must preserve every slide and all content.
3. Implement authorized Google access and the minimal serverless GitHub App bridge. Connect the existing private repo. Test atomic source/asset saves, individual loading, expired sessions and concurrent revision rejection. Keep local recovery and keep Git invisible.
4. Connect the library/editor/account/archival workflow, image/video optimization, complete feed/story packages and exact exported-revision publishing snapshots. Preserve immutable history after later edits.
5. Finish deployment, organization configuration, template authoring and export-limit documentation. Verify the complete member workflow with the actual configured services before calling the initial version complete.

Work may be delivered incrementally. A step is not complete merely because a UI control or a proposed interface exists. Keep the current interface restrained and reveal the additional workflow when needed.

## Completion evidence

The initial working version is complete only when an authorized Google member can open the shared library, create and save a carousel, reopen it on another session, switch among the required static/motion/import workflows as later scoped without losing content, receive both feed and story outputs, export the actual supported JPEG/MP4 packages, mark an exact export as published, and retrieve its unchanged snapshot after editing the source. A competing save must fail explicitly while preserving the local draft. Another organization must be able to configure and deploy its own instance from the documented setup.

Instagram API publishing/import, roles/approval workflows, real-time collaboration, multi-tenancy, a template marketplace/builder and general design/video editing remain excluded. The original brief explicitly defers Instagram integration; it does not defer the core initial-version requirements above.
