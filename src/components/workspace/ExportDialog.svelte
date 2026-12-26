<script>
  import { sizeOf } from '../../lib/size.js';
  export let publication;
  $: size = sizeOf(publication);
  import Dialog from './Dialog.svelte';
  import { Download, Check } from 'lucide-svelte';
  export let busy = false;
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
  let dialog, selected;
  $: selected = format;
  export function showModal() {
    selected = format;
    dialog.showModal();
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
      disabled={busy}
      on:click={() => onDownload(selected)}
    >
      <Download size={18} /><span>
        Selected slide<small>
          {selected.toUpperCase()} / {size.width} × {size.height}
        </small>
      </span>
    </button><button
      class="quiet export-choice"
      disabled={busy}
      on:click={onExport}
    >
      <Download size={18} /><span>
        Entire carousel<small>Ordered files using each slide’s output</small>
      </span>
    </button>
  </div>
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
  progress {
    display: block;
    width: 100%;
    height: 8px;
    margin: 8px 0;
    accent-color: #245c40;
  }
</style>
