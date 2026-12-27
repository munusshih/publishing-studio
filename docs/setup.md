# Authentication and shared storage

## Local instance

Copy `.env.example` to `.env`. Generate a random session secret of at least 32 characters. Set `APP_ORIGIN` to the exact browser origin. Use **http://localhost:4321** for this instance: the existing Firebase project authorizes localhost, while 127.0.0.1 does not. The browser redirects the numeric loopback URL to localhost.

The local `.env` has the existing Protocol Firebase public identifiers, a new studio-only signing secret and the private content-repository coordinates. No Protocol service-account keys, project data or existing session secrets are copied.

Google sign-in uses Firebase's modular SDK. The server exchanges the Firebase ID token through the identity lookup endpoint and reuses Protocol's membership-only verifier against the existing membership service. It accepts active members matched by auth UID or verified email. It returns only the authorized identity. No governance, project or other Protocol content is imported. This reuses Protocol's existing authentication/membership service; the studio's content remains in its own Git repository. Other organizations can point this verifier at their own Firebase membership service with the same small membership convention.

Sessions are studio-specific signed, HTTP-only, SameSite cookies with a one-hour expiration; HTTPS deployments add Secure. Membership is checked when establishing each session. Membership changes take effect on the next login or expiration, not immediately. All private data operations require a valid session and mutations require the configured Origin. Firebase uses memory-only persistence and signs out immediately after the login exchange. Signing out of Social clears the server cookie. There is no anonymous editor mode or development login bypass.

For local development only, `LOCAL_GITHUB_CLI=true` lets the server use the developer's existing `gh` login. The credential stays server-side and is not written to the client or copied into the repo. This mode is disabled in production. It is a development bridge, not a scoped production credential.

## Website recording

Install Google Chrome and FFmpeg with the libx264 encoder on the machine running `npm run dev`. Use the configured localhost origin. Playwright launches a disposable headless Chrome session. The recorder requests public HTTPS pages, restricts requests to GET, and rejects private IPv4 destinations. It does not import browser sessions. A site may depend on sign-in, blocked resources or interactions that this recorder cannot replay. Review each result before saving.

Choose Media → Website, or Re-record on a website clip. In Automatic, load the page, optionally choose a highlighted link or use the link menu, and select how far to scroll. The take follows that link once and then scrolls. Review it before choosing Use recording or Replace clip. Cancel leaves the original untouched.

Automatic capture runs on the Mac and the local development server. In production, use desktop Chrome to open the URL in another tab and choose Share tab. Perform the clicks and scrolling yourself. Social accepts only tab video and excludes audio. You can also upload a clip. Enter a URL free of private tokens. The saved project includes the address and the accepted recording. Playback needs no local encoder.

## Deployed instance

Deploy Astro using its Vercel adapter and Node 24. Configure the Firebase authorized domain and set APP_ORIGIN to the deployed HTTPS origin. Set the Firebase public identifiers and a new SESSION_SECRET in the deployment environment.

Create a GitHub App with **Contents: read and write**, install it on **only the private content repository**, and configure GITHUB_APP_ID, GITHUB_INSTALLATION_ID and GITHUB_APP_PRIVATE_KEY. PKCS#1 and PKCS#8 PEM keys are accepted. The server mints short-lived installation tokens restricted to the configured repository. Never set LOCAL_GITHUB_CLI in production. The private repository must have an initial commit on CONTENT_BRANCH.

[Social](https://social.coassembly.work) uses Vercel, Firebase Google sign-in, the Protocol membership check and a GitHub App installed only on the private content repository. Set the production secrets through Vercel. Keep the local environment, Mac folder and all project data outside the deployment. A production smoke test opened the existing shared project with a member account. Unauthorized requests were denied. Write, export and conflict tests use disposable data.

## Hand a project to a teammate

In the online editor, open the project name and choose New project. Use Media to upload files. Work autosaves under My drafts in that browser. Choose Share, then Save to Shared. All signed-in members can now find the post in Projects under Team. Copy link takes a teammate to the current slide. Their changes stay local until they also choose Save to Shared.

For a project that is already open, use Share and Check for updates. Open latest loads the new revision. If you have unshared edits, Keep a copy & open latest puts them in My drafts. A team link never contains an account token.

The server verifies a new sign-in with one identity lookup, followed by a membership query limited to one record. Only a miss with a verified email needs fallback queries, up to three membership queries in total. Editing, filtering, file storage and revision checks do not use Firestore. This count excludes the Google sign-in flow itself. Run `npm test` to check the lookup bounds and `npm run test:team` to exercise sharing, link scope, drafts and stale revisions with simulated storage.

## Files and concurrency

Mac and Shared use the same project limits of 100 slides and 1,000,000 characters of project data. The 20-material limit applies to a single slide. A Studio project ZIP can contain up to 250 MB of data, with each file limited to 9 MB. The import reads the archive in chunks, checks the media hashes and creates a new personal browser draft. Save to Shared is a separate action that makes the draft visible to all members.

The address of a saved Shared project includes a short project ID and slide number. Opening the link requires membership and prefers that member's unsaved edits for the linked project. A browser-only draft has a bookmark with `?draft=` that works only in the original browser and account. Saving it to Shared changes the address to `?project=`. Links do not grant access. The server checks membership before retrieving any media. It reads the requested asset directly from the configured private branch and supports video byte ranges.

`publications/<id>/source.json` stores the shared schema. `assets/<sha256>.jpg` stores optimized images and `.svg` stores sanitized uploaded vectors. Built-in artwork references the versioned asset library. A team save writes compact JSON, verified asset references and the project catalog in a single commit with a non-force branch update. The server checks the project revision against a pinned tree. It retries one concurrent branch change if this project is unchanged. A stale project remains a browser draft. The member can keep an independent copy and open the latest shared version in one action.

The private repository's `catalog.json` is a derived list of titles, IDs, cover references, slide counts, templates, revision hashes and last edit metadata. Bootstrap or regenerate it with `node scripts/catalog.mjs ../publishing-studio-content` from the app checkout. When editing sources outside the app, regenerate and commit the catalog alongside them. Normal saves maintain the catalog automatically. With a missing catalog, Social reads the original sources and rebuilds the index at the next save.

The authenticated catalog endpoint reads one file and supports conditional revalidation. Normal document reads fetch one source or use a member-scoped copy of the exact revision. Returning to the page, Projects and the media library share a catalog read for up to 30 seconds in the active workspace. Refresh in Projects and Check for updates in Share bypass that window. Overlapping reads share a single request. Session changes clear the cache. There is no timer polling, live database or per-keystroke remote write. The media picker starts with this project. Selecting All projects explicitly requests other documents. Verified media can be reused in different projects by reference. Video range requests share a bounded server cache after authorization. The project and media pickers load previews on visibility, releasing the preview URLs when they leave the viewport.

On every write, the Git client reads the remote branch reference. An exact match can reuse the last commit’s file index on the same server instance. The index advances only after GitHub accepts a non-force update. Repository reads of the catalog for a save reuse bytes only when their blob ID matches the pinned tree. Other instances and changed branches rebuild the index on demand.

Carousel downloads are private by default. Select **Save project and carousel files to Shared** to preserve the export for manual publication.

`exports/<id>/manifest.json` and its exact ordered JPEG, PNG and MP4 files are append-only. Publishing reads that saved export and writes a new `snapshots/<id>.json` with the caption, files, source snapshot/revision, per-slide template versions, artwork transforms, timestamp, member and optional platform URL. Later source saves update the project and catalog independently of these records. Exporting does not mean published; the member records publication after posting manually.

The shared client stages larger batches in parts of up to 2,700,000 bytes to allow room for base64 in a 4 MB JSON request. The limit per optimized shared file is 9 MB. Signed continuations bind each temporary Git blob to the member, publication and file. The server reconstructs and checks the complete payload before issuing its short-lived upload receipt. The final save checks the revision and commits all files together. Motion assets use `assets/<sha256>.mp4`. Source and export files remain private.

## Verification

`npm test` checks carousel operations, preservation and mocked membership authorization. `npm run test:browser` uses a running dev server, Chrome and mocked API storage. It does not write to the private repository. The actual interface is also reviewed in the user-selected Zen browser. `RUN_SHARED_INTEGRATION=1 npm run test:integration` exercises actual repository writes, stale-save rejection, preserved files and snapshot immutability after source edits. The Git integration check uses an existing actual JPEG export in test-results/coassembly-feed-series.zip as fixture media. These tests do not impersonate a Google member or prove the human OAuth popup works. A member must complete Google sign-in in the actual browser to validate that final step.


Run `npm run test:resources` for the 101-project browser request and storage checks. Run `npm run test:team` with the local server or set `STUDIO_TEST_URL=https://social.coassembly.work` for the deployed frontend. Both this and `npm run test:browser` intercept editor API calls in isolated Chrome contexts. For writes, run the integration suite against a disposable private content branch with an isolated local server and matching local configuration. It uses two signed test identities, writes real files, and leaves immutable test snapshots on that branch. Do not target the team branch.
