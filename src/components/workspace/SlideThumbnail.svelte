<script>
  import { sizeOf } from '../../lib/size.js';
  import { mediaLayout } from '../../lib/layouts.js';
  import MediaPlayer from './MediaPlayer.svelte';
  import { onMount, onDestroy } from 'svelte';
  import { mountPreview } from '../../lib/preview.js';
  export let publication;
  export let slide;
  export let resolveAsset;
  export let palettes;
  let host,
    ready = false,
    preview,
    observer,
    version = 0,
    timer;
  $: signature = JSON.stringify({
    slide,
    canvas: publication.canvas,
    settings: publication.settings,
    credits: publication.credits,
    headline: publication.headline,
    body: publication.body,
  });
  $: if (ready && signature && !mediaLayout(slide)) {
    clearTimeout(timer);
    timer = setTimeout(render, 70);
  }
  onMount(() => {
    ready = true;
    observer = new ResizeObserver(() => {
      if (preview)
        preview.root.style.transform = `scale(${host.clientWidth / sizeOf(publication).width})`;
    });
    if (host) observer.observe(host);
  });
  onDestroy(() => {
    version++;
    clearTimeout(timer);
    observer?.disconnect();
    preview?.destroy();
  });
  async function render() {
    const current = ++version;
    try {
      const content = structuredClone(publication),
        item = {
          ...content.slides.find((s) => s.id === slide.id),
          ...structuredClone(slide),
        },
        staging = document.createElement('div');
      const next = await mountPreview(
        staging,
        {
          content,
          slide: item,
          format: 'feed',
          settings: { ...content.settings, ...item.settings },
          resolveAsset,
        },
        palettes,
        { scaled: false },
      );
      if (current !== version) {
        next.destroy();
        return;
      }
      preview?.destroy();
      host.replaceChildren(next.root);
      next.root.style.transform = `scale(${host.clientWidth / sizeOf(publication).width})`;
      preview = next;
      await next.renderAt(0);
    } catch {
      host.textContent = 'Preview unavailable';
    }
  }
</script>

{#if mediaLayout(slide)}
  <span class="thumbnail-host" aria-hidden="true">
    <MediaPlayer {publication} {slide} {resolveAsset} thumbnail />
  </span>
{:else}
  <span class="thumbnail-host" bind:this={host} aria-hidden="true"></span>
{/if}
