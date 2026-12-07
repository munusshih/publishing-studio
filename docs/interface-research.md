# Editor interaction research

Reviewed December 6, 2026. This is a review of first-party product documentation, not a usability study or an account-based walkthrough.

## Patterns worth keeping

| Source observation | Application here |
| --- | --- |
| Canva's [page views](https://www.canva.com/help/page-view-settings/) offer a single-page focus and thumbnail navigation across pages. | One large selected-slide preview with a persistent numbered strip. Selecting a slide updates its content fields and position together. |
| Canva's [page management](https://www.canva.com/help/manage-pages/) supports add, duplicate, delete and reorder, including arrow controls. | Add is visible; duplicate, remove and move are grouped in Slide options. Keyboard arrows navigate the strip; moving slides does not require dragging. |
| Buffer's [preview improvements](https://buffer.com/resources/cx-week/) emphasize reviewing every carousel image and keyboard navigation before publishing. | Keep the actual template output visible while editing; let members inspect every slide. Use the same rendering code for preview and download. |
| Adobe Express describes [turning multi-page files into carousels and reordering media](https://www.adobe.com/express/learn/blog/content-scheduler). | A single publication owns an ordered set of slides and individually chosen slide designs consuming one shared schema. Caption and publishing state belong to the publication. |

The following are our design decisions inferred from those patterns and this cooperative's brief: keep slide content local to the selected slide; put shared caption in More; show one shared save status; separate downloading an export from recording that export as manually published; retain the original media and source revision in immutable history. Authentication gates the whole workspace. Changes are recoverable locally and become shared only after Save.

## Scope

Stories are deferred by the user's latest instruction. These patterns inform the feed carousel now; they do not add story controls, a video timeline, arbitrary design layers, scheduling or analytics. A restrained interface can still support the full requested workflow through contextual controls.

## CoAssembly example

Five feed slides adapt `coassembly.work/src/pages/index.mdx` and the worker-owner definition in `coassembly.work/src/pages/worker-owners.mdx`. Existing `mor.png`, `tzu.png` and `munus.png` illustrations were copied from that site's `public/illustration/` folder. These are existing user-workspace assets, not generated images. The copy is an editorial adaptation, not a claim that these slides have already been published to Instagram.

## User-directed refinement

After this research the user requested an Adobe-like artwork interaction within the restrained slide editor: independent templates per slide, direct text editing, a left slides/library panel, a center canvas and a right inspector. Protocol's existing SVG collection is imported with the original `sources.json` manifest. Interact.js supplies drag/resize behavior; uniform scale avoids distortion. This is an explicit departure from the original carousel-level template rule and fixed-artwork composition, rather than a pattern inferred from the reference products.

## Latest whole-workspace audit and correction

Captured the actual editor in the user's Zen browser on December 6, 2026: complete workspace, artwork library, selection and export states. The audit found duplicated text forms, competing insertion/navigation actions, redundant Delete controls and a permanent publishing panel consuming canvas space. The revised editor uses actual rendered thumbnails with page numbers, a canvas insertion toolbar, direct text editing, selected-object controls and a focused export dialog. Native image insertion opens the file chooser, Escape closes the dialog and returns focus, and selected artwork shows an on-canvas Delete control. The original browser screenshots stay local in test-results/audit because they include the user's browser chrome.

The latest user decision then removed template switching during editing. Projects use one layout with scoped typography/color/background/theme changes. No caption form or More sections. [Figma's editor areas](https://help.figma.com/hc/en-us/articles/15297425105303-Explore-design-files) and [Illustrator's contextual properties](https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/properties-panel-overview.html) informed the separation of document, insertion, navigation and selection controls. These sources support the patterns, not a claim that this is a clone of either product.

## Final user decision

The user then chose a single consistent layout per project, with explicit per-slide/whole-series theme, typography and background controls. Template switching during editing is removed. This is the current model and supersedes the earlier per-slide template experiment described above. The whole Zen workspace was captured again after these changes; accepted captures and audit notes are local in test-results/audit.
