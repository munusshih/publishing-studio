<script>
  import { outputType } from '../../lib/frames.js';
  import { mediaLayout } from '../../lib/layouts.js';
  import ChevronDown from 'lucide-svelte/icons/chevron-down';
  export let publication,
    slide,
    time,
    onChange,
    disabled = false;
  $: number = String(publication.slides.indexOf(slide) + 1).padStart(2, '0');
  $: automatic =
    slide && outputType(publication, { ...slide, output: undefined });
  function format(value) {
    if (value === 'auto') delete slide.output;
    else slide.output = value;
    onChange();
  }
</script>

{#if slide && mediaLayout(slide) && publication.slides.length > 1}
  <details>
    <summary>
      Slide {number} in batch<span>
        {slide.output?.toUpperCase() ||
          'Auto (' + automatic.toUpperCase() + ')'}<ChevronDown size={14} />
      </span>
    </summary>
    <label>
      Saved format
      <select
        aria-label="Slide output"
        value={slide.output || 'auto'}
        {disabled}
        on:change={(e) => format(e.currentTarget.value)}
      >
        <option value="auto">Auto ({automatic.toUpperCase()})</option>
        <option value="png">PNG</option>
        <option value="mp4">MP4</option>
      </select>
    </label>
    {#if slide.output === 'png' && slide.motion !== 'freeze'}
      <div>
        PNG at {(slide.poster || 0).toFixed(1)} s
        <button
          class="quiet"
          {disabled}
          on:click={() => {
            slide.poster = time;
            onChange();
          }}
        >
          Use current frame ({time.toFixed(1)} s)
        </button>
      </div>
    {/if}
  </details>
{/if}

<style>
  details {
    font: inherit;
    margin: 8px 0;
    padding: 0;
    border: 0;
  }
  summary,
  label,
  div,
  span {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  summary {
    cursor: pointer;
    min-height: 36px;
    padding: 0;
    color: inherit;
    font: inherit;
  }
  summary:before {
    display: none;
  }
  summary span {
    color: var(--muted);
  }
  details[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  label,
  div {
    margin: 6px 0;
    font-size: 13px;
  }
  select,
  button {
    font-size: 13px;
    min-height: 34px;
  }
</style>
