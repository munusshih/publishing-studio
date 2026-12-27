# Product requirements and implementation status

The [original brief](project-brief.md) is preserved verbatim and defines the product scope. This document records subsequent user decisions and the actual implementation status. A small prototype does not fulfill the original initial-version requirements.

## Asynchronous team editing

- Support [reviewing overlapping edits](collaboration.md) without opening a separate editor. Compare the local draft and current Shared project with their exact common revision. Combine independent object properties and ordering by stable IDs. Ask about competing text, deletion versus editing and incompatible orders. Keep a recovered browser copy when resolving conflicts. Save to Shared remains explicit.
- Store one baseline with the first unsent edit per shared revision. Check the lightweight local draft row before writing so another tab can keep its own version. Applying a review is one guarded IndexedDB transaction. A further team save still requires another review. Legacy drafts without a baseline keep the copy-and-open path.
- The merge tests cover identity, insertions, deletion, independent typography and media changes, declined uploads, validation limits and successive reviews. Browser coverage includes rollback when storage fills, cancellation, a late third write, reload, simultaneous tabs and request counts.

- Let any authorized member start a post, upload materials and hand it to another member for further edits. Share stays beside the save status. Save to Shared keeps Copy link in reach. Projects filters Team and My drafts locally. A shared post with pending edits belongs in both lists, with a label explaining the difference.
- A two-member check with separate signed test sessions and a disposable private content branch exercised two uploads, a link to the current slide, reordering, one additional upload and reopening the latest revision. The second save sent just the new file. No Firebase traffic was observed during these authenticated steps. The Google sign-in popup is outside this test.

- Keep Social in the application repository and editable content in the private repository. Store text and parameters in JSON. Identify files by content hash and check revisions per project. A member's browser draft is personal until Save to Shared or an explicitly shared export.
- Show the last editor for new shared revisions, provide a project link and let members check for updates. Never replace an active draft on focus. Keep a copy & open latest preserves the local edit as its own project. The team source, published snapshots, and personal drafts have separate lifetimes.
- Share the compact catalog across project selection, the media library and window focus for 30 seconds. Refresh projects and Check for updates bypass that freshness window. There is no polling. Use the exact cached revision when available. Keep Firebase limited to sign-in. A draft autosave writes one document plus lightweight metadata and a workspace pointer in one local transaction. Old full workspace records remain readable.
- The two-member browser regression uses 101 project rows, checks requests on startup and cached reload, simulates a stale write, and reopens both the newest team version and the independent recovered draft. Integration checks use an isolated content branch for real saves, media reuse and snapshot preservation.

## Inspector ownership

- **Media** holds materials, recordings, crops, filters, edges and the browser frame switch. Edit frame label opens the corresponding input in Type. The URL stays with the recording.
- **Layout** holds photo compositions, photo placement and lines. Adjust controls geometry, including the corner and bookmark anchors. Motion controls media playback, shot timing, the first move in Corner and the zoom step in Punch. A shortcut opens text-only layouts in Type.
- **Type** holds the layer list, titles, captions, font, color, sizing, position, text effects, automatic labels, ticker band and website labels. Word roll, Split type and Type loop open in Type. Use the current layout name to try another and **Sequence** to adjust rows, spacing, slices, direction, stagger and playback as applicable. A preview keeps its original slide intact until Apply.
- **Backdrop** holds background choices, crop, palettes and background motion. **Export** holds the slide's saved batch format and PNG frame, separate from a single download.
- The control group also determines what Reset can change. Tests cover field ownership, preview and cancellation, text editing, per-slide output, export and reopening. A separate Chrome check used the four panels on all 91 slides of a project copy. Screenshots cover the desktop layout and phone widths. The shared editor uses mocked member storage during regression checks.

### Inspector interaction rules

- Use the same heading and trailing actions for each tool. Keep recurring actions such as Add, Apply to all and Reset beside the content they affect.
- Use a segmented control for short exclusive choices, a preview grid for visual choices, and a list with a selection rail and the shared reorder handle for movable items. Show selection with shape or weight as well as color.
- Use InspectorSection for extra controls that open in place. A right arrow leads to a different tool. Use Ink for editable color values and ValueSlider for numeric adjustments.
- The hosted and Mac builds share the control states and sizing in `src/styles/inspector.css`. Keep only content-specific geometry in each panel. The desktop tests compare computed control styles across tools and exercise the expanded controls.

## Finding and reviewing individual studies

- A complete collection should open as one editable project online. Keep subjects, layout names, fonts, credits, slide order and search. A direct link must open the specified shared study after sign-in and must leave drafts for other projects intact.
- A browser bookmark resolves to the signed-in member's local copy. Mount the export dialog only once the project is available, including after first login and a library retry.
- Browser regression covers a 91-slide collection, reloading a selected study and retaining an unrelated recovered draft. Unit tests cover compressed and uncompressed imports, damaged or missing media, video seeking and access paths through slide 100. The tests use isolated storage and no real publication writes.

- Give each study its own subject and image selection. Keep the existing 81 layout examples and ten reference compositions in their original order. Use a single live coding example. Preserve the previous version and keep all study data, source photos and clips on the Mac.
- For projects over 20 slides, open search from the slide number. Match slide numbers, subjects, layout names, editable text and captions without loading any media. Enter opens the first match. Escape returns to the current slide. Keep the selected thumbnail in view after dismissal or a jump.
- On phones, leave room for the active tool below the stage. Hide the inspector for a larger preview. Show crop and fit before filters and edges. Shade darkens an image for light text and keeps its original colours and alpha channel available.
- A 91-slide rehearsal with credits exceeded the old Shared project limit. Mac and Shared both allow 100 slides and 1,000,000 characters of project data. The per-slide material and individual upload limits are unchanged.
- Verified search, reordering, dismissal, reload and publication size checks in the Mac and unit regressions. Reviewed the editor at widths of 390, 895, 1050 and 1440 pixels. The Mac review movie has 91 labelled chapters of ten seconds each.

## Stationary lettering and shared controls

- Media and Type use the same grip. Drag a row or focus its grip and press Up or Down. Inserting a layer or a card at a new position carries its styling and selects the moved item. Fixed fields and card order stay separate from free layers.
- Select a title, caption, layer, card or automatic label in Type and choose Type motion for that item. Use All cards for shared effects and Sequence for arrangement and playback. Mixed indicates per-card overrides. Resetting layout movement leaves these choices alone. A frozen slide remains frozen.
- Photo posts offer No effect, Reveal in, Reveal out and Reveal in and out. Each opaque mask runs for up to 460 ms without shifting the text. Photo-specific captions follow their material and hold timing. Text-led layers keep expressive options. Ticker titles can scroll independently of image direction.
- Older slides use their saved motion until an individual item overrides it. Each layer keeps its own effect during reordering and editing. PNG exports and still previews keep text visible. A Chrome comparison of the lettering in all 91 private studies matched the previous renderer across 1,001 sampled frames. A separate MP4 check covered independent entrance, hold and exit on a single canvas.
- Media shows short filter names and full tooltips. The four inspector tabs have visible labels. Backdrop shows six gradient and pattern previews beside Solid and Print. Print offers 13 screens and opens a photo picker when the slide has no still.
- Search Open source for 35 bundled Latin styles in 30 families. Keep three concurrent font loads at most. The Mac folder and the hosted build include font-licenses.txt. Project and installed fonts stay available in the picker.
- Verified drag insertion, keyboard focus, font search, export and reload against a disposable Mac workspace. The hosted browser regression also recreates the Word roll sample at three times. Checked 714 frames across 51 private studies for changes to the positions and sizes of repeated lettering.

## Installed font previews and moving examples

- Finding fonts opens the device collection immediately. Keep family names readable and show a sample of each visible style. Hover or use arrow keys to try the face on the canvas. Escape restores the artwork without a save.
- Animate layout samples with the current slide’s artwork while they are visible. Share one animation clock, limit tile draws per frame and stop when the tab is hidden. A hovered or keyboard-focused slide in the rail can play on its own. Respect reduced motion for these previews and leave deliberately frozen artwork still.
- Motion Studies uses the cooperative's own event photographs and artwork in the private Mac project. Keep sources, revisions and review files out of both the code repository and the deployment. Keep project and slide IDs stable.
- Tested the native Mac catalog in Chrome with visible samples, a paused canvas before and after preview, and keyboard cancellation. The disposable desk test also uses a 5,001-entry catalog, checks offscreen font release and checks that the gallery changes frames without pointer input.

## Motion studies, lettering and print

- Keep the user's 91 studies in their existing project with their order, assets and editable text. Keep review labels outside the artwork. Study videos run for ten seconds. Duration and speed stay adjustable.
- Use solid type as the default for moving word cards. Keep explicit stroke choices. Bundled faces use the on-demand font queue. Installed fonts still require a matching local face.
- In Type, give each text item a separate movement choice. On supported layouts a mask clears the previous caption and reveals the next one in place before the cut. Reserve at least half the beat for reading. Angle belongs to the text layer. Hold each pose lets an image sequence advance on cuts. Detail zoom works on individual compositions.
- Media / Filter includes ten additional treatments. Five ink maps use SVG component transfer in the swatches and the same color stops in the canvas renderer. The remaining print and offset effects use pixels. Filters keep the original photo intact.
- Backdrop / Print adds twelve screens alongside halftone. Choose a still, set the ink pair, size and coverage, then optionally loop the plate with drift, zoom or stepped movement. Older prints keep their original stationary dots.
- Checked in Chrome with the Mac project save and reopen test and the hosted editor's mocked storage test. Checked a private review render of 91 ten-second posts at 30 fps, with 91 chapter markers and visible changes in every clip. The production app bundle excludes local projects, installed font files and reference boards.

## Confirmed changes to the original brief

- Use Astro for project setup and page structure.
- Latest decision: keep Astro and use Svelte for the interconnected interactive workspace, with focused JavaScript modules and plain CSS. Libraries are welcome for concrete needs. No custom Vite setup.
- Use focused, understandable components that are easy to update.
- Keep the visual interface minimal. Use progressive disclosure to reveal optional and context-specific controls.
- Keep the local preview running and refreshing while iterating.
- Create and push a public application repository and a private content repository.
- Never use AI-generated images. Do not use the middle dot as a separator.

These decisions change the implementation approach and interface. They do not cancel Google authentication, shared storage, carousel editing, animated templates, video export, or publishing history. A minimal setup still has to deliver the requested cooperative publishing workflow.

## Shared projects and the new editor

The member library and the Mac app now start new projects in the same media editor. The two existing shared introductions have been rebuilt as editable ten-second slides using Filmstrip, Split type, Poster, Horizontal carousel and Word roll. The originals remain in the private content history. The new source retains the project and slide IDs, original copy, accessibility descriptions, credits and artwork. Existing exports and published snapshots stay unchanged. The member website never imports a Mac project automatically.

An unsynced draft from the earlier template can take priority over an updated shared project. When the shared revision replaces the template and the media is available locally, preserve a separate browser draft named **(recovered)** and open the updated shared project. A single IndexedDB transaction keeps the copy and both draft pointers consistent. If the browser cannot save the copy, keep editing the existing draft.

## Reproducing the examples

Every visible piece of editor-generated lettering in the shared introduction should have an ordinary editing path. Click text on the canvas or choose it in **Text**. The same type controls work on fresh slides, including title and photo text, separate layers and text cards. **Fill**, **Outline** and **Both** control letterforms and strokes. **Mixed** preserves the original moving emphasis in Word roll and Type loop. It allows a separate outline color and adapts the stroke to each row until the width is set. Existing projects keep their default appearance without rewriting their saved files.

Choose **All cards** to change a shared property across the sequence or select an individual card for an override. A card keeps its own text, style and offset when reordered. Drag a card to position it, or Shift-drag to move the sequence. Layer and card positions are also available as numeric offsets. **Type** groups counters, totals and arrows under **Labels**. It also holds the ticker band. **Layout** groups progress indicators and line settings under **Line**. Entering a custom label replaces the automatic value until **Automatic** is selected. Browser frames have an independent display label, which can also be blank. Editing the label leaves the recorded URL alone.

Older Together drafts support direct edits to credits, header, footer and page number, with optional per-field treatments in **Appearance** under **Text details**. Automatic numbering follows the sequence until edited. Captured pixels in a photo, recording or illustration remain part of that asset.

The browser regression creates a blank slide, rebuilds example 05 using the regular controls and compares three frames in the same browser. It also checks a colored stroke in a decoded MP4 and saves changes to the example through simulated shared storage. The disposable Mac regression verifies saved overrides, card reorder, labels and reload. Run these against test projects without touching member drafts.

## Composition and motion revisions

New layouts and the shared introduction omit automatic counters, totals, divider lines and white card edges. Use Type → Labels and Layout → Line to restore these marks. Media → Filter previews Original, B&W, Ink, Soft and Warm. The choice stays with a photo slot and can be copied to every photo on that slide without changing the original files. Canvas, 3D textures, thumbnails and exports share the photo renderer.

The second edit of Motion studies keeps 20 favorites, changes the styling on eight studies, revises the movement on 18 and holds 35 at specific editable frames. Layout → Motion → Pattern switches between the 18 revised movements and their previous versions. Still frame stores the source time and motion curve. Automatic export uses PNG for stills. Switching layouts starts the new motion.

Review each selectable layout in the existing local project, one editable ten-second slide per layout, including the styles inside each group. The picker now contains 66 groups with 81 distinct choices. The legacy project text template is separate. Twenty new choices cover five image and type compositions, five paths, five graphic cuts and five moving grids. The Grid group includes the moving variant. Photo edit is the default for new sequences. Cuts and Pan remain available. Reveal uses a rectangular window and Gatefold. The stepped wipe advances across aligned photographs. Drum uses a continuous projected arc with depth testing.

The Mac and Shared editors support up to 100 slides. For longer projects, the slide column shows the layout name and a searchable slide list. Small thumbnails render near the viewport and sample the transition. Navigation keeps the selected slide visible on reload. A short URL continues to require the same Mac session. Keep review media and saved projects outside the code repository and production builds. Use saved versions for the original and reviewed slides.

The Type panel uses one searchable font menu for templates, layers, titles, captions, details and text cards. Search by family or style, expand a family for styles, and filter by project, favorites, recent choices, open-source families or installed fonts. Hover or use arrow keys to preview the active text without editing the project or its history. Enter or click to apply. Escape cancels. Favorites and the last eight selections stay in this browser. The collection filter lasts for the editor session.

The web editor loads bundled Latin fonts as needed. The offline app includes the same fonts and the renderer waits for the chosen faces before measuring type. The families are Archivo Black, Barlow Condensed, DM Sans, Fraunces, IBM Plex Mono, Instrument Serif and Space Grotesk. Their Open Font License files are in `src/fonts`. Glyphs outside a face’s coverage use system fallback.

Installed fonts are optional. The Mac app can list family, style and PostScript names through AppKit on request. The web editor uses the browser's Local Font Access permission where available, including desktop Chrome. Browsers without enumeration still offer curated families and can resolve saved names where permitted. PingFang TC and Songti TC are Mac system choices. Social saves the selected identifier and names only. The device's catalog stays in memory and font files are never uploaded. Other editors need the same installed styles. Preview can use fallback for an unavailable style, with a warning in the font control. Export checks the requested slides and blocks missing styles until installed or replaced.

A font search indexes installed names in batches after opt-in and displays up to 20 rows. Only visible samples that settle for 95 ms request installed faces. Scrolling them away or closing the menu releases temporary registrations while retaining the current trial and project fonts. The renderer limits concurrent font loads to three and gives an unresponsive face 12 seconds. A failed lookup leaves the existing choice intact. If system enumeration exceeds the Mac helper’s time or output limits, the curated menu stays usable.

`tests/studies.test.js` exercises the new layouts in eight formats, hit testing on the diagonal mask, automatic crops, layer order and slide limits. The Mac regression creates an 81-slide project, jumps to the last slide, moves it, reloads and checks its identity. For the local review, sample every composition at several times, play it in the editor and check representative ten-second 1080 × 1350 exports at 30 fps.

Material edges have separate corner radius, stroke width and stroke color. Applying edges across a slide leaves crops and timing untouched. Free layers start centered. Adding a layer puts it in front. Duplication preserves its treatment and keeps the original size and position intact. Drag on the stage to position them, reorder the media list for depth, and adjust each layer's size and rotation. The first row is in front. Overlay and inset arrangements remain available. The automatic crop protects image content when a frame and source differ substantially, and Fit or Fill override it. Wide spreads reflow grid cells and constrain the width of image plates, reels and 3D planes. WebGL compares depth for individual fragments. Canvas selection uses perspective-correct texture coordinates for the visible part of each print, including fitted margins, gaps and rounded corners. Run `node tests/depth.mjs` with a WebGL-enabled Chrome to compare selection against actual pixels across the five perspective layouts in portrait and landscape.

The Mac server keeps its original private path for data requests. After opening the editor, the visible address uses a short session-bound project path and a slide number. Existing bookmarks and draft storage keys remain usable. Anonymous clients cannot open a project from a short address alone.

## Tool organization and access

Label all four inspector icons. In photo layouts keep geometry in Adjust and playback, direction, rotation and per-shot timing in Motion. A title can start at the top, center or bottom on standard layouts. Text-led layouts retain their own position, caption and label controls. The backdrop buttons show each treatment in isolation, then preview it with the slide on hover. A layout trial carries changes across Layout, Motion and Backdrop until Apply layout or Cancel. Separate resets keep movement, typography and geometry independent.

Word roll, Split type and Type loop animate ordered text cards without requiring photos. Start from existing words or edit up to 20 cards on the canvas. The same slide can keep up to 12 additional text layers with individual position, size, typeface, ink and stacking order. Switching to a photographic composition restores the media list and leaves the cards available for later. A crop position menu offers nine anchors and preserves manual adjustment.

In Media, Website starts a new recording. Re-record opens the selected take with its address and settings. Automatic capture in the local editor supports a page preview, a single same-site link and a scroll distance. The browser recorder supports manual interactions in a shared tab or an uploaded recording. Review, try again or cancel before replacing a clip. Retakes retain the slot’s frame, caption, crop and timing.

Both panel handles stay on their respective edges on desktop. Previews have an outline even on white. Chrome checks on copies of the ten-slide project covered 130 slide, tool and viewport combinations between 320 and 1280 pixels. The disposable desk test checks cross-tool cancellation, title placement, independent resets, and controls after reopening.

The Mac app can reopen a desk after restarting and reveal its active project using Show in Finder. [Social on the web](https://social.coassembly.work) opened the existing team project through the production membership check. The Mac document was kept local. Production checks used read-only project access. Shared uploads now support staged files up to 9 MB apiece. See [deployment](setup.md) and [Mac setup](desktop.md).

## Editor performance and recovery

- Avoid fetching every cover and rewriting unedited projects. With 101 project rows at 1280 × 840 in a Chrome test with HTTP caching disabled, one open requested 5 covers instead of 61. Two projects using the same uploaded image share one cover request. Four quick opens after page load made zero extra catalog requests. A clean 91-slide reload read one existing document and wrote none. The tests count requests and document operations, not time, bytes or total memory.
- A disposable content branch test used three consecutive saves of a 91-slide project with text changes. The same server process made 7, 4 and 4 GitHub requests, previously 7 each. Each save still verified the remote branch. A cold start or another writer can require a new index.

- The stage takes priority over the slide list. In every project, only visible media tiles request previews. The sidebar uses 216-pixel-wide canvases at the selected aspect ratio. Keep the main canvas and downloads at full resolution. Skip transient tiles during navigation and prepare at most two queued posters at a time. Hover and the selected slide can start immediately.
- Keep decoded sources, the playhead and the paused state when changing crops, filters, borders or layer geometry. Refresh timing or sources when the underlying media or shot sequence changes. The Media panel creates its image and filter controls only when open.
- Mac drafts keep an independent undo snapshot in memory. Copy changed slides and added assets before staging, and keep the existing synchronous recovery write and revision checks. A named version must preserve the exact prior file in `previous.json`.
- In an isolated Chrome run with the 91-slide Motion studies project, median time from selection to playback ready across 20 nonconsecutive slide changes went from 141 ms to 113 ms. The slowest of those jumps went from 723 ms to 201 ms. A 32-step zoom edit remained paused. The full MP4 batch decoded successfully at 1080 by 1350 for all 91 slides. These timings describe the test machine and workload.
- Regression coverage includes the thumbnail scheduler, rapid slider edits and undo, named version recovery, a simulated shared workspace, and 3D canvas selection. The shared integration test writes to a real repository and remains separate.

## Saving and interface density

Keep the current save state visible next to Export at all widths. Open that control for storage location, last confirmed save, named versions, recent edits and recovery. Show **Preview only** for temporary layouts. Local projects autosave to disk. Shared drafts autosave to the member’s browser until an explicit team save or the shared export workflow. A pending or failed local write must guard navigation. Show a persistent recovery action on failure and ask before restoring a version.

Chrome tests use an isolated Mac folder and mocked shared storage. They cover interrupted responses, a storage quota failure, reload, retry, version restore and cancellation, conflicting writes and project switching. Responsive checks cover the toolbar and save menu from 320 to 1440 pixels. The narrower desktop rail uses one column, landscape layout previews use two and small screens separate project actions from canvas tools.

## Canvas size

Choose one size for all slides in a project. Post (4:5) remains the default for existing projects. Story (9:16), Square (1:1), Widescreen (16:9), four additional presets and custom dimensions are available from the top bar. Story is a selectable size. Automatic generation of a second set of Story files remains deferred.

Store optional pixel dimensions in `publication.canvas`. Keep authored slide coordinates in the original 1080 × 1350 design space. Project layout frames, masks, crop gestures and editable text into the selected canvas so switching sizes preserves existing work. The layout and background pickers, thumbnails, preview, saved versions and exports use that same size.

Tests cover all layout geometries, custom input validation, older documents, crop gestures and restoring project sizes. Chrome checks cover size changes during playback and while paused, undo, redo, saved versions, reload, and decoded still and MP4 dimensions in the local and mocked shared workspaces.

## Choosing a layout

Show a small starting selection with the slide's own photos. The first view offers three layouts for one item and six for a group. It adapts the grid to the number of items and favors Layers for a website over photos. All layouts groups 35 media designs and three text animations into 27 choices. Related styles share a tile and keep their stored IDs and individual adjustments. Show the action in transition thumbnails, load samples only for mounted tiles, and describe the selected result in one sentence. Show composition settings when the member chooses Adjust or starts a preview.

The background picker folds Drift into Halo. The Animate background switch works for gradients and patterns. A missing animation flag preserves the original style's behavior. Motion under Layout shows easing choices for continuous movement and Original for videos. Hard cuts, repeats, timing presets and material emphasis use the existing timeline. Selection and preview must work without rewriting saved slides.

Checks covered the full layout list, canceling previews on a disposable copy, legacy animated backgrounds, narrow screens, stored styling, local and simulated team edits, and automatic still or H.264 output. No live publication changes were made.

## Backgrounds

**Shuffle** proposes colors from available slide images and video stills, other slides and built-in palettes. It keeps gradient geometry and motion or changes the ink pair on a print. With photo and video backgrounds it cycles effects while keeping the source and crop. Each choice uses ordinary undo and save. The return arrow restores the pre-shuffle background until a manual adjustment or panel change. Series restoration retains inherited colors and each slide’s original background.

The first choices should support the work on the slide. Show Solid, Gradient and, when a still is available, Print. On media slides, render the choices with the same layout and materials. Reuse decoded gallery stills. Keep photos and video available directly, and move the earlier graphic treatments under gradient adjustments. Existing backgrounds keep their saved appearance.

Print uses the selected background photo or the first available still and a pair of inks. It favors a dark photo's own tones on a bright slide. The halftone stays fixed as the foreground moves. Changing crop or ink regenerates it. Print is for still images only. The new gradient has fixed grain and an optional slow shift. A solid frame stores only its margin and uses the slide's regular background color.

Chrome checks on disposable projects covered printed photo crops, reload, cancellation, photo selection with no asset duplication, video-only slides, and narrow viewports. The simulated team workspace exported a print-backed slide as MP4 and PNG, checked an opaque blue corner on the PNG and switched back to plain text without a leftover background layer.

A slide can keep its original solid color, use a photo or silent video, or render a two-color gradient or loop. Presets should produce a finished composition in one click. The background picker samples a photograph locally and adjusts suggested colors for title contrast. Custom colors remain literal. A margin reveals backgrounds under full-bleed photos without changing their crop, position, order or timing. A background asset plays independently of foreground beats and reuses the project media store. Selecting Solid restores the underlying color. Existing projects require no migration.

The layout gallery, thumbnails, editor and exporter share the background drawing code. Motion and video trigger automatic MP4 output. Explicit stills and freeze mode remain in force until the member changes them. Tests in desktop Chrome on disposable projects and with simulated team storage covered canceling layout previews, direct crop and zoom, history and reload, a text composition and H.264 video exports.

## Returning to the canvas

The project picker opens below the project title over a translucent backdrop. It shows the working project immediately, keeps the last available list in memory and refreshes separately from autosave. Dismiss it with the close button, Escape, the backdrop or the current project. Returning preserves the selected slide, layout preview and playback state. Switching projects waits for a successful draft save. The Mac service caches cover metadata and reads changed documents asynchronously with up to four concurrent reads. Browsing alone does not write project data.

Inspector sections share field alignments, headings and selection styles. Dialogs share a backdrop, typography and dismissal behavior. An active Mac export requires explicit cancellation.

Tested in Chrome at nine viewport sizes, including delayed and failed reads, canceled edits, switching, keyboard focus restoration, favorites and batch export on an isolated copy. Browser tests use simulated team storage.

## Layout controls and direct text editing

The Type panel lists the slide's title, photo text, cards and layers together. Selecting an item on the canvas or in the list shows its font, size, color and treatment. All cards stays accessible when the list scrolls. Position, Labels and Text-only layouts expand on demand. Choosing a counter or other detail on the canvas opens its controls directly.

On a disposable copy of Motion studies, the default panel fit all 81 slides at 1190 × 754. Checks also covered a narrow phone viewport and switching between the last card in a 20-card list, the group and a separate layer.

Editing a visible title, photo caption, text card, layer or counter keeps the original canvas rendering and pauses the animation in place. A native input handles keyboard, paste and composition. Selection and caret positions come from the painted lines. The inspector can reveal hidden cards. Enter commits, Shift+Enter inserts a line break and Escape restores the original copy and sizing.

Replacing fitted copy with shorter text retains its measured size. Left-aligned display titles retain their first baseline. Longer copy can still shrink to fit. Only actual edits can save fitted sizes, in design units, with the corresponding text style, layer or material. Size controls remain relative. Auto-fit text and Auto-fit all cards release those limits. Existing projects need no conversion.

Tests compare rendered pixels before focus, while typing and on commit in Chrome. Checks on a disposable copy of Motion studies also covered wrapped title selection, Chinese insertion, shorter two-line cards, restoring with Escape and reopening after autosave.

Chrome tests on an isolated desk exercise typing, dragging and reopening multiple layers, changing card order and switching layouts while retaining photos and crops. A browser regression with simulated team storage decodes a three-second H.264 text animation and checks two frames for movement. A public-page recording was tested with a link and 50% scroll. A simulated tab stream exercised conversion, preview and replacement without sharing a personal browser tab.

All media layouts have controls specific to their composition. For example, Orbit 3D exposes angle, spacing, image size, tilt, depth and rotation. Gallery supports horizontal and vertical movement. The inspector starts with the chosen layout and a shortcut to its settings. Numeric parameters have both a slider and an exact input. A candidate uses the same controls, with an explicit apply or cancel. A slide keeps its overrides by layout, so switching back recovers the previous adjustments. Older slides use the existing geometry until edited.

Media slides support independent text layers alongside the layout title or text cards. Intertitle and Poster also support separate copy per material. Text content, typeface and ink belong to the slide, while size, placement and title visibility follow the layout. Drag visible text to position it or click to edit on the canvas. The team text template exposes a move handle beside its editable text blocks. Thumbnails and exports use the same positions without editor controls.

Verified with layout and validation tests, Chrome on a disposable Mac desk, and mocked team storage. Checks covered preview cancellation, numeric edits, undo and redo, moving and editing copy, reopening saved work, and a six-second 1080 × 1350 H.264 export with Chinese text. Live team publication was left untouched.

## Unified Social workspace

The current request unifies the editing surface, keeps existing drafts and media in place, and separates the Mac folder from authenticated team storage. A common project picker shows covers, available edit timestamps, search and device favorites. The shared editor retains direct text, editable artwork and publication snapshots. The companion Mac host keeps its own version files, local backups and Finder exports. [Setup and recovery](desktop.md) describes storage boundaries.

A layout candidate uses the selected slide's own media without changing the source until applied. Shared rendering drives thumbnails, the canvas and silent exports. The latest twelve motion layouts are Orbit 3D, Drum, Domino, Spiral, Rosette, Pivot, Weave, Iris, Split shift, Ticker, Intertitle and Poster. Text treatments accept a title and optional per-image copy where applicable. Clicking selects a visible material. Dragging reframes it and Shift-dragging zooms. Each panel can collapse independently.

Verification included a disposable local project, mocked authenticated workspace, concurrent-save recovery, undo, reload, asset reuse, narrow viewport checks and a batch of twelve six-second 1080 × 1350 H.264 exports at 30 fps. Real team publishing was not exercised during this change.

## Mixed media carousel

The inspector places photo motion in Layout and text motion in Type. It shows the selected layout with the number of materials, labels distinct crops, and keeps secondary swap actions available on hover, keyboard focus and touch. The local Mac editor groups History with Save version and separates manual versions from recent edits. Slide numbers identify thumbnails and export targets. The preview has one playback bar. Play all is in the Slides menu. One Export action opens the choice of the current slide or the complete series.

Members choose a layout, animation and replaceable materials for each feed slide. Project text and artwork stay intact when switching to media. The main choices include full-bleed and inset layouts. Overlay keeps the first material in front while the remaining images change behind it. Members can adjust its size and height or move it to the bottom for a particular photo. Website clips have an optional browser frame. A sequence cuts between individual materials with adjustable hold times. Other options include ping-pong, pan, horizontal or vertical carousels and a perspective gallery with separate images. The Layout tab also offers Arc, Card deck, Vertical reel, Filmstrip, Flip grid, Center, Stack, Split, Trio and Grid. Batch uploads default to individual cuts when the layout has too few slots.

The latest direction uses hard cuts between images and eased movement for pans and carousels. Hero shots hold twice as long and expand in the perspective gallery. Smooth playback uses native decoding during preview with precise seeks for export. Motion under Layout supports smooth, linear, glide, stepped, original and still playback. Duration is editable from 3 to 30 seconds independently of speed (0.25× to 4×). Linear keeps a moving carousel at constant speed. Glide slows at each image. Repeated passes fit inside the chosen duration. Media groups source replacement and crop. Motion groups hero and hold settings with playback. Dragging a row moves all of its settings. The handle also accepts the up and down arrow keys. Dragging a slide thumbnail reorders the carousel, including the numbered files in the export. An authenticated local Preview website action records a public page in the background, scrolls it and optionally follows a named same-site link. Members can reuse the take or record again. Each material can be swapped without losing its source. The feed supports individual PNG or silent H.264 MP4 downloads and ordered mixed-file archives. Existing text projects keep JPEG by default.

The shared workspace asks for a save destination in browsers with a native file picker and falls back to a browser download elsewhere. Both single-slide and archive exports have a progress bar. The separate local Mac project also supports a folder picker, numbered files without an archive, size estimates, a choice of three video bitrates, cancellation and Finder reveal. Local exports use an isolated Chrome renderer. Disk saves, the 24-entry local undo history and 12 named versions in that project are separate from shared publishing history.

Verified in desktop Chrome with mocked publication storage and a separate check of local capture with a signed test session. A ten-slide draft reopened with assets intact and exported a mix of MP4 videos and PNG images at 1080 × 1350. Original JPEG, membership and draft tests remain in place. Recording is local only and does not access signed-in sites. Remote Git writes with mixed files, hosted recording, CSS and p5 motion, audio, stories and cross-browser support remain unverified or outside this increment.

### Local projects and motion studies

The local Mac workspace keeps its original project URL. The title opens a searchable project list with New, Duplicate and Rename. The original document stays at its existing path. Each additional project has a UUID, its own JSON document, revision, undo history and named versions. Media files are shared on disk by content hash. Duplicating a project starts a fresh history without copying media. Slide count can change from 1 to 20. Opening another project waits for the pending save. A stale save is rejected. A previous document copy in the same folder is local recovery only.

The authenticated workspace and the Mac editor use separate storage. Saving on the Mac does not send files to the private content repository. The shared project list uses an index and loads documents on demand. Keep published snapshots independent. The local launch scripts still depend on this Mac's checkout.

The Kinetic group adds Fan, Helix, Echo and Shutters. All four use the existing slide timeline, crop and frame renderer. An isolated Chrome test created, duplicated, edited and reopened local projects and checked a rejected stale save. The four studies exported to silent 1080 × 1350 H.264, each ten seconds long. No project data or test images belong in this repository.

## Earlier project design decisions

Each project keeps its handcrafted template. Members can now use the media layouts described above for individual slides. They edit text directly and customize font, size, weight, alignment, text color, background or theme, for one slide or the whole series. This supersedes the earlier per-slide-template experiment. Shared content and existing source history remain preserved.

There is no duplicated text inspector, caption editor or More panel. Actual thumbnails and the searchable library are on the left; direct editing is central; contextual appearance/artwork controls are on the right. Document actions belong at the top, insertion in the canvas toolbar, navigation/status at the bottom, and export/history in a focused dialog. Artwork can be inserted, moved, proportionally scaled, rotated and deleted on canvas; path editing is not required. The existing Protocol SVG library retains its source manifest.

Schema 3 resolves global defaults and explicit per-slide appearance. Whole-series theme updates clear conflicting font/color overrides; new slides start empty. Old content and artwork survive migration. Legacy slide-template IDs may remain in old data but do not control the current renderer. Original published files and snapshots remain independent of these changes.

## Previous increment

The user has deferred stories and prioritized authentication, shared Git storage, carousel editing and immutable publishing snapshots, plus a CoAssembly feed series. The entire workspace requires sign-in. These latest decisions supersede the earlier framework choice and sequencing below. Original requirements remain preserved in the verbatim brief.

Implemented in this increment: Firebase Google popup and server membership verification; signed studio session; authenticated library/editor; actual private-repository reads/writes with source-revision checks and non-force commits; member-scoped recovery; add/duplicate/remove/reorder slides; five-slide CoAssembly series using existing website content/illustrations; individual feed JPEG and caption/carousel ZIP; append-only exact export records and manual-publishing snapshots/history. Svelte keeps state connected inside Astro.

Verified: mocked membership allow/deny paths, actual private-repository integration using a signed fixture session, static feed rendering and carousel behavior. Human Google sign-in and a deployed scoped GitHub App still require real configuration/browser verification. Local GitHub access uses a server-only CLI development bridge. See [setup](setup.md) and [interface research](interface-research.md).

The historical audit below describes the previous local-only commit; it is retained as the baseline, not the current implementation status. Stories, motion/p5/video, complete media tooling and production deployment remain unfinished.

## Product intent

A small cooperative can collectively create, edit, export, manually publish and archive social publications. Members sign in with Google and do not need Git or GitHub accounts. Git is the source of truth. Structured content is standardized, templates are handcrafted in code, and user customization is deliberately limited. Changing a template changes presentation while preserving all content. No AI dependencies, conventional database, generic template engine or freeform design editor.

## Previous-prototype requirements audit (before this increment)

Status is based on the current source code and existing tests, rather than the intended architecture. “Partial” means the implementation covers only part of the requirement.

| Original section | Required behavior | Current status and gap |
| --- | --- | --- |
| 1. Philosophy | Small, client-first, open-source cooperative publishing studio | Partial: small local editor exists; collective publishing workflow does not. |
| 2. Code quality | Readable components, native APIs, minimal dependencies and explicit data flow | Established foundation: Astro components, plain JavaScript/CSS, native Canvas/IndexedDB and lazy HTML capture. Continue these constraints as functionality is added. |
| 3. Authentication | Inspect Protocol, verify Google identities and authorized membership, equal access without GitHub accounts | Partial: Protocol inspected and findings recorded. No implemented sign-in, membership authorization or session handling. Independent allowlist approach is a proposal, not a completed reuse decision. |
| 4. Shared content | Common schema for title, headline, subtitle, body, credits, images/videos, slides, caption, accessibility, settings and history | Partial: shared in-memory/IndexedDB object exists. Subtitle, video metadata, schema validation/migration and revision/history integration remain incomplete. Title exists in data but is not editable. |
| 5. Handcrafted templates | Explicit small registry; HTML/CSS and creative-code templates kept easy to modify | Partial: static Type and image-only templates exist in separate folders. Animated CSS and p5 templates are missing. |
| 6. Limited customization | Curated palette/font/background/size/crop and appropriate motion controls | Partial: two palettes, system fonts, image fit and focal points. Background override, bounded size control and motion settings remain incomplete. Expose controls contextually. |
| 7. Template switching | Immediately preserve content, media, slide order, captions, accessibility and compatible settings | Implemented for the two static designs. Unit/browser checks cover preservation and returning to saved design settings. Motion/video and full-carousel behavior remain unverified. |
| 8. Carousels/stories | Add, remove, duplicate and reorder slides; one design per carousel; automatic story output for each feed slide | Partial: schema contains a slides array, but UI and export hard-code `slides[0]`. Feed/story dimensions and static adaptation work for one slide. No carousel controls or automatic complete story set. |
| 9. Imported designs | Image/video-only template using the same caption, carousel, export and archive flow | Partial: image upload, fit, focal point and feed/story rendering. Video import and the collective export/archive workflow are missing. |
| 10. Rendering/animation | Static HTML/CSS, CSS motion, SVG/Canvas/p5, deterministic time/seed, preview/seek, JPEG/poster and H.264 MP4 | Partial: static HTML/CSS preview and JPEG export work in local Chrome. `renderAt` is a no-op in both current templates. No animated CSS/p5 implementation, playback/seeking, poster selection, encoder or MP4 test. This is required early technical work. |
| 11. Media processing | Batch images, resize/compress/convert, video processing, thumbnails, crop, metadata removal, quality/size controls and practical deduplication | Partial: one-image upload, native resize/JPEG conversion, metadata removal, focal point and content-hash storage. No batch UI, video processing, thumbnails, quality setting or size preview. Repeated uploads are optimized again; there is no source-level deduplication. |
| 12. Git storage | Public app/private content repos, stable IDs, source/media separation, atomic saves, on-demand reads, revision conflicts, local recovery | Partial: both repos exist and are pushed; stable IDs and IndexedDB recovery exist. App never reads/writes the content repo. No atomic shared saves, on-demand private media loading or revision-conflict checks. Local storage is draft recovery, not the shared source of truth. |
| 13. Minimal backend | Serverless identity/membership verification and secure scoped GitHub App access | Missing. No backend endpoint, deployed credential management or configured Google/GitHub integration. Never place credentials in client code. |
| 14. Interface | Library, editor, published archive and account; minimal semantic UI with progressive disclosure | Partial: minimal single editor exists. Library, archive and account are missing. Add these with minimal navigation and context-specific controls. |
| 15. Publishing/archive | Individual downloads, full carousel/story/packages; mark exact exported revision published; immutable media/caption/date/template/source/member snapshot | Partial: one current-format JPEG download. Packages, full sets, publish action and immutable archive are missing. Editable sources must not overwrite history. |
| 16. Distribution | Fork/self-host; org auth/member/repo configuration; tokens/templates; setup and HTML/CSS/p5 authoring docs | Partial: public MIT repository, Astro build, CI and basic component docs. No complete deployment/configuration example, auth/storage setup or working p5 integration guide. |
| 17. Initial implementation | All listed initial-version features and an early actual animation/export feasibility test | Incomplete. Static JPEG checks are not evidence for animation or MP4 support. Most cooperative-workflow requirements remain unfinished. |

## Implementation order without reducing scope

1. Test the risky export path early: deterministic animated CSS and seeded p5 at explicit times, JPEG/poster capture, short silent H.264 MP4 at feed/story dimensions. Record decoded output dimensions, timing and visible-content checks, actual browser support and failure behavior. Do not build a video editor or generic rendering engine.
2. Complete shared content and ordered slide operations. All four handcrafted templates consume the same data and adapt feed/story composition. Switching must preserve every slide and all content.
3. Implement authorized Google access and the minimal serverless GitHub App bridge. Connect the existing private repo. Test atomic source/asset saves, individual loading, expired sessions and concurrent revision rejection. Keep local recovery and keep Git invisible.
4. Connect the library/editor/account/archival workflow, image/video optimization, complete feed/story packages and exact exported-revision publishing snapshots. Preserve immutable history after later edits.
5. Finish deployment, organization configuration, template authoring and export-limit documentation. Verify the complete member workflow with the actual configured services before calling the initial version complete.

Work may be delivered incrementally. A step is not complete merely because a UI control or a proposed interface exists. Keep the current interface restrained and reveal the additional workflow when needed.

## Completion evidence

The initial working version is complete only when an authorized Google member can open the shared library, create and save a carousel, reopen it on another session, switch among the required static/motion/import workflows as later scoped without losing content, receive both feed and story outputs, export the actual supported JPEG/MP4 packages, mark an exact export as published, and retrieve its unchanged snapshot after editing the source. A competing save must fail explicitly while preserving the local draft. Another organization must be able to configure and deploy its own instance from the documented setup.

Instagram API publishing/import, roles/approval workflows, real-time collaboration, multi-tenancy, a template marketplace/builder and general design/video editing remain excluded. The original brief explicitly defers Instagram integration; it does not defer the core initial-version requirements above.
