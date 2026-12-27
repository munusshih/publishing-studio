<script>
  import { sizeOf } from 'studio/lib/size.js';
  $: size = sizeOf(publication);
  import { lightDismiss } from 'studio/lib/light-dismiss.js';
  import { Folder, FolderOpen, Check, Download, X } from 'lucide-svelte';
  import { outputType } from 'studio/lib/frames.js';
  import { durationOf } from 'studio/lib/layouts.js';
  import { unavailable } from 'studio/lib/display-fonts.js';
  import { missingMessage } from 'studio/lib/font-use.js';
  import BatchOutput from 'studio/components/workspace/BatchOutput.svelte';
  export let publication, selected, time, onChange;
  let missingFonts = [],
    checking = false,
    requestId = 0;
  $: affected = missingFonts.filter((row) => slides.includes(row.slide));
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
    s.materials?.some(Boolean) ||
    s.backdrop ||
    s.motionText?.trim() ||
    s.textCards?.length ||
    s.textLayers?.some((layer) => layer.text?.trim())
      ? []
      : [two(batch ? i + 1 : selected + 1)],
  );
  $: videos = slides.filter((s) =>
    batch ? outputType(publication, s) === 'mp4' : format === 'mp4',
  );
  $: seconds = videos.reduce((sum, s) => sum + durationOf(s), 0);
  $: info = [
    videos.length && videos.length + ' MP4',
    slides.length > videos.length && slides.length - videos.length + ' PNG',
  ]
    .filter(Boolean)
    .join(' / ');
  $: estimate = mb((seconds * target[preset] * 1e6) / 8);
  export function open() {
    if (publication.slides.length === 1) scope = 'slide';
    format = outputType(publication, publication.slides[selected]);
    at = time;
    status = {};
    error = '';
    cancelled = false;
    dialog.showModal();
    const id = ++requestId;
    checking = true;
    missingFonts = [];
    unavailable(publication, publication.slides).then((result) => {
      if (id === requestId) {
        missingFonts = result;
        checking = false;
      }
    });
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
  use:lightDismiss
  closedby={working || picking ? 'none' : 'closerequest'}
  bind:this={dialog}
  aria-labelledby="export-title"
  on:cancel={(e) => {
    if (working || picking) e.preventDefault();
  }}
>
  <div class="dialog-heading">
    <h2 id="export-title">
      {status.dest
        ? status.done + (status.done === 1 ? ' file saved' : ' files saved')
        : working
          ? 'Exporting…'
          : 'Export'}
    </h2>
    {#if status.dest}<span>{mb(status.bytes)}</span>{/if}
    {#if !working}<button
        class="icon-button"
        aria-label="Close export"
        disabled={picking}
        on:click={() => dialog.close()}
      >
        <X size={18} />
      </button>{/if}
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
    {#if publication.slides.length > 1}<div class="toggle segments">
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
    {#if batch}<BatchOutput
        {publication}
        slide={publication.slides[selected]}
        time={at}
        {onChange}
        disabled={picking}
      />{/if}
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
      {size.width} × {size.height}{#if videos.length}{' / H.264 / Silent'}<br
        />About {estimate}
        {batch ? 'for videos combined' : 'for ' + seconds + ' seconds'}{/if}
    </p>
    {#if affected.length}<p role="alert">
        {missingMessage(publication, affected)}
      </p>{/if}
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
      <button
        disabled={picking || checking || !!missing.length || !!affected.length}
        on:click={run}
      >
        <Download size={15} />{batch
          ? 'Export all'
          : 'Export ' + format.toUpperCase()}
      </button>
    {/if}
  </footer>
</dialog>

<style>
  dialog {
    width: min(420px, calc(100vw - 24px));
  }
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
  .dialog-heading span {
    margin-left: auto;
    color: var(--muted);
    font-size: 12px;
  }
  strong {
    font-weight: 550;
  }
  .toggle {
    margin-bottom: 18px;
  }
  .row {
    margin-bottom: 10px;
    min-height: 32px;
  }
  select {
    width: 54%;
    padding: 7px;
    border-radius: var(--radius);
    font-size: 13px;
    background: white;
    border: 1px solid var(--edge);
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
    border-radius: var(--radius);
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
    border-radius: var(--radius);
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
    border-radius: var(--radius);
    overflow: hidden;
    accent-color: var(--ink);
  }
  progress::-webkit-progress-bar {
    background: #e9ece8;
  }
  progress::-webkit-progress-value {
    background: var(--ink);
  }
  footer {
    margin-top: 24px;
    justify-content: flex-end;
    gap: 8px;
  }
  footer button {
    display: flex;
    gap: 7px;
    padding: 8px 13px;
    align-items: center;
    border-radius: var(--radius);
    font-weight: 500;
  }
  [role='alert'] {
    color: #9a311b;
    padding: 10px;
    background: #fff3ed;
    border-radius: var(--radius);
    margin-top: 14px;
  }
</style>
