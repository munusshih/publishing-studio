# Current implementation and required architecture

The [original brief](project-brief.md) defines the required initial working version, not merely a long-term vision. The current code implements only a local static editor. The user confirmed Astro, plain JavaScript, focused components, minimal visuals and progressive disclosure. Those choices do not reduce the functional requirements. See the [requirements audit](requirements.md) for gaps and completion criteria.

## Framework choice

Astro handles project setup and build tooling. There is no custom Vite configuration and no Svelte or other browser UI framework. Five Astro components own small, named pieces of markup. A plain browser module connects controls to the publication, preview and draft storage. The application has only Astro and a lazy-loaded HTML capture library as runtime dependencies.

## Publication data

`src/lib/publication.js` defines a shared, versioned content object: ID, title, headline, body, credits, caption, accessibility text, assets, ordered slides, selected template and limited visual settings. The first UI edits one slide. Template-specific settings are remembered separately, while all text and media remain shared. The full object lives in IndexedDB; image blobs are separate entries addressed by SHA-256. Optimized images are not recompressed on subsequent editing or export.

## Handcrafted designs

Each template has `render.js` and `style.css` in its own folder. An explicit array in `src/templates/index.js` imports the chosen template on demand.

```js
export async function mount(container, {
  content, slide, format, settings, resolveAsset
}) {
  // Build this design's ordinary DOM nodes and append them to container.
  // Use textContent for publication text, never executable HTML.
  return {
    renderAt(time) {}, // Static templates need no implementation.
    destroy() {}       // Remove nodes and release owned resources.
  };
}
```

Feed is 1080 by 1350; story is 1080 by 1920. Each design adapts its composition to the format. The preview scales the full-size composition; export mounts the same template at output resolution. Type uses HTML/CSS. Image uses an optimized image with fit and focal point settings.

## Protocol authentication investigation

Inspected `task-coassembly/src/app/login/LoginClient.js`, `src/lib/firebaseSession.mjs`, `src/authAccess.js`, and `src/app/api/auth/session/route.js`. Protocol uses Firebase Google popup sign-in, Firebase token verification, Firestore membership queries, and signed HTTP-only cookies. Directly reusing its membership verifier would couple this studio to its members collection. The proposed independent increment is Google identity verification plus an organization-owned email allowlist and signed server session. This is a proposal, not implemented authentication. No Protocol data or credentials were copied.

## Required initial-version work

The current local draft and JPEG pipeline are a partial foundation. Shared Google-authenticated access, Git-backed storage with revision checks, carousel editing, automatic feed/story sets, animated HTML/CSS and p5 templates, video processing/export, packages and immutable publishing snapshots all remain requirements for the initial working version.

The animation/export feasibility test must happen early, rather than after the product is otherwise complete. Test explicit CSS animation times, deterministic p5 seed/time control and actual H.264 MP4 output before claiming support. Native capability checks and documented browser limits are required.

Keep components and modules focused as the remaining workflow is connected. A simple common template convention can accommodate HTML/CSS, SVG, Canvas or p5; do not replace it with a template engine or force every design into one technology. Keep organization configuration separate from application logic. The auth/storage bridge must remain a minimal serverless API; IndexedDB is recoverable draft storage, not the shared source of truth.

No Instagram API integration, multi-tenancy, approval workflow or generic layout engine.
