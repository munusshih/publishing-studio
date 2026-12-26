<script>
  import { photoFilters } from '../../lib/photo-filters.js';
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
      Apply to all photos
    </button>
  {/if}
</div>
<div class="looks" role="group" aria-label="Photo filter">
  {#each Object.entries(photoFilters) as [key, [name, filter]]}
    <button aria-pressed={look === key} on:click={() => change(key, false)}>
      <img {src} alt="" draggable="false" style:filter />
      {name}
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
  .looks img {
    display: block;
    width: 100%;
    aspect-ratio: 1.12;
    object-fit: cover;
    margin: 0 0 7px;
    border-radius: 2px;
  }
  .looks button[aria-pressed='true'] img {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
</style>
