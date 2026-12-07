# Publishing Studio

A small Astro app for handcrafted publication designs. Plain JavaScript handles editing; plain CSS handles styling. No UI framework, custom Vite setup, or template engine.

## Run

Requires Node 22.12 or newer.

```sh
npm install
npm run dev
```

Open the URL printed by Astro. The development server refreshes the browser as files change.

## First prototype

One editor, one preview, two handcrafted designs: Type and Image. Write a headline, choose feed or story, and download a JPEG. Optional body, caption, accessibility text and credits are behind More. Image crop controls appear with the image design. The current draft and optimized images are saved in IndexedDB on this device. Switching designs keeps content intact.

This is a local prototype, not a connected shared workspace. Google sign-in, Git-backed saving, the library, carousels, animation/video export and immutable publishing history are later increments from the original brief. They are deliberately not presented as working features.

## Two repositories

- Public application: https://github.com/munusshih/publishing-studio
- Private content: https://github.com/munusshih/publishing-studio-content

The private content repository is initialized separately. This prototype does not yet read or write it. Future shared saving will go through a minimal serverless API and a scoped GitHub App; private credentials must never enter the browser. Ordinary members will use Google accounts rather than GitHub accounts.

## Components

- `src/layouts/Studio.astro`: document, header and export action.
- `src/components/Editor.astro`: content and progressive disclosure.
- `src/components/ContentFields.astro`: shared text fields.
- `src/components/Preview.astro`: format selector and preview surface.
- `src/components/ExportPanel.astro`: download action.
- `src/scripts/studio.js`: explicit connections between controls, data, preview and draft recovery.
- `src/lib/`: focused functions for publication data, draft storage, media, preview and export.
- `src/templates/<name>/`: each handcrafted rendering function and stylesheet.
- `src/styles/`: application tokens and layout, separate from template CSS.

Templates receive the same content, slide, format and settings, plus an asset resolver. They mount their own HTML and return `renderAt(time)` and `destroy()`. The two initial templates are static; `renderAt` is a no-op. See [architecture](docs/architecture.md) for the small interface and next steps.

## Verify

```sh
npm test
npm run build
# With the dev server running and Google Chrome installed:
npm run test:browser
```

Browser tests exercise content preservation, local draft recovery, native image optimization, JPEG dimensions and mobile overflow. Export uses lazy-loaded html-to-image for our controlled HTML/CSS templates. See [export validation](docs/export-validation.md) for tested limits.
