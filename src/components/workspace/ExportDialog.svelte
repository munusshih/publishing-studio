<script>
  import { sizeOf } from '../../lib/size.js';
  import { unavailable } from '../../lib/display-fonts.js';
  import { missingMessage } from '../../lib/font-use.js';
  import BatchOutput from './BatchOutput.svelte';
  export let publication, slide, onChange;
  let missingFonts = [],
    checking = false,
    request = 0;
  $: size = sizeOf(publication);
  import Dialog from './Dialog.svelte';
  import { Download, Check } from 'lucide-svelte';
  export let busy = false,
    newer = false;
  let archive = false;
  export let lastExport = null;
  export let progress = '';
  export let percent = 0;
  export let onDownload;
  export let onExport;
  export let onPublish;
  export let onHistory;
  export let error;
  export let format;
  export let exportTime;
  let dialog,
    selected = format;

  export function showModal() {
    selected = format;
    archive = false;
    dialog.showModal();
    const id = ++request;
    missingFonts = [];
    checking = true;
    unavailable(publication, publication.slides).then((result) => {
      if (request === id) {
        missingFonts = result;
        checking = false;
      }
    });
  }
  export function close() {
    dialog.close();
  }
</script>

<Dialog bind:this={dialog} title="Export">
  <label class="field">
    Selected slide format
    <select bind:value={selected}>
      <option value="png">PNG / frame at {exportTime.toFixed(1)} s</option>
      <option value="mp4">MP4 / silent video</option>
      <option value="jpg">JPEG</option>
    </select>
  </label>
  <div class="export-choices">
    <button
      class="quiet export-choice"
      disabled={busy ||
        checking ||
        missingFonts.some((row) => row.slide === slide)}
      on:click={() => onDownload(selected)}
    >
      <Download size={18} /><span>
        Selected slide<small>
          {selected.toUpperCase()} / {size.width} × {size.height}
        </small>
      </span>
    </button><button
      class="quiet export-choice"
      disabled={busy || checking || !!missingFonts.length}
      on:click={() => onExport(archive && !newer)}
    >
      <Download size={18} /><span>
        Entire carousel<small>
          {archive && !newer ? 'Download and save to Shared' : 'Download only'}
        </small>
      </span>
    </button>
  </div>
  {#if !newer}
    <label class="archive">
      <input type="checkbox" bind:checked={archive} disabled={busy} />Save
      project and carousel files to Shared
    </label>
  {/if}
  <BatchOutput
    {publication}
    {slide}
    time={exportTime}
    {onChange}
    disabled={busy}
  />
  {#if missingFonts.length}<p role="alert">
      {missingMessage(publication, missingFonts)}
    </p>{/if}
  {#if error}<p role="alert">{error}</p>{:else if progress}<p
      class="subtle"
      role="status"
    >
      <progress aria-label="Export progress" value={percent} max="100"
      ></progress>
      {progress}
    </p>{/if}{#if lastExport}<div class="snapshot-actions">
      <button disabled={busy} on:click={onPublish}>
        <Check size={15} />Mark this export published
      </button>
    </div>{/if}<button
    class="history-link"
    disabled={busy}
    on:click={onHistory}
  >
    Publication history
  </button>
</Dialog>

<style>
  .archive {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    margin: 8px 0 14px;
  }
  .archive input {
    width: 15px;
    height: 15px;
    accent-color: var(--ink);
    margin: 0;
  }
  progress {
    display: block;
    width: 100%;
    height: 8px;
    margin: 8px 0;
    accent-color: #245c40;
  }
</style>
