<script>
  import {
    reveals,
    tickerMotions,
    typeDriven,
    typeMotionOf,
    typeMotions,
  } from '../../lib/poster-motion.js';
  export let slide,
    target,
    onValue,
    index = 0;
  $: layer = target.startsWith('layer')
    ? slide.textLayers?.[Number(target.slice(5))]
    : null;
  $: expressive = typeDriven(slide) && (layer || target === 'title');
  $: value = typeMotionOf(slide, target, index) || 'none';
  $: choices =
    slide.layout === 'ticker' && target === 'title'
      ? { ...reveals, ...tickerMotions }
      : expressive
        ? typeMotions
        : reveals;
  $: mixed =
    target === 'cards' &&
    slide.textCards?.some(
      (_, i) => (typeMotionOf(slide, 'card' + i) || 'none') !== value,
    );
  $: options = Object.entries(choices).filter(
    ([mode]) =>
      mode === value ||
      ((mode !== 'belt' || layer) && (mode !== 'pivot' || layer?.rotation)),
  );
</script>

<label>
  Type motion
  <select
    aria-label="Type motion"
    value={mixed ? 'mixed' : value}
    on:change={(e) => onValue(e.currentTarget.value)}
  >
    {#if mixed}<option disabled value="mixed">Mixed</option>{/if}
    <option value="none">No effect</option>
    {#each options as [mode, label]}
      <option value={mode}>{label}</option>
    {/each}
  </select>
</label>
{#if slide.motion === 'freeze' && value !== 'none'}
  <p>Motion pauses while the slide is frozen.</p>
{/if}

<style>
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--control-height);
    margin-top: 8px;
  }
  p {
    font: var(--caption);
    color: var(--muted);
    margin: 4px 0 0;
  }
</style>
