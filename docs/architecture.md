# Current implementation and required architecture

The [original brief](project-brief.md) defines the required initial working version, not merely a long-term vision. The current code implements the authentication/shared-feed-carousel/snapshot increment. The latest user decisions retain Astro and adopt Svelte for connected UI components, with minimal visuals and progressive disclosure. Those choices do not reduce the functional requirements. See the [requirements audit](requirements.md) for gaps and completion criteria.

## Framework choice

Astro owns project setup, the page shell and authenticated server endpoint. The user subsequently requested a UI framework for the connected workspace; Svelte now owns sign-in, library selection, content fields, preview selection and publishing state in focused components under `src/components/workspace/`. Plain JavaScript modules retain the shared data, template renderers, image processing, drafts and export. Plain CSS keeps appearance easy to change. Firebase Auth, jose and fflate solve authentication, credential signing and ZIP packaging rather than reimplementing those functions.

The editor is accessible only after a server-verified Google member session. Git is the shared source of truth; IndexedDB stores member-scoped recoverable drafts. See [setup](setup.md) for the server-only local GitHub CLI bridge and production GitHub App configuration.

## Publication data

`src/lib/publication.js` defines a shared, versioned content object: ID, title, headline, body, credits, caption, accessibility text, assets, ordered slides, selected template and limited visual settings. The UI edits an ordered carousel, with add, duplicate, remove and move actions. Template-specific settings are remembered separately, while all text and media remain shared. The full object lives in IndexedDB; image blobs are separate entries addressed by SHA-256. Optimized images are not recompressed on subsequent editing or export.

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

## Protocol authentication reuse

Inspected `task-coassembly/src/app/login/LoginClient.js`, `src/lib/firebaseSession.mjs`, `src/authAccess.js`, and `src/app/api/auth/session/route.js`. Protocol uses Firebase Google popup sign-in, Firebase token verification, Firestore membership queries, and signed HTTP-only cookies. Directly reusing its membership verifier would couple this studio to its members collection. This increment reuses the membership-only verifier with Firebase Google sign-in and a new studio-specific signed session. An independent allowlist was previously proposed but is not the selected implementation. No Protocol data or credentials were copied.

## Required initial-version work

Google membership access, shared Git source/asset saves with revision checks, ordered carousel editing, full feed JPEG/caption packages and immutable exported-revision snapshots are implemented in this increment. Actual private-repository integration is tested with a signed fixture session. Member Google popup sign-in and deployed GitHub App access need human/production verification. Stories are deferred by the latest instruction. Animated HTML/CSS/p5, video processing/export and expanded media tooling remain unfinished.

The animation/export feasibility test must happen early, rather than after the product is otherwise complete. Test explicit CSS animation times, deterministic p5 seed/time control and actual H.264 MP4 output before claiming support. Native capability checks and documented browser limits are required.

Keep components and modules focused as the remaining workflow is connected. A simple common template convention can accommodate HTML/CSS, SVG, Canvas or p5; do not replace it with a template engine or force every design into one technology. Keep organization configuration separate from application logic. The auth/storage bridge must remain a minimal serverless API; IndexedDB is recoverable draft storage, not the shared source of truth.

No Instagram API integration, multi-tenancy, approval workflow or generic layout engine.

## Project themes and editable artwork

The project-level `content.templateId` selects its handcrafted renderer; there is no template picker in the editor. `resolveAppearance` combines project settings and slide overrides. `applyAppearance` applies explicit scoped changes, and `applyTheme` clears conflicting font/color overrides for its scope. Schema 3 migrates earlier data while preserving content and artwork. Legacy template IDs are retained for compatibility but do not choose current layouts.

`slide.artwork` stores library/upload references, stable IDs, translation in 1080px composition coordinates, uniform scale, rotation, opacity and optional SVG color. Preview and export render the same data. Protocol's 32 SVGs and CoAssembly's existing illustrations live in a versioned named registry with attribution; uploaded files live in the private content repo. SVGs are sanitized before inline rendering.

Svelte connects focused components for document/canvas toolbars, thumbnail navigation, asset tiles/library, canvas controls, appearance/artwork inspectors, navigation/status and export dialogs. Interact.js handles drag/scale and Lucide supplies icons. Text nodes edit plain text; independent export mounts never attach selection controls. No duplicated text form, caption form, More sections, vector path editor or generic layout engine.
