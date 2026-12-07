<script>
  export let asset;
  export let resolveAsset;
  export let onAdd;
  function drag(e) {
    e.dataTransfer.setData('application/x-studio-asset', asset.id);
    e.dataTransfer.effectAllowed = 'copy';
  }
</script>

<button
  class="asset-tile"
  type="button"
  draggable="true"
  on:dragstart={drag}
  on:click={() => onAdd(asset.id)}
  title={asset.attribution || asset.name}
>
  <img
    src={asset.source === 'library' ? asset.path : resolveAsset(asset)}
    alt=""
    loading="lazy"
  /><span>{asset.name}</span>
</button>
