<script>
  import { Folder, FolderOpen, Check, Download } from 'lucide-svelte';
  import { outputType } from 'studio/lib/frames.js';
  import { durationOf } from 'studio/lib/layouts.js';
  export let publication, selected, time;
  let dialog,
    scope = 'all',
    format = 'mp4',
    preset = 'social',
    at = 0,
    folder = 'Project folder / Exports',
    token = 'project';
  let status = {},
    working = false,
    picking = false,
    error = '',
    controller,
    cancelled = false;
  const mb = (n) => (n / 1000000).toFixed(1) + ' MB';
  const two = (n) => String(n).padStart(2, '0');
  const target = { compact: 1.05, social: 1.85, high: 4 };
  $: batch = scope === 'all';
  $: slides = batch ? publication.slides : [publication.slides[selected]];
  $: missing = slides.flatMap((s, i) =>
    s.materials?.some(Boolean) ? [] : [two(batch ? i + 1 : selected + 1)],
  );
  $: videos = slides.filter((s) =>
    batch ? outputType(publication, s) === 'mp4' : format === 'mp4',
  );
  $: seconds = videos.reduce((sum, s) => sum + durationOf(s), 0);
  $: info =
    videos.length + ' MP4 / ' + (slides.length - videos.length) + ' PNG';
  $: estimate = mb((seconds * target[preset] * 1e6) / 8);
  export function open() {
    if (publication.slides.length === 1) scope = 'slide';
    format = outputType(publication, publication.slides[selected]);
    at = time;
    status = {};
    error = '';
    cancelled = false;
    dialog.showModal();
  }
  async function request(path, body = {}) {
    const r = await fetch('./' + path, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.error || 'Try again.');
    return data;
  }
  async function pick() {
    picking = true;
    error = '';
    try {
      const result = await request('choose');
      if (!result.cancelled) {
        folder = result.folder;
        token = result.token;
      }
    } catch (e) {
      error = e.message;
    } finally {
      picking = false;
    }
  }
  async function reveal() {
    try {
      await request('reveal', { token: status.reveal });
    } catch (e) {
      error = e.message;
    }
  }
  async function run() {
    working = true;
    cancelled = false;
    error = '';
    status = {
      phase: 'Preparing media',
      percent: 0,
      slide: batch ? 1 : selected + 1,
      bytes: 0,
      done: 0,
    };
    controller = new AbortController();
    try {
      const r = await fetch('./export', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doc: publication,
          token,
          preset,
          format,
          index: batch ? null : selected,
          time: at,
        }),
      });
      if (!r.ok)
        throw Error((await r.json()).error || 'Could not start the export.');
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let carry = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (carry + value).split('\n');
        carry = lines.pop();
        for (const line of lines) {
          const msg = JSON.parse(line);
          if (msg.error) throw Error(msg.error);
          status = msg;
        }
      }
      if (!status.dest)
        throw Error(
          'The export stopped before Studio confirmed the files were saved.',
        );
    } catch (e) {
      if (e.name === 'AbortError') cancelled = true;
      else
        error =
          e.message === 'Failed to fetch'
            ? 'Studio cannot reach the local exporter. Reopen Studio on your Mac.'
            : e.message;
    } finally {
      working = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="export-title"
  on:cancel={(e) => {
    if (working || picking) e.preventDefault();
  }}
>
  <div class="heading">
    <h2 id="export-title">
      {status.dest
        ? status.done + (status.done === 1 ? ' file saved' : ' files saved')
        : working
          ? 'Exporting…'
          : 'Export'}
    </h2>
    {#if status.dest}<span>{mb(status.bytes)}</span>{/if}
  </div>
  {#if status.dest}
    <div class="path" role="status">
      <Folder size={16} /><span>{status.dest}</span>
    </div>
  {:else if working}
    <div class="progress" role="status">
      <div class="between">
        <strong>
          {'Slide ' + two(status.slide) + (batch ? ' of ' + slides.length : '')}
        </strong>
        <span>{status.percent}%</span>
      </div>
      <progress max="100" value={status.percent} aria-label="Export progress"
      ></progress>
      <div class="between">
        <span>{status.phase}</span><span>{mb(status.bytes)}</span>
      </div>
    </div>
  {:else}
    {#if publication.slides.length > 1}<div class="toggle">
        <button aria-pressed={!batch} on:click={() => (scope = 'slide')}>
          Slide {two(selected + 1)}
        </button>
        <button aria-pressed={batch} on:click={() => (scope = 'all')}>
          All {publication.slides.length}
          {publication.slides.length === 1 ? 'slide' : 'slides'}
        </button>
      </div>{/if}
    <div class="row">
      {#if batch}<span>Files</span><strong>{info}</strong>
      {:else}
        <label for="save-type">Format</label>
        <select id="save-type" bind:value={format}>
          <option value="mp4">MP4 video</option><option value="png">
            PNG at {at.toFixed(1)} s
          </option>
        </select>
      {/if}
    </div>
    {#if videos.length}
      <div class="row">
        <label for="quality">Video quality</label>
        <select id="quality" bind:value={preset}>
          <option value="social">Social</option><option value="compact">
            Compact
          </option><option value="high">High quality</option>
        </select>
      </div>
    {/if}
    <p>
      1080 × 1350{#if videos.length}
        / H.264 / Silent<br />About {estimate}
        {batch ? 'for videos combined' : 'for ' + seconds + ' seconds'}{/if}
    </p>
    {#if missing.length}<p role="alert">
        Add material to {missing.length > 1 ? 'slides' : 'slide'}
        {missing.join(', ')} before exporting.
      </p>{/if}
    <div class="destination">
      <div class="between">
        <strong>Save to</strong>
        {#if token !== 'project'}<button
            class="reset"
            on:click={() => {
              folder = 'Project folder / Exports';
              token = 'project';
            }}
          >
            Use project folder
          </button>{/if}
      </div>
      <button
        class="folder quiet"
        title={folder}
        disabled={picking}
        on:click={pick}
      >
        <Folder size={16} /><span><bdi>{folder}</bdi></span><strong>
          {picking ? 'Choosing…' : 'Choose…'}
        </strong>
      </button>
      <p>
        {batch
          ? 'Saves numbered files in a new folder.'
          : 'Existing files are kept. A number is added if needed.'}
      </p>
    </div>
  {/if}
  {#if cancelled}<p role="status">
      Export cancelled. {status.done
        ? status.done + ' completed files kept.'
        : ''}
    </p>{/if}
  {#if error}<p role="alert">{error}</p>{/if}
  <footer>
    {#if status.dest}
      <button class="quiet" on:click={reveal}>
        <FolderOpen size={15} />Show in Finder
      </button>
      <button on:click={() => dialog.close()}><Check size={15} />Done</button>
    {:else if working}
      <button class="quiet" on:click={() => controller.abort()}>
        Cancel export
      </button>
    {:else}
      <button class="quiet" disabled={picking} on:click={() => dialog.close()}>
        Cancel
      </button>
      <button disabled={picking || !!missing.length} on:click={run}>
        <Download size={15} />{batch
          ? 'Export all'
          : 'Export ' + format.toUpperCase()}
      </button>
    {/if}
  </footer>
</dialog>

<style>
  dialog {
    background: white;
    color: var(--ink);
    border: none;
    border-radius: 14px;
    padding: 24px;
    width: min(410px, calc(100vw - 24px));
    box-shadow: 0 12px 70px #0002;
    font-size: 13px;
  }
  dialog::backdrop {
    background: #161a213d;
  }
  .heading,
  .row,
  .between,
  footer,
  .folder,
  .path {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }
  .heading {
    margin-bottom: 20px;
  }
  h2 {
    font-size: 19px;
    letter-spacing: -0.035em;
    margin: 0;
    font-weight: 600;
  }
  strong {
    font-weight: 550;
  }
  .toggle {
    display: flex;
    background: var(--surface);
    padding: 3px;
    border-radius: 8px;
    margin-bottom: 16px;
  }
  .toggle button {
    flex: 1;
    border: none;
    border-radius: 6px;
    background: none;
    color: var(--muted);
    font-weight: 550;
    padding: 8px;
  }
  .toggle button[aria-pressed='true'] {
    background: white;
    color: var(--ink);
    box-shadow: 0 1px 4px #0002;
  }
  .row {
    margin-bottom: 10px;
    min-height: 32px;
  }
  select {
    width: 54%;
    padding: 7px;
    border-radius: 6px;
    font-size: 13px;
    background: white;
    border: 1px solid var(--line);
  }
  p {
    margin: 6px 0 0;
    color: #646961;
    font-size: 12px;
  }
  .destination {
    border-top: 1px solid var(--line);
    margin-top: 18px;
    padding-top: 17px;
  }
  .reset {
    background: none;
    padding: 1px;
    color: #535a53;
    border: none;
  }
  .folder {
    border-radius: 6px;
    padding: 10px 12px;
    margin-top: 9px;
    width: 100%;
    text-align: left;
  }
  .folder span {
    direction: rtl;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    flex: 1;
    min-width: 0;
  }
  .folder :global(svg),
  .path :global(svg) {
    flex-shrink: 0;
  }
  .path {
    padding: 12px;
    overflow-wrap: anywhere;
    justify-content: flex-start;
    background: #f4f5f2;
    border-radius: 6px;
    font-size: 12px;
  }
  .progress {
    margin: 6px 0 18px;
    font-variant-numeric: tabular-nums;
  }
  .progress .between:last-child {
    font-size: 12px;
    color: #60635d;
  }
  progress {
    display: block;
    width: 100%;
    height: 8px;
    margin: 11px 0;
    border: none;
    border-radius: 8px;
    overflow: hidden;
    accent-color: #245c40;
  }
  progress::-webkit-progress-bar {
    background: #e9ece8;
  }
  progress::-webkit-progress-value {
    background: #245c40;
  }
  footer {
    margin-top: 24px;
    justify-content: flex-end;
    gap: 8px;
  }
  footer button {
    display: flex;
    gap: 7px;
    padding: 9px 15px;
    align-items: center;
    border-radius: 7px;
    font-weight: 550;
  }
  [role='alert'] {
    color: #9a311b;
    padding: 10px;
    background: #fff3ed;
    border-radius: 6px;
    margin-top: 14px;
  }
</style>
