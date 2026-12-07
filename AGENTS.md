# Development principles

Keep this small, readable and maintainable for a small cooperative.

- Use Astro components for page structure, plain JavaScript modules for behavior, and plain CSS for styling.
- Keep components focused and easy to locate. Avoid large catch-all components and unnecessary wrapper layers.
- Start with the smallest useful screen. Reveal optional fields progressively. Avoid promotional copy, decorative UI, and exposing every feature at once.
- Prefer native browser APIs. Add dependencies only for a concrete working requirement.
- Do not add frameworks, template engines, plugin SDKs, databases or speculative features.
- Keep shared publication content separate from handcrafted visual templates.
- Switching designs must preserve text, media, captions, accessibility descriptions and slide order.
- Keep design customization intentionally limited.
- Keep Git operations invisible to ordinary members. Never expose private credentials in browser code.
- Published snapshots must be independent of editable source when archival is implemented.
- Load specialized rendering or encoding libraries only when used.
- Test actual preview and export behavior. Document browser limitations honestly.
- Maintain the current preview link while iterating when requested.
- Update documentation when architectural conventions change.
- Never use AI-generated images. Use provided images, actual screenshots or existing online images.
- Do not use the middle dot as a separator.
