<script>
  import { formats } from '../../lib/size.js';
  export let size = formats.feed;
  import { onDestroy } from 'svelte';
  import { animatedPaper } from '../../lib/backdrop.js';
  import { drawLayout, durationOf } from '../../lib/layouts.js';
  import { samplePosition } from '../../lib/layout-menu.js';
  export let slide = {},
    stills = null,
    photo = null;
  export let paper,
    base,
    hover = false;
  let canvas, frame;
  function paint(canvas, paper, base, hover, slide, stills, photo, size) {
    cancelAnimationFrame(frame);
    const ctx = canvas.getContext('2d', { alpha: false });
    const height = Math.round((canvas.width * size.height) / size.width);
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(
      canvas.width / size.width,
      0,
      0,
      canvas.height / size.height,
      0,
      0,
    );
    const start = performance.now();
    const sample = { ...slide, backdrop: paper };
    const sources = (slide.materials || []).map((m) => stills?.get(m?.assetId));
    const at = sources.length ? samplePosition(sample) : 0;
    const animate =
      hover &&
      paper &&
      animatedPaper(paper) &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    function step(now) {
      const phase = animate ? (at + (now - start) / 6500) % 1 : at;
      drawLayout(
        ctx,
        sample,
        sources,
        base,
        phase * durationOf(sample),
        photo,
        size,
        durationOf(sample) / 2,
      );
      if (animate) frame = requestAnimationFrame(step);
    }
    step(start);
  }
  $: if (canvas) paint(canvas, paper, base, hover, slide, stills, photo, size);
  onDestroy(() => cancelAnimationFrame(frame));
</script>

<canvas bind:this={canvas} width="216" height="270" aria-hidden="true"></canvas>

<style>
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
