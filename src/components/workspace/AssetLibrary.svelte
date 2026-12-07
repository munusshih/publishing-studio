<script>
  import { libraryAssets } from '../../lib/asset-library.js';
  import AssetTile from './AssetTile.svelte';
  export let uploads = [];
  export let resolveAsset;
  export let onAdd;
  let query = '',
    collection = 'All';
  $: assets = [
    ...libraryAssets,
    ...uploads.map((a) => ({
      ...a,
      name: a.name || a.originalName,
      collection: 'Uploads',
    })),
  ].filter(
    (a) =>
      (collection === 'All' || a.collection === collection) &&
      a.name.toLowerCase().includes(query.toLowerCase()),
  );
</script>

<section class="asset-library" aria-label="Artwork library">
  <input
    class="asset-search"
    type="search"
    aria-label="Search artwork"
    placeholder="Search artwork…"
    bind:value={query}
  /><select aria-label="Asset collection" bind:value={collection}>
    <option>All</option><option>Protocol</option><option>
      CoAssembly
    </option><option>Uploads</option>
  </select>
  <div class="asset-grid">
    {#each assets as asset}<AssetTile {asset} {resolveAsset} {onAdd} />{/each}
  </div>
</section>
