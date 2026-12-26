<script>
  import { onDestroy } from 'svelte';
  import { drawPaper, patterns } from '../../lib/backdrop.js';
  export let paper,
    base,
    hover = false;
  let canvas, frame;
  function paint(canvas, paper, base, hover) {
    cancelAnimationFrame(frame);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.setTransform(canvas.width / 1080, 0, 0, canvas.height / 1350, 0, 0);
    const start = performance.now();
    const animate =
      hover &&
      Object.hasOwn(patterns, paper.style) &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    function step(now) {
      drawPaper(ctx, paper, base, (now - start) / 4500);
      if (animate) frame = requestAnimationFrame(step);
    }
    step(start);
  }
  $: if (canvas) paint(canvas, paper, base, hover);
  onDestroy(() => cancelAnimationFrame(frame));
</script>

<canvas bind:this={canvas} width="160" height="200" aria-hidden="true"></canvas>

<style>
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
