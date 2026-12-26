# Social on a Mac

## One editor with two storage locations

The signed-in Astro app and the Mac folder both mount `src/components/workspace/Editor.svelte`. The editor owns the project picker, slide rail, stage, keyboard controls and inspector. `Studio.svelte` supplies member storage, text and artwork tools, publication history and team export. `desktop/Mac.svelte` supplies the local document, recovery and Finder export. Use the project name to switch. Open **Shared** for [Social on the web](https://social.coassembly.work). Browser drafts are scoped to the member and origin. Drafts created on a development server stay in that browser at the original localhost address until explicitly saved to Shared.

The Mac folder binds to loopback. Its random address, disk content, recovery files, compiled editor and exported media are private. Keep all of them outside source control. Only the team service can access the private content repository. **Shared** opens a separate tab without transferring local documents or the private folder address. See [setup](setup.md) for its environment and membership requirements. The Mac folder works independently for its own projects.

## Build and open

Install the repository dependencies, Chrome and Node 24 on macOS. Automatic website recording requires FFmpeg with libx264. Choose an empty private folder or a previously initialized desk. Quit the previous server before rebuilding its folder.

```sh
npm ci
npm run build:desk -- "/absolute/path/to/private/desk"
zsh desktop/install-mac.zsh "/absolute/path/to/private/desk"
```

The optional installer adds `~/Applications/Social.app` with a reference to this folder. Search for Social with Spotlight or double-click it in Finder, including after a restart. You can also use `Open Studio.command`. Keep the folder in place. Rebuilding the editor in place does not require reinstalling the launcher. Use **New project** in the picker to keep multiple publications together. The first run creates an empty slide only in an empty directory. Builds preserve project documents, assets, export files and configuration. Older desks with delta history require their original base-data.json alongside the working source. Keep the entire folder downloaded on the Mac.

The save menu’s **Show in Finder** selects the current project file. The first project uses `project.json`, additional projects use `projects/<id>/project.json`, and they share `assets/`. Keep these files together. If the folder is stored in iCloud Drive, use **Keep Downloaded** for offline access.

While the Mac server is running, a tab that opened Social can reload its short address, such as `/desk/home#07`. Other projects show the first eight characters of their ID. Open Social from Applications after a restart or when the browser session ends. The launcher restores local access and older bookmarks still work.

## Canvas size

Click the ratio in the top bar to resize every slide. The four main presets are Post (4:5), Story (9:16), Square (1:1) and Widescreen (16:9). The menu also has 3:4, 4:3, 2:3, 3:2 and custom pixel dimensions. For custom sizes use even numbers from 320 to 2160, with the longer side at most 2.5 times the shorter side.

Pause on a frame and switch sizes to compare it. Photos set to cover may show a different part of the image. Drag to reframe if needed. A size change preserves the stored crop and layout settings. If you want to keep independent edits for each format, use **Duplicate** in Projects first. Undo, recent edits, saved versions and exports all use the project size.

## Editing and recovery

- Click the project name to search, star or switch projects. To return to the same slide and preview, press Escape, click the backdrop or choose the current project. The list can be closed while it loads. Playback resumes if it was running when you opened the list.
- On desktop, the panel handles stay at the edges. Click the same handle to collapse or reopen a panel. On small screens both handles stay below the project name.
- **Media** contains source files, reorder handles, replacement and crop. Click a photo on the canvas to select it. Use **Position** for the center, any edge or any corner, or drag to crop freely.
- **Website** opens the recording dialog. Select a website clip and choose **Re-record** for another take. Choose **Load page**, pick an optional link, then select a scroll distance. **Record a tab** lets you perform interactions yourself. Review before replacing the clip. See [website recording](setup.md#website-recording).
- **Layout** shows three suggestions for one photo or six for a group. **All layouts** shows every family. Use **Adjust** for style, dimensions and spacing. Drag a slider or enter a number. Changes to the current layout save automatically. Choose another layout to preview it with your media. You can also change Motion and Backdrop during the trial. Choose **Apply layout** to keep the changes, or **Cancel** to go back. Each layout remembers its own adjustments.
- Open **Backdrop** or click an exposed background on the canvas. Compare **Solid**, **Gradient** and **Print** using the current layout. **Outer margin** reveals the background on full-bleed photos. Set it to zero to remove the frame. **Padding** under **Adjust** separates individual photos.
- **Print** turns a still photo into a two-ink halftone. It starts with a photo already on the slide. Use **Change print photo** to choose another, or **Adjust inks and crop** to edit the two colors. Drag the exposed background to reposition it and Shift-drag vertically to zoom. If the slide only has videos, pick a still using **Photo or video** first. Ordinary photos, videos and file drops are still supported.
- **Gradient** uses the slide color and fine grain. Turn on **Animate background** for a slow loop. Open **Adjust colors and angle** or **Adjust colors and motion** to change the colors or select an older style such as Halo or Rings. Older Drift backgrounds appear as animated Halo.
- **Layout → Motion** controls direction, rotation, duration, speed and playback. For example, set a carousel’s direction to left, right, up or down. Easing appears when the layout moves between photos. **More timing options** includes presets and repeats. Repeats fit the sequence into the duration, while speed changes playback of the whole slide. Open **Motion → Shot timing** to adjust a photo’s hold time or make it a hero shot.
- **Layout → All layouts** has a category filter. Try **Posters** for titles, **Image and type** for captioned sequences, or **Tracks** for continuous movement. **Slideshow → Photo edit** alternates solo and paired photos. **Cuts** is still available under Style.
- **Layout → Layers** centers multiple photos. Use **Media → Add layer**, drag each image on the canvas and reorder the rows to place the front image first. Select a row to rotate or resize it.
- **Media → Edges** adjusts corners and borders per photo or for all photos on the slide. **Auto** protects narrow crops. Use **Fill** to crop all the way to the edges or **Fit** to see the whole source.
- **Layout → Text only** offers Word roll, Split type and Type loop. Apply a design to edit and reorder its cards. Photos stay attached to the slide. The **T** icon also offers **Add text** for independent layers. Choose a layer to change its size, typeface or color and drag it on the canvas. Arrow buttons change the stacking order.
- Use **Text** or press **T** for a title on any media layout. Choose Top, Center or Bottom on layouts with a standard title. Poster and Intertitle have their own caption and label options. Click the text on the canvas to edit, drag to move it, press Enter to finish or Shift + Enter for a line break. Escape cancels the current typing edit. The title defaults to the slide headline or project name. Intertitle and Poster also accept separate text per photo, with one caption position and size per layout.
- The media browser searches uploads across the current location. A hash identifies one payload in the Mac folder. Shared reuse verifies content and stages the selected file in the destination publication. Favorites are device preferences scoped to the desk or signed-in member.
- **Saving…** appears while changes are pending. **Autosaved on Mac** means the local service has confirmed the write. Open the status beside Export to check the time or choose **Save version**, **Recent edits** or **Backups**. ⌘S also saves a version. A layout marked **Preview only** needs **Apply** to become part of the project.
- Changes save after a short pause (230 ms). Switching projects waits for the current write. Keep the tab open if **Save failed** appears. Use **Retry save** or reopen the local launcher if it stopped. Social requests a browser warning if you try to leave with unsaved edits. A browser may suppress that prompt, especially on mobile.
- **Versions** keeps the slide content and canvas size. Confirm before restoring one, then use Undo if needed. The desktop service uses temporary files and rename, a previous revision, up to 24 recent edits and 12 unpinned versions plus pinned versions. The first save in a 15-minute window keeps a pre-edit recovery point in the sibling Studio Backups/Recovery directory. It retains up to 12 per project. These checkpoints reference the original assets.
- Open **Autosaved on Mac → Backups** to recover a checkpoint as a separate project. If a second tab saves first, keep the editing tab open and use **Save as separate project**. A browser draft is a recovery aid. Maintain an independent backup of the entire folder, media and recovery directory.
- **Draft in browser** means a draft is saved in the signed-in member’s browser on this device. Open that status to save it for the team or view published snapshots. **Save to Shared** performs the revision-checked team write. Shared exports and immutable published snapshots stay on their existing path. Local exports stay on the Mac.

## Tests

`npm run test:desk` creates a disposable folder, starts an isolated server and exercises the common editor in Chrome with existing artwork. `npm run test:browser` uses the Astro development server and mocked member storage. Neither test writes to the shared repository.
