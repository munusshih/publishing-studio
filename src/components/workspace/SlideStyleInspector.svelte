<script>
  import { AlignLeft, AlignCenter, AlignRight } from 'lucide-svelte';
  import { themes, resolveAppearance } from '../../lib/appearance.js';
  import BackgroundControls from './BackgroundControls.svelte';
  export let publication, library, resolveAsset;
  function background(paper, solid, asset, enabled) {
    if (enabled) {
      for (const s of scope === 'series'
        ? publication.slides
        : [publication.slides[selected]]) {
        if (s.motion === 'freeze') s.motion = 'smooth';
        delete s.output;
      }
    }
    if (asset && !publication.assets.some((a) => a.id === asset.id))
      publication.assets.push(structuredClone(asset));
    apply(solid ? { backdrop: paper, background: solid } : { backdrop: paper });
  }
  export let selected;
  export let onApply;
  export let onTheme;
  let scope = 'slide';
  $: settings = resolveAppearance(
    publication,
    scope === 'series'
      ? { ...publication.slides[selected], settings: {} }
      : publication.slides[selected],
  );
  function apply(patch) {
    onApply(scope, patch);
  }
</script>

<section class="slide-style-inspector" aria-label="Slide appearance">
  <h3>Appearance</h3>
  <div class="style-scope">
    <button
      class:active={scope === 'slide'}
      aria-pressed={scope === 'slide'}
      on:click={() => (scope = 'slide')}
    >
      This slide
    </button><button
      class:active={scope === 'series'}
      aria-pressed={scope === 'series'}
      on:click={() => (scope = 'series')}
    >
      Whole series
    </button>
  </div>
  <label class="field">
    Theme<select
      aria-label="Theme"
      value={settings.theme}
      on:change={(e) => onTheme(scope, e.currentTarget.value)}
    >
      {#each Object.entries(themes) as [id, theme]}<option value={id}>
          {theme.name}
        </option>{/each}
    </select>
  </label>
  <label class="field">
    Typeface<select
      value={settings.font}
      on:change={(e) => apply({ font: e.currentTarget.value })}
    >
      <option value="serif">Georgia</option><option value="sans">
        Arial
      </option><option value="mono">Courier</option>
    </select>
  </label>
  <label class="field">
    Text size <span class="range-value">
      {Math.round(settings.typeScale * 100)}%
    </span><input
      type="range"
      min=".8"
      max="1.2"
      step=".05"
      value={settings.typeScale}
      on:input={(e) => apply({ typeScale: Number(e.currentTarget.value) })}
    />
  </label>
  <label class="field">
    Weight<select
      value={settings.fontWeight}
      on:change={(e) => apply({ fontWeight: Number(e.currentTarget.value) })}
    >
      <option value={400}>Regular</option><option value={700}>Bold</option>
    </select>
  </label>
  <div class="alignment-controls" role="group" aria-label="Text alignment">
    {#each [['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as [value, icon]}<button
        class:active={settings.textAlign === value}
        aria-pressed={settings.textAlign === value}
        aria-label={`Align ${value}`}
        on:click={() => apply({ textAlign: value })}
      >
        <svelte:component this={icon} size={16} />
      </button>{/each}
  </div>
  <label class="field color-control">
    Text color<input
      aria-label="Text color"
      type="color"
      value={settings.textColor}
      on:input={(e) => apply({ textColor: e.currentTarget.value })}
    />
  </label>
  {#key publication.slides[selected].id + scope}
    <BackgroundControls
      {publication}
      {library}
      {resolveAsset}
      slide={publication.slides[selected]}
      base={settings.background}
      onApply={background}
    />
  {/key}
</section>
