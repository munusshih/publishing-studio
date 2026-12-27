<script>
  import {
    changeMotion,
    cycleStart,
    durationOf,
    framesOf,
    isCarousel,
    isMoving,
    motions,
  } from '../../lib/layouts.js';
  import {
    typeMotions,
    typeDriven,
    typeMotionOf,
    hasPosterText,
  } from '../../lib/poster-motion.js';
  import ValueSlider from './ValueSlider.svelte';
  import { textOnly } from '../../lib/kinetic.js';
  import Curve from './Curve.svelte';
  import Timer from 'lucide-svelte/icons/timer';
  import Gauge from 'lucide-svelte/icons/gauge';
  import Star from 'lucide-svelte/icons/star';
  import LayoutControls from './LayoutControls.svelte';
  import { outputType } from '../../lib/frames.js';
  import { ChevronDown } from 'lucide-svelte';
  export let slide,
    publication,
    time,
    onChange,
    onVariant,
    index,
    onFocusMaterial;
  $: items = slide.materials || [];
  $: count = framesOf(slide).length;
  $: format = outputType(publication, { ...slide, output: undefined });
  const presets = [
    { name: 'Easy', motion: 'smooth', duration: 10, passes: 1 },
    { name: 'Continuous', motion: 'linear', duration: 12, passes: 1 },
    { name: 'Quick cuts', motion: 'steps', duration: 6, passes: 2, rate: 6 },
    { name: 'Slow glide', motion: 'glide', duration: 15, passes: 1 },
  ];
  function usePreset(p) {
    changeMotion(slide, p.motion);
    slide.duration = p.duration;
    slide.passes = p.passes;
    slide.speed = 1;
    delete slide.cutPose;
    slide.transition = undefined;
    if (p.rate) slide.rate = p.rate;
    onChange();
  }

  $: motionReady =
    slide.motion === 'freeze' ||
    isMoving(publication, { ...slide, motion: 'smooth' });
  $: looping =
    textOnly(slide) ||
    (cycleStart(slide) >= 0 &&
      items.slice(cycleStart(slide)).filter(Boolean).length > 1);
  $: shots = items
    .map((material, i) => ({ material, i }))
    .filter(
      ({ material, i }) => material && i >= cycleStart(slide) && i < count,
    );
  $: selected = shots.find((s) => s.i === index) || shots[0];
  function setShot(patch) {
    Object.assign(selected.material, patch);
    onChange();
  }
  $: hasCurve =
    textOnly(slide) ||
    slide.layout === 'pan' ||
    (isCarousel(slide) &&
      slide.layout !== 'shuffle' &&
      (looping || ['chapter', 'ticker'].includes(slide.layout)));
  $: canTimeTransition =
    hasCurve &&
    isCarousel(slide) &&
    !['strip', 'chapter'].includes(slide.layout) &&
    !['glide', 'linear', 'freeze'].includes(slide.motion);
  $: video = publication.assets.some(
    (a) =>
      a.type === 'video/mp4' &&
      (slide.backdrop?.assetId === a.id ||
        items.slice(0, count).some((m) => m?.assetId === a.id)),
  );
  $: motionChoices = {
    smooth: hasCurve ? 'Smooth' : looping && !video ? 'Hard cuts' : 'Normal',
    ...(hasCurve ? { linear: motions.linear, glide: motions.glide } : {}),
    ...(slide.layout === 'shuffle' && looping ? { linear: 'Equal cuts' } : {}),
    ...(video ? { none: motions.none } : {}),
    steps: motions.steps,
    freeze: motions.freeze,
  };
  $: animation = Object.hasOwn(motionChoices, slide.motion || 'none')
    ? slide.motion || 'none'
    : 'smooth';
</script>

<div class="timing">
  <h3>Playback</h3>
  {#if hasPosterText(slide)}
    <label>
      Type motion
      <select
        aria-label="Type motion"
        value={typeMotionOf(slide) || ''}
        on:change={(e) => {
          slide.typeMotion = e.currentTarget.value || undefined;
          if (slide.typeMotion && slide.motion === 'freeze')
            changeMotion(slide, 'smooth');
          onChange();
        }}
      >
        <option value="">Layout only</option>
        {#each Object.entries(typeMotions) as [mode, name]}
          {#if mode === 'reveal' || (typeDriven(slide) && (mode === slide.typeMotion || ((mode !== 'belt' || slide.textLayers?.length) && (mode !== 'pivot' || slide.textLayers?.some((l) => l.rotation)))))}
            <option value={mode}>{name}</option>
          {/if}
        {/each}
      </select>
    </label>
  {/if}
  {#if looping && !textOnly(slide) && hasCurve}
    <label>
      Hold each pose
      <input
        type="checkbox"
        checked={slide.cutPose != null}
        on:change={(e) => {
          slide.cutPose = e.currentTarget.checked ? 0 : undefined;
          onChange();
        }}
      />
    </label>
    {#if slide.cutPose != null}
      <ValueSlider
        spec={{ label: 'Pose', min: 0, max: 99, unit: '%' }}
        value={slide.cutPose}
        onValue={(v) => {
          slide.cutPose = v;
          onChange();
        }}
      />
    {/if}
  {/if}
  {#if items.some(Boolean) && !textOnly(slide) && !looping}
    <ValueSlider
      spec={{ label: 'Detail zoom', min: 0, max: 80, unit: '%' }}
      value={slide.detailZoom || 0}
      onValue={(v) => {
        slide.detailZoom = v || undefined;
        if (v && slide.motion === 'freeze') changeMotion(slide, 'smooth');
        onChange();
      }}
    />
  {/if}
  {#if motionReady}
    <label>
      <span class="axis">
        <Curve
          shape={!hasCurve &&
          looping &&
          ['smooth', 'linear'].includes(animation)
            ? 'cuts'
            : animation}
        />Animation
      </span>
      <select
        aria-label="Animation"
        value={animation}
        on:change={(e) => {
          changeMotion(slide, e.currentTarget.value, time);
          onChange();
        }}
      >
        {#each Object.entries(motionChoices) as [key, label]}<option
            value={key}
          >
            {label}
          </option>{/each}
      </select>
    </label>
  {:else}
    <p class="hint">
      This slide is still. Choose a moving layout or animate the background to
      play it.
    </p>
  {/if}
  {#if slide.motion === 'freeze'}
    <label class="still">
      Frame
      <input
        type="range"
        aria-label="Still frame time"
        min="0"
        max={durationOf(slide) - 0.01}
        step="0.01"
        value={slide.poster ?? 0}
        on:input={(e) => {
          slide.poster = Number(e.currentTarget.value);
          onChange();
        }}
      />
      <output>{(slide.poster ?? 0).toFixed(2)} s</output>
    </label>
  {:else}
    <label>
      <span class="axis"><Timer size={16} />Duration</span><select
        aria-label="Slide duration"
        value={durationOf(slide)}
        on:change={(e) => {
          slide.duration = Number(e.currentTarget.value);
          onChange();
        }}
      >
        {#each Array.from({ length: 28 }, (_, i) => i + 3) as n}<option
            value={n}
          >
            {n} s
          </option>{/each}
      </select>
    </label>
  {/if}
  {#if motionReady}
    {#if slide.motion !== 'freeze'}
      <label>
        <span class="axis"><Gauge size={16} />Speed</span>
        <select
          aria-label="Animation speed"
          value={slide.speed ?? 1}
          on:change={(e) => {
            slide.speed = +e.currentTarget.value;
            onChange();
          }}
        >
          {#each [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4] as speed}
            <option value={speed}>{speed}×</option>
          {/each}
        </select>
      </label>
      {#if (slide.speed || 1) !== 1}<p class="hint">
          {slide.speed < 1
            ? 'Slower playback shows part of the sequence.'
            : 'Playback loops within the selected duration.'}
        </p>{/if}
    {/if}
    {#if slide.motion === 'steps'}
      <label>
        Frame rate
        <select
          aria-label="Frame rate"
          value={slide.rate || 4}
          on:change={(e) => {
            slide.rate = +e.currentTarget.value;
            onChange();
          }}
        >
          {#each [2, 3, 4, 6, 8, 12] as value}<option {value}>
              {value} fps
            </option>{/each}
        </select>
      </label>
    {/if}
    <details class="advanced">
      <summary>More timing options <ChevronDown size={15} /></summary>
      {#if canTimeTransition}
        <label>
          Transition
          <select
            aria-label="Transition time"
            value={slide.transition ?? 0}
            on:change={(e) => {
              slide.transition = +e.currentTarget.value || undefined;
              onChange();
            }}
          >
            <option value={0}>Auto</option>
            {#each [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3] as length}<option
                value={length}
              >
                {length} s
              </option>{/each}
          </select>
        </label>
      {/if}
      {#if looping && slide.motion !== 'freeze'}
        <label>
          Repeats
          <select
            aria-label="Sequence repeats"
            value={slide.passes || 1}
            on:change={(e) => {
              slide.passes = Number(e.currentTarget.value);
              onChange();
            }}
          >
            {#each [1, 2, 3] as n}<option value={n}>
                {n === 1 ? '1 pass' : n + ' passes'}
              </option>{/each}
          </select>
        </label>
      {/if}

      {#if looping && slide.motion !== 'freeze'}<p class="hint">
          Repeats fit inside the duration. Speed affects the whole slide,
          including the background.
        </p>{/if}
      <h4>Timing presets</h4>
      <div class="presets">
        {#each presets.filter((p) => hasCurve || !['linear', 'glide'].includes(p.motion)) as p}
          <button class="quiet" on:click={() => usePreset(p)}>
            <Curve shape={p.motion} />{p.name}<small>
              {motionChoices[p.motion]} / {p.duration}s
            </small>
          </button>
        {/each}
      </div>
    </details>
  {/if}
  <LayoutControls movement {slide} {onVariant} {onChange} />
</div>

{#if looping && shots.length > 1 && slide.motion !== 'freeze' && !(isCarousel(slide) && slide.motion === 'linear')}
  {@const chosen = selected.material}
  <details class="advanced">
    <summary>
      Shot timing <span>
        {chosen.hero ? 'Hero / ' : ''}{(chosen.hold || 1) *
          (chosen.hero ? 2 : 1)}×
      </span><ChevronDown size={15} />
    </summary>
    <label>
      Media
      <select
        aria-label="Shot"
        value={selected.i}
        on:change={(e) => {
          index = +e.currentTarget.value;
          onFocusMaterial(index);
        }}
      >
        {#each shots as { material, i }}
          {@const asset = publication.assets.find(
            (a) => a.id === material.assetId,
          )}
          <option value={i}>
            {i + 1} / {asset?.originalName || asset?.name || 'Media'}
          </option>
        {/each}
      </select>
    </label>
    <label>
      Hold time
      <select
        value={chosen.hold || 1}
        on:change={(e) => setShot({ hold: +e.currentTarget.value })}
      >
        {#each [1, 2, 3, 4, 5, 6, 7, 8] as value}<option {value}>
            {value}×
          </option>{/each}
      </select>
    </label>
    <label>
      <span class="axis"><Star size={15} />Hero shot</span><input
        type="checkbox"
        checked={!!chosen.hero}
        on:change={(e) => setShot({ hero: e.currentTarget.checked })}
      />
    </label>
    <p class="hint">
      {['gallery', 'reel'].includes(slide.layout) && slide.motion !== 'glide'
        ? 'Hero doubles the hold time and brings the photo forward.'
        : 'Hero doubles the hold time for this shot.'}
    </p>
  </details>
{/if}
<div class="output">
  <label>
    Export as
    <select
      aria-label="Slide output"
      value={slide.output || 'auto'}
      on:change={(e) => {
        if (e.currentTarget.value === 'auto') delete slide.output;
        else slide.output = e.currentTarget.value;
        onChange();
      }}
    >
      <option value="auto">Auto ({format.toUpperCase()})</option><option
        value="png"
      >
        PNG
      </option><option value="mp4">MP4</option>
    </select>
  </label>
  {#if slide.output === 'png' && slide.motion !== 'freeze'}
    <button
      class="quiet"
      on:click={() => {
        slide.poster = time;
        onChange();
      }}
    >
      Set frame for batch export
    </button>
    <p class="hint">
      Batch PNG at {(slide.poster || 0).toFixed(1)} s
    </p>
  {/if}
</div>

<style>
  .still input {
    min-width: 0;
    flex: 1;
    accent-color: var(--ink);
  }
  .still output {
    font: var(--caption);
    font-variant-numeric: tabular-nums;
  }
  h3 {
    font: var(--heading);
    line-height: 28px;
    margin: 0 0 7px;
  }
  h4 {
    font: var(--heading);
    margin: 12px 0 8px;
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--control-height);
  }
  .axis {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
  .presets button :global(svg) {
    float: right;
  }
  .output {
    margin-top: 14px;
    border-top: 1px solid var(--line);
    padding-top: 12px;
  }
  .advanced + .output,
  .timing:has(.advanced):not(:has(section)) + .output {
    border: 0;
    margin-top: 0;
  }
  .hint {
    margin: 4px 0 10px;
    font: var(--caption);
    color: #595c55;
  }
  .advanced {
    margin: 8px 0 0;
    border-block: 1px solid var(--line);
  }
  .advanced summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .timing:has(.advanced) :global(section) {
    border-top: 0;
    padding-top: 0;
  }
  .timing :global(section) {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  .timing:has(.advanced):not(:has(section)) + .advanced {
    margin-top: 0;
    border-top: 0;
  }
  .advanced summary span {
    margin-left: auto;
    margin-right: 8px;
  }
  input[type='checkbox'] {
    accent-color: var(--ink);
    width: 16px;
    height: 16px;
    margin: 0;
  }
  .advanced summary::before {
    display: none;
  }
  .advanced[open] summary :global(svg) {
    transform: rotate(180deg);
  }

  .presets {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 18px;
  }
  .presets button {
    text-align: left;
    font-weight: 550;
    padding: 10px 9px;
  }

  .presets small {
    display: block;
    margin-top: 4px;
    font: var(--caption);
  }
  .advanced summary {
    cursor: pointer;
    font: var(--control);
    padding: 0 2px 0 0;
    min-height: var(--control-height);
    color: var(--muted);
  }
</style>
