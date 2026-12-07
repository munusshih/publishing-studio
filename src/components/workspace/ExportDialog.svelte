<script>
  import Dialog from './Dialog.svelte';
  import { Download, Check } from 'lucide-svelte';
  export let busy = false;
  export let lastExport = null;
  export let progress = '';
  export let onDownload;
  export let onExport;
  export let onPublish;
  export let onHistory;
  let dialog;
  export function showModal() {
    dialog.showModal();
  }
  export function close() {
    dialog.close();
  }
</script>

<Dialog bind:this={dialog} title="Export">
  <div class="export-choices">
    <button class="quiet export-choice" disabled={busy} on:click={onDownload}>
      <Download size={18} /><span>
        Selected slide<small>JPEG / 1080 × 1350</small>
      </span>
    </button><button
      class="quiet export-choice"
      disabled={busy}
      on:click={onExport}
    >
      <Download size={18} /><span>
        Entire carousel<small>Ordered JPEGs in a ZIP</small>
      </span>
    </button>
  </div>
  {#if progress}<p class="subtle" role="status">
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
