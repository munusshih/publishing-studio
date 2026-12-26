<script>
  export let name, value, onValue;
  function apply(input) {
    const hex = input.value.trim().replace(/^#/, '');
    if (/^[0-9a-f]{6}$/i.test(hex)) onValue('#' + hex.toLowerCase());
    else input.value = value.toUpperCase();
  }
</script>

<div class="ink">
  <input
    class="hex"
    aria-label={name + ' hex'}
    maxlength="7"
    value={value.toUpperCase()}
    on:change={(e) => apply(e.currentTarget)}
    on:keydown={(e) => {
      if (e.key === 'Escape') {
        e.currentTarget.value = value.toUpperCase();
        e.currentTarget.blur();
      }
      if (e.key === 'Enter') e.currentTarget.blur();
    }}
  />
  <input
    type="color"
    aria-label={name}
    {value}
    on:input={(e) => onValue(e.currentTarget.value)}
  />
</div>

<style>
  .ink {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .hex {
    border: 1px solid transparent;
    background: none;
    min-width: 0;
    width: 72px;
    color: var(--ink);
    text-align: right;
    font: var(--caption);
    font-variant-numeric: tabular-nums;
    padding: 4px 3px;
    text-transform: uppercase;
  }
  .hex:hover,
  .hex:focus {
    border-color: var(--edge);
  }
</style>
