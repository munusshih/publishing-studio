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
  <header class="tool-heading">
    <h3>Arrangement</h3>
    <button
      class="tool-action"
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
      <label class="tool-field">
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
</style>
