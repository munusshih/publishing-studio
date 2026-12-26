<script>
  export let x = 50,
    y = 50,
    onChange,
    name = 'Crop position';
  const points = [
    ['Center', 50, 50],
    ['Top', 50, 0],
    ['Bottom', 50, 100],
    ['Left', 0, 50],
    ['Right', 100, 50],
    ['Top left', 0, 0],
    ['Top right', 100, 0],
    ['Bottom left', 0, 100],
    ['Bottom right', 100, 100],
  ];
  $: active = points.find((p) => x === p[1] && y === p[2]);
  function choose(label) {
    const [, x, y] = points.find((p) => p[0] === label);
    onChange(x, y);
  }
</script>

<label>
  Position
  <span class="picker">
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="18"
        height="18"
        rx="2"
        stroke="currentColor"
        fill="none"
      />
      {#each [4.5, 10, 15.5] as cx}{#each [4.5, 10, 15.5] as cy}
          <circle {cx} {cy} r=".9" fill="#c4c7bf" />
        {/each}{/each}
      <circle
        cx={4.5 + x * 0.11}
        cy={4.5 + y * 0.11}
        r="2.45"
        fill="currentColor"
      />
    </svg>
    <select
      aria-label={name}
      value={active?.[0] || 'Custom'}
      on:change={(e) => choose(e.currentTarget.value)}
    >
      {#if !active}<option disabled value="Custom">Custom</option>{/if}
      {#each points as [label]}<option value={label}>{label}</option>{/each}
    </select>
  </span>
</label>

<style>
  label,
  .picker {
    display: flex;
    align-items: center;
    position: relative;
  }
  label {
    justify-content: space-between;
    min-height: var(--control-height, 46px);
    font: var(--control);
  }
  .picker {
    width: var(--field-width, 60%);
  }
  svg {
    position: absolute;
    left: 9px;
    pointer-events: none;
  }
  .picker select {
    height: var(--field-height, 34px);
    width: 100% !important;
    padding-left: 35px !important;
    border: 1px solid var(--line);
    border-radius: 4px;
    background-color: var(--paper);
    font: var(--control);
  }
</style>
