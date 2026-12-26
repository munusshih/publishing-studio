# Authentication and shared storage

## Local instance

Copy `.env.example` to `.env`. Generate a random session secret of at least 32 characters. Set `APP_ORIGIN` to the exact browser origin. Use **http://localhost:4321** for this instance: the existing Firebase project authorizes localhost, while 127.0.0.1 does not. The browser redirects the numeric loopback URL to localhost.

The local `.env` has the existing Protocol Firebase public identifiers, a new studio-only signing secret and the private content-repository coordinates. No Protocol service-account keys, project data or existing session secrets are copied.

Google sign-in uses Firebase's modular SDK. The server exchanges the Firebase ID token through the identity lookup endpoint and reuses Protocol's membership-only verifier against the existing membership service. It accepts active members matched by auth UID or verified email. It returns only the authorized identity. No governance, project or other Protocol content is imported. This reuses Protocol's existing authentication/membership service; the studio's content remains in its own Git repository. Other organizations can point this verifier at their own Firebase membership service with the same small membership convention.

Sessions are studio-specific signed, HTTP-only, SameSite cookies with a one-hour expiration; HTTPS deployments add Secure. Membership is checked when establishing each session. Membership changes take effect on the next login or expiration, not immediately. All private data operations require a valid session and mutations require the configured Origin. Sign-out clears the server cookie and Firebase browser session. There is no anonymous editor mode or development login bypass.

For local development only, `LOCAL_GITHUB_CLI=true` lets the server use the developer's existing `gh` login. The credential stays server-side and is not written to the client or copied into the repo. This mode is disabled in production. It is a development bridge, not a scoped production credential.

## Local website recording

Install Google Chrome and FFmpeg with the libx264 encoder on the machine running `npm run dev`. Use the configured localhost origin. Playwright launches a disposable headless Chrome session. The recorder requests public HTTPS pages, restricts requests to GET, and rejects private IPv4 destinations. It does not import browser sessions. A site may depend on sign-in, blocked resources or interactions that this recorder cannot replay. Review each result before saving.

Select the target material, choose Website, enter a public URL, pick a viewport and scroll depth, and optionally enter the exact text of a visible same-site link. Preview website captures a silent clip and replaces the selected slot on success. Both the address and clip are stored in the project. Avoid links containing private tokens. Existing recordings play without FFmpeg. Website capture is disabled in production builds.

## Deployed instance

Deploy Astro using its Vercel adapter and Node 22. Configure the Firebase authorized domain and set APP_ORIGIN to the deployed HTTPS origin. Set the Firebase public identifiers and a new SESSION_SECRET in the deployment environment.

Create a GitHub App with **Contents: read and write**, install it on **only the private content repository**, and configure GITHUB_APP_ID, GITHUB_INSTALLATION_ID and GITHUB_APP_PRIVATE_KEY. PKCS#1 and PKCS#8 PEM keys are accepted. The server mints short-lived installation tokens restricted to the configured repository. Never set LOCAL_GITHUB_CLI in production. The private repository must have an initial commit on CONTENT_BRANCH.

The current local instance connects through the CLI bridge. A production GitHub App installation and deployment have not been provisioned or tested yet.

## Files and concurrency

`publications/<id>/source.json` stores the shared schema. `assets/<sha256>.jpg` stores optimized images and `.svg` stores sanitized uploaded vectors. Built-in artwork references the versioned asset library. A save reads the current source blob revision, rejects a mismatched expected revision, creates source/media Git blobs and a tree, then advances the branch with a non-force update. A competing branch advance is also rejected. Related files share one commit. Drafts remain in member-scoped IndexedDB on conflicts; choose the shared revision explicitly rather than silently merging.

`exports/<id>/manifest.json` and its exact ordered JPEG, PNG and MP4 files are append-only. Publishing reads that saved export and writes a new `snapshots/<id>.json` with the caption, files, source snapshot/revision, per-slide template versions, artwork transforms, timestamp, member and optional platform URL. Later source saves touch only source/assets. Exporting does not mean published; the member records publication after posting manually.

Larger batches upload one file per request and return signed, short-lived receipts. The final save checks the source revision and commits all files at once. The local server accepts up to 12 MB of JSON per request, the deployment path up to 4 MB. This includes base64 overhead. Single files above roughly 3 MB may exceed the deployed limit. Motion assets use `assets/<sha256>.mp4`. Source and export files remain private.

## Verification

`npm test` checks carousel operations, preservation and mocked membership authorization. `npm run test:browser` uses a running dev server, Chrome and mocked API storage. It does not write to the private repository. The actual interface is also reviewed in the user-selected Zen browser. `RUN_SHARED_INTEGRATION=1 npm run test:integration` exercises actual repository writes, stale-save rejection, preserved files and snapshot immutability after source edits. The Git integration check uses an existing actual JPEG export in test-results/coassembly-feed-series.zip as fixture media. These tests do not impersonate a Google member or prove the human OAuth popup works. A member must complete Google sign-in in the actual browser to validate that final step.
