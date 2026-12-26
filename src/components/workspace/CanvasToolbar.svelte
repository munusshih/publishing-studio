<script>
  import { ImagePlus, Shapes, MousePointer2, Globe } from 'lucide-svelte';
  export let onUpload;
  export let onWebsite;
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
    <ImagePlus size={16} /><span>Media</span>
  </button><input
    bind:this={fileInput}
    hidden
    type="file"
    accept="image/svg+xml,image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
    on:change={(e) => {
      onUpload(e.currentTarget.files[0]);
      e.currentTarget.value = '';
    }}
  /><button class="plain-tool" on:click={onLibrary}>
    <Shapes size={16} />Artwork
  </button>{#if onWebsite}<button class="plain-tool" on:click={onWebsite}>
      <Globe size={15} />Website
    </button>{/if}<span class="canvas-scale subtle">
    Fit {Math.round(scale * 100)}%
  </span>
</div>
