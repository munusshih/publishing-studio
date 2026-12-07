# Development principles

Keep this small, readable and maintainable for a small cooperative.

## Scope and source of truth

- Read `docs/project-brief.md` and `docs/requirements.md` before changing architecture, scope or completion claims. The former preserves the user's original brief verbatim; the latter records later decisions and actual gaps.
- Minimal visuals and progressive disclosure change how functionality is presented. They do not authorize removing required functionality.
- Astro and plain JavaScript replace the suggested Svelte/Vite setup. Keep focused components and plain CSS.
- Google authorization, Git-backed shared storage/revision checks, library/editor/archive/account, carousels, automatic stories, all four template types, media processing, JPEG/MP4 export and immutable manual-publication snapshots are required initial-version features. They are not speculative future additions.
- Investigate and test deterministic CSS/p5 animation export and H.264 MP4 early. Static JPEG tests do not satisfy this requirement.
- The current preview is an incomplete local prototype. Never describe it as the completed publishing studio or treat IndexedDB as the shared source of truth.
- Explicitly deferred: Instagram API integration and historical importing. Continue to exclude generic design/video editors, template engines, marketplaces, multi-tenancy and complex roles/workflows.
- Record new user decisions and implementation evidence in `docs/requirements.md`. Do not silently reduce the scope or rewrite the preserved original brief.

## Implementation conventions

- Use Astro components for page structure, plain JavaScript modules for behavior, and plain CSS for styling.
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
