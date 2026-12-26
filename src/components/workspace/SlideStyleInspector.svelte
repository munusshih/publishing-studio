<script>
  import { AlignLeft, AlignCenter, AlignRight } from 'lucide-svelte';
  import { themes, resolveAppearance } from '../../lib/appearance.js';
  import Lettering from './Lettering.svelte';
  import {
    templateFields,
    templateValue,
    setLetters,
  } from '../../lib/lettering.js';
  let field = 'headline';
  $: slide = publication.slides[selected];
  $: together = publication.templateId === 'together';
  $: appearance = {
    typeface: settings.font,
    ink: settings.textColor,
    weight: field === 'headline' ? 3 : 1,
    ...slide.lettering?.[field],
  };
  function restyle(patch) {
    setLetters(
      slide,
      field,
      patch.mode && patch.mode !== 'fill'
        ? { weight: appearance.weight, ...patch }
        : patch,
    );
    apply({});
  }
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
    <span class="sample">
      Theme <span aria-hidden="true">
        {#each themes[settings.theme].backgrounds as color}<i
            style:background={color}
          ></i>{/each}<i style:background={themes[settings.theme].textColor}
        ></i>
      </span>
    </span><select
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
      style:font-family={settings.font === 'serif'
        ? 'Georgia'
        : settings.font === 'sans'
          ? 'Arial'
          : 'Courier'}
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
      style:font-weight={settings.fontWeight}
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
  {#if scope === 'slide' && publication.templateId !== 'media'}
    <details class="field-styles">
      <summary>Text details</summary>
      <label class="field">
        Element<select aria-label="Template element" bind:value={field}>
          {#each Object.entries(templateFields) as [key, name]}
            {#if together || ['headline', 'body', 'brand'].includes(key)}<option
                value={key}
              >
                {name}
              </option>{/if}
          {/each}
        </select>
      </label>
      <Lettering
        name="Element"
        value={appearance}
        italic={false}
        onPatch={restyle}
      />
      {#if slide.lettering?.[field]}<button
          class="plain"
          on:click={() => {
            delete slide.lettering[field];
            apply({});
          }}
        >
          Reset style
        </button>{/if}
      {#if !['headline', 'body'].includes(field)}
        <label class="field">
          {templateFields[field]}<input
            type="text"
            maxlength="1000"
            placeholder="Blank"
            value={templateValue(publication, slide, field)}
            on:input={(e) => {
              slide[field] = e.currentTarget.value;
              apply({});
            }}
          />
        </label>
        {#if slide[field] != null}<button
            class="plain"
            on:click={() => {
              delete slide[field];
              apply({});
            }}
          >
            Restore automatic text
          </button>{/if}
      {/if}
      {#if together}<label class="field">
          Header and footer lines<input
            type="checkbox"
            checked={!slide.templateSettings?.hideRules}
            on:change={(e) => {
              slide.templateSettings = {
                ...slide.templateSettings,
                hideRules: !e.currentTarget.checked,
              };
              apply({});
            }}
          />
        </label>{/if}
    </details>
  {/if}
  {#key publication.slides[selected].id + scope}
    <BackgroundControls
      {publication}
      {library}
      {resolveAsset}
      slide={publication.slides[selected]}
      base={settings.background}
      onApply={background}
      series={scope === 'series'}
      onRestored={() => onApply(scope, {})}
    />
  {/key}
</section>

<style>
  .slide-style-inspector {
    --control: 400 13px/18px var(--font);
    --caption: 400 12px/17px var(--font);
    --field-width: 60%;
    --field-height: 34px;
    --control-height: 46px;
  }
  .field-styles :global(select) {
    min-width: 0;
    border: 1px solid var(--edge);
    border-radius: 4px;
    height: 34px;
    padding: 0 8px;
    background: white;
    font: var(--control);
  }
  .field-styles .plain {
    background: none;
    padding: 4px 0;
    font: var(--caption);
    color: var(--ink);
    text-decoration: underline;
  }
  .field-styles .field {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .field-styles .field select {
    width: 60%;
  }
  .field-styles .field input[type='checkbox'] {
    width: auto;
  }
  .field-styles {
    border-top: 1px solid var(--edge);
    padding: 12px 0;
    font: var(--control);
  }
  .field-styles summary {
    cursor: pointer;
  }
  .field-styles input[type='text'] {
    min-width: 0;
    width: 60%;
  }
  .sample,
  .sample span {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 3px;
  }
  i {
    display: block;
    width: 17px;
    height: 14px;
    border: 1px solid #dedfdb;
    border-radius: 2px;
  }
</style>
