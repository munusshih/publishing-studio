# Development principles

Keep this small, readable and maintainable for a small cooperative.

## Scope and source of truth

- Read `docs/project-brief.md` and `docs/requirements.md` before changing architecture, scope or completion claims. The former preserves the user's original brief verbatim; the latter records later decisions and actual gaps.
- Minimal visuals and progressive disclosure change how functionality is presented. They do not authorize removing required functionality.
- Use Astro for setup/routes and Svelte for the interconnected member workspace, as subsequently requested by the user. Keep focused components, pure JavaScript data/render/storage modules and plain CSS.
- Google authorization, Git-backed shared storage/revision checks, library/editor/archive/account, carousels, automatic stories, all four template types, media processing, JPEG/MP4 export and immutable manual-publication snapshots are required initial-version features. They are not speculative future additions.
- Investigate and test deterministic CSS/p5 animation export and H.264 MP4 early. Static JPEG tests do not satisfy this requirement.
- The entire library/editor requires sign-in. Git is the shared source of truth and IndexedDB is member-scoped draft recovery. Never introduce an anonymous editing fallback or test-login endpoint.
- Explicitly deferred: Instagram API integration and historical importing. Continue to exclude generic design/video editors, template engines, marketplaces, multi-tenancy and complex roles/workflows.
- Record new user decisions and implementation evidence in `docs/requirements.md`. Do not silently reduce the scope or rewrite the preserved original brief.

## Implementation conventions

- Use Svelte workspace components inside Astro, focused JavaScript modules for data/storage/rendering, and plain CSS.
- Keep components focused and easy to locate. Avoid large catch-all components and unnecessary wrapper layers.
- Start with the smallest useful screen. Reveal optional fields progressively. Avoid promotional copy, decorative UI, and exposing every feature at once.
- Prefer native browser APIs. Add dependencies only for a concrete working requirement.
- Do not add frameworks, template engines, plugin SDKs, databases or speculative features.
- Keep shared publication content separate from handcrafted visual templates.
- Switching designs must preserve text, media, captions, accessibility descriptions and slide order.
- Keep design customization intentionally limited.
- Keep Git operations invisible to ordinary members. Never expose private credentials in browser code.
- Published snapshots must be immutable and independent of editable source. Archival is required for the initial working version.
- Load specialized rendering or encoding libraries only when used.
- Test actual preview and export behavior. Document browser limitations honestly.
- Maintain the current preview link while iterating when requested.
- Update documentation when architectural conventions change.
- Never use AI-generated images. Use provided images, actual screenshots or existing online images.
- Do not use the middle dot as a separator.

## Latest implementation priority

The user has deferred stories. Prioritize Google membership authentication, shared Git storage, carousel editing and immutable manual publishing snapshots, with a usable CoAssembly feed series. Libraries are welcome when they solve real problems. Keep auth-required UI interconnected through Svelte rather than manual DOM controllers. See docs/setup.md for live-service configuration and remaining verification limits.

## Current project and artwork model

The latest user decision is authoritative: each project uses a consistent handcrafted layout. Do not expose template switching during editing. The right inspector controls typeface, text size/weight/alignment, text color, background and theme, with explicit selected-slide/whole-series scope. Series theme changes clear conflicting overrides. Edit text directly on the slide. New slides start empty. Do not duplicate text in side fields or add caption/More panels.

The left panel owns actual rendered thumbnails and the searchable artwork library. Insertion belongs in the canvas toolbar; new-slide insertion belongs after the slide list. The top bar owns the document/save/export. The bottom bar owns navigation/status. Export and history use focused dialogs. Reuse meaningful Svelte components and established libraries instead of ad hoc controllers.

Images and SVGs are editable objects, sourced from the existing Protocol/CoAssembly library or member uploads. Members can move, uniformly scale, rotate and delete artwork. Delete belongs on the selected object. No vector path/anchor editor. Preserve source attribution, stable artwork IDs, transforms and appearance in source/export snapshots. Never export selection chrome.

UI regression uses mocked API storage, not real publication writes. Real Git checks use clearly named fixture documents. Do not delete the member's active source or discard unsaved work. Draft recovery is scoped by member and publication.
