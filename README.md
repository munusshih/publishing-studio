# Publishing Studio

A small Astro app for handcrafted publication designs. Plain JavaScript handles editing; plain CSS handles styling. No UI framework, custom Vite setup, or template engine.

## Run

Requires Node 22.12 or newer.

```sh
npm install
npm run dev
```

Open the URL printed by Astro. The development server refreshes the browser as files change.

## Product scope

The [original project brief](docs/project-brief.md) is saved verbatim. [Requirements and implementation status](docs/requirements.md) records the original scope, the user's subsequent decisions and the remaining work. Astro, plain JavaScript, focused components and a minimal interface with progressive disclosure are confirmed choices. Simplifying the interface does not remove the requested cooperative publishing functionality.

## Current prototype

One editor, one preview, two handcrafted designs: Type and Image. Write a headline, choose feed or story, and download a JPEG. Optional body, caption, accessibility text and credits are behind More. Image crop controls appear with the image design. The current draft and optimized images are saved in IndexedDB on this device. Switching designs keeps content intact.

This is an incomplete local prototype. Google sign-in, Git-backed saving, the library, carousels, animated CSS/p5 templates, video export and immutable publishing history are required for the original initial working version and have not been implemented. They were incorrectly described as later scope. Static JPEG tests do not establish animation or MP4 feasibility. See the requirements audit before extending or evaluating the application.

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
