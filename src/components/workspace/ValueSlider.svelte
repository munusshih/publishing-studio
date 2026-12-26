<script>
  export let spec,
    value,
    onValue,
    name = null;
  function enter(node) {
    if (node.value !== '')
      onValue(
        Math.round(Math.max(spec.min, Math.min(spec.max, node.valueAsNumber))),
      );
    else node.value = value;
  }
</script>

<div class="parameter">
  <span>{spec.label}</span>
  <input
    type="range"
    aria-label={name || spec.label}
    min={spec.min}
    max={spec.max}
    {value}
    on:input={(e) => onValue(e.currentTarget.valueAsNumber)}
  />
  <label>
    <input
      type="number"
      aria-label={(name || spec.label) + ' value'}
      min={spec.min}
      max={spec.max}
      {value}
      on:change={(e) => enter(e.currentTarget)}
      on:keydown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />{spec.unit}
  </label>
</div>

<style>
  .parameter {
    display: grid;
    grid-template-columns:
      calc(100% - var(--field-width) - 10px) minmax(32px, 1fr)
      60px;
    align-items: center;
    gap: 10px;
    min-height: var(--control-height);
    font: var(--control);
  }
  label {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-inline: 3px 5px;
    min-width: 0;
    font-variant-numeric: tabular-nums;
    background: var(--tint, #f3f4f1);
    height: var(--field-height);
    border-radius: var(--radius);
    gap: 1px;
    color: #545750;
  }
  label:focus-within {
    outline: 1px solid var(--ink);
    background: white;
  }
  input {
    padding: 0;
    margin: 0;
    border: none;
    display: block;
    width: 100%;
    min-width: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: right;
  }
  input[type='number'] {
    appearance: textfield;
    outline: none;
  }
  input::-webkit-inner-spin-button,
  input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  input[type='range'] {
    appearance: none;
    cursor: ew-resize;
    height: 24px;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 2px;
    background: #c9cbc6;
  }
  input[type='range']::-webkit-slider-thumb {
    appearance: none;
    margin-top: -5px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #20211f;
  }
  input[type='range']::-moz-range-track {
    height: 2px;
    background: #c9cbc6;
  }
  input[type='range']::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border: none;
    background: #20211f;
  }
</style>
