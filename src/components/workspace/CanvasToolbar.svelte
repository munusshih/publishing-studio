<script>
  import { ImagePlus, Shapes, MousePointer2 } from 'lucide-svelte';
  export let onUpload;
  export let onLibrary;
  export let onDeselect;
  export let scale = 1;
  let fileInput;
</script>

<div class="canvas-toolbar" aria-label="Canvas tools">
  <button
    class="tool-indicator"
    aria-label="Selection tool"
    title="Select"
    on:click={onDeselect}
  >
    <MousePointer2 size={16} />
  </button><span class="toolbar-divider"></span><button
    class="plain-tool"
    aria-label="Insert image or SVG"
    on:click={() => fileInput.click()}
  >
    <ImagePlus size={16} /><span>Image</span>
  </button><input
    bind:this={fileInput}
    hidden
    type="file"
    accept="image/svg+xml,image/jpeg,image/png,image/webp"
    on:change={(e) => {
      onUpload(e.currentTarget.files[0]);
      e.currentTarget.value = '';
    }}
  /><button class="plain-tool" on:click={onLibrary}>
    <Shapes size={16} />Artwork
  </button><span class="canvas-scale subtle">
    Fit {Math.round(scale * 100)}%
  </span>
</div>
