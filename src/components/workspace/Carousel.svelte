<script>
  import { sizeOf } from '../../lib/size.js';
  import CanvasToolbar from './CanvasToolbar.svelte';
  export let onUpload;
  export let onWebsite;
  export let onLibrary;
  let scale = 1;
  import { onMount, onDestroy } from 'svelte';
  import { mountPreview } from '../../lib/preview.js';
  import { attachCanvasControls } from '../../lib/canvas-controls.js';
  export let publication;
  export let selected = 0;
  export let tick = 0;
  export let resolveAsset;
  export let palettes;
  export let onError;
  export let selectedArtworkId = null;
  export let onDirect, onMoveText;
  export let onArtworkSelect;
  export let onArtworkTransform;
  export let onArtworkDelete;
  export let onAssetDrop;
  let host,
    stage,
    ready = false,
    preview,
    observer,
    detach,
    version = 0,
    queue = Promise.resolve();
  onMount(() => {
    ready = true;
    observer = new ResizeObserver(resize);
    observer.observe(host);
    observer.observe(stage);
  });
  $: if (ready && publication) resize();
  function resize() {
    const size = sizeOf(publication);
    const style = getComputedStyle(stage);
    const width =
      stage.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
    const height =
      stage.clientHeight -
      parseFloat(style.paddingTop) -
      parseFloat(style.paddingBottom);
    host.style.width = `${Math.max(80, Math.min(width, (height * size.width) / size.height))}px`;
    scale = host.clientWidth / size.width;
    if (preview) preview.root.style.transform = `scale(${scale})`;
  }
  onDestroy(() => {
    version++;
    observer?.disconnect();
    detach?.();
    preview?.destroy();
  });
  $: if (ready && publication && selected >= 0 && tick >= 0) refresh();
  function refresh() {
    if (
      host?.contains(document.activeElement) &&
      document.activeElement.isContentEditable
    )
      return;
    const current = ++version,
      content = structuredClone(publication),
      slide = content.slides[selected];
    queue = queue
      .catch(() => {})
      .then(async () => {
        if (current !== version) return;
        const staging = document.createElement('div');
        const next = await mountPreview(
          staging,
          {
            content,
            slide,
            format: 'feed',
            settings: { ...content.settings, ...slide.settings },
            resolveAsset,
          },
          palettes,
          { scaled: false },
        );
        if (
          current !== version ||
          (host.contains(document.activeElement) &&
            document.activeElement.isContentEditable)
        ) {
          next.destroy();
          return;
        }
        detach?.();
        preview?.destroy();
        host.replaceChildren(next.root);
        next.root.style.transform = `scale(${host.clientWidth / sizeOf(publication).width})`;
        preview = next;
        await preview.renderAt(0);
        if (current === version) next.playPaper();
        if (selectedArtworkId)
          next.root
            .querySelector(`[data-artwork-id="${selectedArtworkId}"]`)
            ?.classList.add('artwork-selected');
        detach = attachCanvasControls(next.root, slide, {
          onSelect: onArtworkSelect,
          onTransform: onArtworkTransform,
          onText: onDirect,
          onMoveText,
          onDelete: onArtworkDelete,
        });
      })
      .catch(onError);
  }
  function drop(e) {
    e.preventDefault();
    if (e.dataTransfer.files.length) {
      onUpload(e.dataTransfer.files[0]);
      return;
    }
    const id = e.dataTransfer.getData('application/x-studio-asset');
    if (!id || !preview) return;
    const rect = preview.root.getBoundingClientRect();
    onAssetDrop(id, {
      x: ((e.clientX - rect.left) * 1080) / rect.width - 150,
      y: ((e.clientY - rect.top) * 1350) / rect.height - 150,
    });
  }
  function blur() {
    setTimeout(() => {
      if (!host.contains(document.activeElement)) refresh();
    }, 0);
  }
</script>

<section class="preview-panel" aria-label="Publication preview">
  <CanvasToolbar
    {onUpload}
    {onWebsite}
    {onLibrary}
    {scale}
    onDeselect={() => onArtworkSelect(null)}
  />
  <div
    bind:this={stage}
    class="preview-stage"
    on:dragover|preventDefault={() => {}}
    on:drop={drop}
    on:focusout={blur}
  >
    <div bind:this={host} class="preview-viewport" data-format="feed"></div>
  </div>
</section>
