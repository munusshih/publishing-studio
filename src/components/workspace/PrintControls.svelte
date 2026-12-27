<script>
  import ValueSlider from './ValueSlider.svelte';
  import { printStyles, printMovements } from '../../lib/print.js';
  import { drawPaper } from '../../lib/backdrop.js';
  export let paper, photo, edit;
  // Preview the screen at a readable pitch on a small proof. Never generate a full sheet per option.
  function proof(node, options) {
    function draw({ paper, photo, screen }) {
      const c = node.getContext('2d');
      drawPaper(
        c,
        { ...paper, screen, pitch: 10, animated: false },
        paper.colors[1],
        0,
        photo,
        { width: node.width, height: node.height },
      );
    }
    draw(options);
    return { update: draw };
  }
</script>

<div class="screens" role="group" aria-label="Print screen">
  {#each Object.entries(printStyles) as [screen, name]}
    <button
      aria-pressed={(paper.screen ?? 'dots') === screen}
      on:click={() => edit({ screen })}
    >
      <canvas
        width="156"
        height="112"
        use:proof={{ paper, photo, screen }}
        aria-hidden="true"
      ></canvas>{name}
    </button>
  {/each}
</div>
<ValueSlider
  spec={{ label: 'Screen size', min: 6, max: 56, unit: 'px' }}
  value={paper.pitch ?? 10}
  onValue={(pitch) => edit({ pitch })}
/>
<ValueSlider
  spec={{ label: 'Ink coverage', min: 10, max: 180, unit: '%' }}
  value={paper.density ?? 100}
  onValue={(density) => edit({ density })}
/>
{#if paper.animated}
  <div class="moves" role="group" aria-label="Print motion">
    {#each Object.entries(printMovements) as [movement, name]}
      <button
        aria-pressed={(paper.movement ?? 'drift') === movement}
        on:click={() => edit({ movement })}
      >
        {name}
      </button>
    {/each}
  </div>
  <ValueSlider
    spec={{ label: 'Loops', min: 1, max: 4, unit: '' }}
    value={paper.cycles ?? 1}
    onValue={(cycles) => edit({ cycles })}
  />
{/if}

<style>
  .screens,
  .moves {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px 8px;
    margin: 12px 0;
  }
  button {
    padding: 0;
    border: 0;
    background: none;
    font: var(--caption);
    color: var(--muted);
  }
  button:hover,
  button[aria-pressed='true'] {
    color: var(--ink);
  }
  canvas {
    width: 100%;
    display: block;
    margin-bottom: 5px;
    border-radius: 2px;
  }
  [aria-pressed='true'] canvas {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  .moves {
    grid-template-columns: repeat(3, 1fr);
    background: var(--wash, #eeefed);
    padding: 3px;
  }
  .moves button {
    padding: 5px;
  }
  .moves [aria-pressed='true'] {
    background: white;
  }
</style>
