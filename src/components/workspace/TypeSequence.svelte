<script>
  import {
    controlsFor,
    typeFields,
    optionsOf,
    setOptions,
  } from '../../lib/layout-options.js';
  import ValueSlider from './ValueSlider.svelte';
  export let slide, onChange;
  export let resettable = false;
  $: timing = typeFields[slide.layout] || [];
  $: o = optionsOf(slide);
  function set(patch) {
    setOptions(slide, patch);
    onChange();
  }
</script>

{#if resettable}
  <header>
    <h3>Arrangement</h3>
    <button
      disabled={!timing.some((key) => o[key] != null)}
      aria-label="Reset arrangement"
      on:click={() =>
        set(Object.fromEntries(timing.map((key) => [key, undefined])))}
    >
      Reset
    </button>
  </header>
{/if}
<div class="sequence">
  {#each timing as key}
    {@const field = controlsFor[slide.layout][key]}
    {@const value =
      o[key] ??
      (key === 'textDirection' ? o.direction : undefined) ??
      field.value}
    {#if field.choices}
      <label>
        {key === 'direction' ? 'Card direction' : field.label}
        <select
          aria-label={key === 'direction' ? 'Card direction' : field.label}
          {value}
          on:change={(e) => set({ [key]: +e.currentTarget.value })}
        >
          {#each field.choices as choice, j}
            <option value={j}>{choice}</option>
          {/each}
        </select>
      </label>
    {:else}
      <ValueSlider spec={field} {value} onValue={(v) => set({ [key]: v })} />
    {/if}
  {/each}
</div>

<style>
  .sequence {
    display: grid;
    gap: 6px;
    margin: 6px 0 14px;
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--control-height);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h3 {
    margin: 0;
    font: var(--heading);
  }
  button {
    font: var(--control);
    background: none;
    color: var(--ink);
    border: 0;
    padding: 5px 0;
  }
  button:enabled:hover {
    text-decoration: underline;
  }
</style>
