<script>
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
  </label>{#if asset?.type === 'image/svg+xml'}<label
      class="field color-control"
    >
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
