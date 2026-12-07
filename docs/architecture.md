# A minimal first increment

The initial brief describes the long-term product. The current increment was reduced after review: Astro, plain JavaScript, a single editor, progressive disclosure and two static designs. Build and test this small piece before adding shared storage or animation.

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

## Later increments

1. Google sign-in and the minimal GitHub App API, with real revision-conflict tests. One save commits source and related optimized assets together.
2. A small library and ordered carousel controls, then full packages and immutable manually published snapshots.
3. Early measured animation export spike before adding animated HTML/CSS or p5 templates. Explicit render time, actual H.264 support probes and honest fallback behavior are required.

No Instagram integration, multi-tenancy, approval workflow or generic layout engine.
