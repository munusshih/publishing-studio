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

<div class="heading">
  <h3>Filter</h3>
  {#if multiple}
    <button
      class="apply"
      aria-label="Apply filter to all photos on this slide"
      title="Apply filter to all photos on this slide"
      on:click={() => change(look, true)}
    >
      Apply all
    </button>
  {/if}
</div>
<div class="looks" role="group" aria-label="Photo filter">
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
  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 16px 0 8px;
  }
  h3 {
    margin: 0;
    font: var(--heading);
  }
  button {
    background: none;
    border: 0;
    color: var(--muted);
    font: var(--caption);
    white-space: nowrap;
    padding: 0;
  }
  button:hover,
  .looks button[aria-pressed='true'] {
    color: var(--ink);
  }
  .apply {
    padding: 4px 0;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .looks {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 14px;
  }
  .looks :is(img, canvas, svg) {
    display: block;
    width: 100%;
    aspect-ratio: 1.12;
    object-fit: cover;
    margin: 0 0 7px;
    border-radius: 2px;
  }
  .looks button[aria-pressed='true'] :is(img, canvas, svg) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
</style>
