<script>
  import Crosshair from 'lucide-svelte/icons/crosshair';
  export let name,
    x = 0,
    y = 0,
    onMove;
  function update(e, axis, limit) {
    const n = Math.round(
      Math.min(limit, Math.max(-limit, e.currentTarget.valueAsNumber || 0)),
    );
    e.currentTarget.value = n;
    onMove(axis === 'X' ? n : x, axis === 'Y' ? n : y);
  }
</script>

<div role="group" aria-label={name + ' position'}>
  {#each [['X', x, 1080], ['Y', y, 1350]] as [axis, value, limit]}
    <label>
      {axis}<input
        type="number"
        aria-label={name + ' ' + axis}
        min={-limit}
        max={limit}
        {value}
        on:keydown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        on:change={(e) => update(e, axis, limit)}
      />
    </label>
  {/each}
  <button
    title="Reset position"
    aria-label={name === 'Layer'
      ? 'Center text layer'
      : 'Reset ' + name.toLowerCase() + ' position'}
    on:click={() => onMove(0, 0)}
  >
    <Crosshair size={16} />
  </button>
</div>

<style>
  div,
  label,
  button {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  div {
    margin: 4px 0;
  }
  button {
    justify-content: center;
    height: 30px;
    width: 30px;
    background: var(--paper);
    border: 1px solid var(--edge);
    color: var(--ink);
    padding: 0;
  }
  button:hover {
    background: var(--surface);
  }
  label {
    min-width: 0;
    flex: 1;
    padding: 0 7px;
    font: var(--caption);
    height: var(--field-height);
    background: var(--tint, #f3f4f1);
    color: var(--muted);
    border-radius: var(--radius);
  }
  input {
    min-width: 0;
    width: 100%;
    font: var(--control);
    color: var(--ink);
    text-align: right;
    border: none;
    background: none;
    padding: 0;
  }
</style>
