# Export validation

The feed media renderer draws the same 1080 × 1350 canvas in preview and export. Smooth H.264 export uses 30 fps. Other playback modes use 24 fps. Website captures use 30 fps. Stepped motion holds each sampled image for several frames and fits the clip into the slide duration. Uploaded GIFs and videos are converted to silent clips of up to 12 seconds. PNG can save the selected frame. The browser suite downloads real MP4 and PNG files with mock storage, and the mixed ten-slide test also decoded the resulting files. Use current desktop Chrome with WebCodecs. Video size depends on the imagery.

## Earlier static export checks

Feed carousel JPEG exports and a ZIP containing ordered slides, source, accessibility text and the preserved export manifest are implemented. The complete package is tied to the saved Git revision before it can be marked manually published. Stories are currently deferred. The CoAssembly example exports five feed images at 1080 by 1350. The original static proof below remains historical evidence. The latest editor uses one consistent project layout with scoped appearance settings, and no caption form.

The first increment exports JPEGs from the same handcrafted HTML/CSS compositions used in preview. Images are decoded, resized to at most 2160 pixels on the long edge, flattened on white and re-encoded as JPEG by native Canvas before draft storage. Original metadata is discarded.

The browser test checks real feed/story downloads at 1080 by 1350 and 1080 by 1920, template switching without content loss, a 3000-pixel image resized to 2160 pixels, IndexedDB recovery and mobile overflow. Run `npm run test:browser` with the dev server running. Verified on December 6, 2026 in local headless Google Chrome: feed JPEG 1080 by 1350 (29,315 bytes), story JPEG 1080 by 1920 (33,386 bytes). The browser checks for draft recovery, content preservation, image optimization, imported-image download and mobile overflow all passed.

Use simple layout, system fonts and locally stored images. html-to-image uses SVG foreignObject; it is not a general browser screenshot engine. Remote fonts, cross-origin assets, filters, blend modes, external embeds and unrestricted user HTML are outside this prototype. Review long text in both formats; no auto-fit or hidden text-rewriting engine is implemented.

Only Chromium is covered by the initial automated check. Safari and Firefox need actual export checks before they are claimed as supported. Animated CSS and p5 export are still unverified. The original brief's animation spike remains required before those features are added.

Sources: [html-to-image](https://github.com/bubkoo/html-to-image), [Astro components](https://docs.astro.build/en/basics/astro-components/), [WebCodecs capability checks](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/isConfigSupported_static).
