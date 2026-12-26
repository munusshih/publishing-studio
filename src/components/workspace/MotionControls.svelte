<script>
  import {
    cycleStart,
    durationOf,
    framesOf,
    isCarousel,
    isMoving,
    motions,
  } from '../../lib/layouts.js';
  import { outputType } from '../../lib/frames.js';
  import { ChevronDown } from 'lucide-svelte';
  export let slide, publication, time, onChange;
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
    slide.motion = p.motion;
    slide.duration = p.duration;
    slide.passes = p.passes;
    slide.speed = 1;
    slide.transition = undefined;
    if (p.rate) slide.rate = p.rate;
    onChange();
  }

  $: motionReady =
    slide.motion === 'freeze' ||
    isMoving(publication, { ...slide, motion: 'smooth' });
  $: looping =
    cycleStart(slide) >= 0 &&
    items.slice(cycleStart(slide)).filter(Boolean).length > 1;
  $: hasCurve =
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
  {#if motionReady}
    <label>
      Animation
      <select
        aria-label="Animation"
        value={animation}
        on:change={(e) => {
          slide.motion = e.currentTarget.value;
          if (slide.motion === 'freeze') slide.poster = time;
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
  <label>
    Duration<select
      aria-label="Slide duration"
      value={durationOf(slide)}
      on:change={(e) => {
        slide.duration = Number(e.currentTarget.value);
        onChange();
      }}
    >
      {#each Array.from({ length: 28 }, (_, i) => i + 3) as n}<option value={n}>
          {n} s
        </option>{/each}
    </select>
  </label>
  {#if motionReady}
    {#if slide.motion !== 'freeze'}
      <label>
        Speed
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
            {p.name}<small>{motionChoices[p.motion]} / {p.duration}s</small>
          </button>
        {/each}
      </div>
    </details>
  {/if}
</div>

<div class="output">
  <label>
    Output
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
  h3 {
    font: 600 15px/28px var(--font);
    letter-spacing: -0.025em;
    margin: 0 0 7px;
  }
  h4 {
    font: 500 12px var(--font);
    margin: 12px 0 8px;
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
  }
  .output {
    margin-top: 10px;
  }
  .hint {
    margin: 4px 0 10px;
    font: 12px/1.4 var(--font);
    color: #595c55;
  }
  .advanced {
    margin: 8px 0 0;
    border-block: 1px solid var(--line);
  }
  .advanced summary {
    justify-content: space-between;
  }
  .advanced summary::before {
    display: none;
  }
  .advanced[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  select {
    min-width: 0;
    padding: 5px 7px;
    border-radius: var(--radius);
    width: 55%;
    background: white;
    border: 1px solid var(--edge);
    font-size: 12px;
    height: 34px;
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
    font-size: 10px;
  }
  .advanced summary {
    font-size: 12px;
    font-weight: 550;
    padding: 13px 0;
    color: var(--ink);
  }
</style>
