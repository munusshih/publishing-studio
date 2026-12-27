<script>
  import {
    photoFilters,
    thumbnail,
    transfer,
  } from '../../lib/photo-filters.js';
  const short = {
    original: 'None',
    cyan: 'Cyan',
    press: 'Riso',
    heat: 'Heat',
    split: 'RGB',
  };
  export let src,
    look = 'original',
    multiple,
    change;
</script>

<header class="tool-heading subgroup">
  <h3>Filter</h3>
  {#if multiple}
    <button
      class="tool-action"
      aria-label="Apply filter to all photos on this slide"
      title="Apply filter to all photos on this slide"
      on:click={() => change(look, true)}
    >
      Apply to all
    </button>
  {/if}
</header>
<div class="looks tool-previews" role="group" aria-label="Photo filter">
  {#each Object.entries(photoFilters) as [key, [name, filter]]}
    <button
      aria-label={name}
      title={name}
      aria-pressed={look === key}
      on:click={() => change(key, false)}
    >
      {#if filter}<img {src} alt="" draggable="false" style:filter />
      {:else if transfer(key)}
        {@const stops = transfer(key)}
        <svg aria-hidden="true" viewBox="0 0 112 100">
          <defs>
            <filter id={'social-' + key} color-interpolation-filters="sRGB">
              <feColorMatrix type="saturate" values="0" />
              <feComponentTransfer>
                <feFuncR
                  type="table"
                  tableValues={stops.map((s) => s[0] / 255).join(' ')}
                />
                <feFuncG
                  type="table"
                  tableValues={stops.map((s) => s[1] / 255).join(' ')}
                />
                <feFuncB
                  type="table"
                  tableValues={stops.map((s) => s[2] / 255).join(' ')}
                />
              </feComponentTransfer>
            </filter>
          </defs>
          <image
            href={src}
            width="112"
            height="100"
            preserveAspectRatio="xMidYMid slice"
            filter={'url(#social-' + key + ')'}
          />
        </svg>
      {:else}<canvas
          width="156"
          height="140"
          aria-hidden="true"
          use:thumbnail={{ src, look: key }}
        ></canvas>{/if}
      {short[key] || name}
    </button>
  {/each}
</div>

<style>
  .looks {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 14px;
  }
  .looks :is(img, canvas, svg) {
    display: block;
    width: 100%;
    aspect-ratio: 1.12;
    object-fit: cover;
    height: auto;
  }
</style>
