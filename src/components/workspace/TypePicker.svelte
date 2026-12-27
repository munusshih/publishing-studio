<script>
  import LayoutGallery from './LayoutGallery.svelte';
  export let slide, publication, resolveAsset, onPick, onPreview, allowProject;
  export let preview = null,
    onAdjust = () => {};
</script>

<div class="type-picker">
  <LayoutGallery
    lettering
    {slide}
    {publication}
    {resolveAsset}
    {preview}
    {onPick}
    {onPreview}
    {onAdjust}
  />
  {#if allowProject && !preview}
    <button class="quiet" on:click={() => onPick('project')}>
      Text template
    </button>
  {/if}
</div>

<style>
  .type-picker {
    margin-bottom: 12px;
    scroll-margin-top: 72px;
  }
  button {
    font: var(--control);
    width: 100%;
    margin-top: 10px;
  }
</style>
