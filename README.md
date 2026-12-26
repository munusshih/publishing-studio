# Publishing Studio

A small Astro and Svelte publishing studio for a cooperative. Focused components handle editing; plain CSS handles styling. Handcrafted layouts consume shared content, without a template engine or custom Vite setup.

## Run

Use Node 24 for development and deployment.

```sh
npm install
npm run dev
```

Open the URL printed by Astro. The development server refreshes the browser as files change.

## Product scope

The [original project brief](docs/project-brief.md) is saved verbatim. [Requirements and implementation status](docs/requirements.md) records the original scope, the user's subsequent decisions and the remaining work. Astro, plain JavaScript, focused components and a minimal interface with progressive disclosure are confirmed choices. Simplifying the interface does not remove the requested cooperative publishing functionality.

## Current working increment

Sign in with an active CoAssembly Google account. The entire workspace requires authentication. Open a shared publication, edit its ordered carousel, edit text directly, customize the project theme or an individual slide’s appearance, and drag artwork from the library, save with revision checking, and export individual feed JPEGs or an ordered carousel ZIP. Publishing records a snapshot of the exact preserved export; later source edits do not alter it.

The project name opens the project picker. Use **Import** there to open a local Studio project ZIP as a new draft. Choose a slide, then change Layout, Animation and Materials. Upload stills, GIFs or short videos, or open **Website** and choose **Preview website** to record a public site. The local recorder requires Chrome and FFmpeg with libx264. [Setup and limits](docs/setup.md) covers recording and storage.

The first shared example is a five-slide CoAssembly feed series, adapted from the existing introduction and worker-owner pages and using the website's existing illustrations. Stories are deferred by the latest user instruction. Smooth and stepped media playback and silent H.264 downloads are available in Chrome. The [hosted workspace](https://social.coassembly.work) requires an active Protocol member account.

## Social on a Mac

The Mac launcher and the signed-in team workspace use the same Svelte editor, layout library and rendering functions. The project picker identifies the active storage location. **This Mac** saves directly to a local folder. **Shared** requires membership and an explicit team save. Switching locations never publishes or transfers private documents. See [local setup and recovery](docs/desktop.md).

Choose a slide and open **Layout** to see your materials in each composition. Select a thumbnail to play a full preview, then apply it or cancel. Click a photo on the canvas to open its material controls. Drag to adjust the crop or Shift-drag vertically to zoom. The two panel buttons toggle the sidebars. A backslash toggles both.

## Two repositories

- [Public application](https://github.com/munusshih/publishing-studio)
- [Private content](https://github.com/munusshih/publishing-studio-content)

The app now reads/writes the private repository through an authenticated server endpoint. Local development uses a server-only GitHub CLI bridge. Deployment uses a scoped GitHub App. [Setup and verification limits](docs/setup.md) explains both and the reuse of Protocol's membership-only authentication service.

## Components and libraries

Astro owns setup and server routes. `src/components/workspace/` contains focused Svelte components for sign-in, content editing, carousel preview and connected workspace state. `src/lib/` contains shared publication data, native image optimization, draft recovery, preview and export functions. `src/templates/` contains handcrafted rendering functions and CSS. `server/` contains membership verification, session handling and GitHub operations. Application CSS stays separate from template CSS. The left panel contains actual slide thumbnails and the asset library; the center is the slide; the right inspector controls appearance for the selected slide or whole series, or the selected artwork. A project keeps one template and can use different media arrangements on each slide. The canvas transport provides navigation and the project bar shows save status. There is no caption form or duplicated text inspector.

Protocol's existing SVG library is housed in `public/library/protocol/` with its source manifest and named registry. Artwork can be moved, uniformly scaled, rotated and deleted. SVG paths are not edited.

Firebase Auth handles the Google popup, jose signs sessions and GitHub App JWTs, html-to-image captures controlled templates, and fflate packages carousel downloads. Interact.js handles artwork manipulation, and DOMPurify sanitizes SVGs. Rendering, Firebase and packaging are loaded only where used. [Interface research](docs/interface-research.md) records the patterns adopted from Canva, Buffer and Adobe Express.

## Verify

```sh
npm test
npm run build
# With the dev server running and Google Chrome installed:
npm run test:browser
```

Browser tests exercise content preservation, local draft recovery, native image optimization, JPEG dimensions and mobile overflow. Export uses lazy-loaded html-to-image for our controlled HTML/CSS templates. See [export validation](docs/export-validation.md) for tested limits.
