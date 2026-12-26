<script>
  import RotateCw from 'lucide-svelte/icons/rotate-cw';
  import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
  export let artwork;
  export let asset;
  export let onChange;
</script>

<section class="artwork-inspector">
  <h3>{asset?.name || asset?.originalName || 'Artwork'}</h3>
  <p class="selection-type">
    {asset?.type === 'image/svg+xml' ? 'Vector artwork' : 'Image'}
  </p>
  <label class="field">
    Scale<input
      type="range"
      min=".25"
      max="2"
      step=".05"
      bind:value={artwork.scale}
      on:input={onChange}
    />
  </label><label class="field">
    Rotation<input
      type="range"
      min="-180"
      max="180"
      step="1"
      bind:value={artwork.rotation}
      on:input={onChange}
    />
  </label>
  <div class="turns">
    {#each [-90, 0, 90] as turn}
      <button
        class="quiet"
        aria-label={turn ? 'Rotate ' + turn + ' degrees' : 'Reset rotation'}
        on:click={() => {
          artwork.rotation =
            turn === 0 ? 0 : ((artwork.rotation + turn + 540) % 360) - 180;
          onChange();
        }}
      >
        {#if turn}<svelte:component
            this={turn < 0 ? RotateCcw : RotateCw}
            size={15}
          />90°{:else}Reset{/if}
      </button>
    {/each}
  </div>
  {#if asset?.type === 'image/svg+xml'}<label class="field color-control">
      Color<input
        type="color"
        value={artwork.color || '#32362b'}
        on:input={(e) => {
          artwork.color = e.currentTarget.value;
          onChange();
        }}
      />
    </label>{/if}
</section>

<style>
  .turns {
    display: flex;
    gap: 6px;
    margin: 0 0 15px;
  }
  .turns button {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 6px 0;
    font-size: 13px;
  }
</style>
