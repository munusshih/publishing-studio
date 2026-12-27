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

<div class="screens tool-previews" role="group" aria-label="Print screen">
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
  <div class="moves tool-choices" role="group" aria-label="Print motion">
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
  .screens {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px 8px;
    margin: 12px 0;
  }
  .moves {
    margin: 12px 0;
  }
</style>
