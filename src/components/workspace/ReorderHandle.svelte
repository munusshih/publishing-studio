<script>
  import GripVertical from 'lucide-svelte/icons/grip-vertical';
  export let label,
    disabled = false;
</script>

<button
  type="button"
  class="handle"
  {disabled}
  aria-label={'Reorder ' + label}
  title="Drag to move or use the up and down keys"
>
  <GripVertical size={15} />
</button>

<style>
  .handle {
    border: none;
    color: #73786f;
    cursor: grab;
    display: grid;
    place-items: center;
    background: none;
    padding: 0 3px;
    min-width: 22px;
    height: 100%;
    min-height: 32px;
    touch-action: none;
  }
  .handle:hover {
    background: #e6eae3;
    color: #121412;
  }
  .handle:active {
    cursor: grabbing;
  }
  :global([data-reorder].dragging) {
    background: #e5ece3;
    border-style: dashed;
  }
  :global([data-reorder].before) {
    box-shadow: inset 0 3px #39794f;
  }
  :global([data-reorder].after) {
    box-shadow: inset 0 -3px #39794f;
  }
</style>
