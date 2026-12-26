<script>
  import Monitor from 'lucide-svelte/icons/monitor';
  import Tablet from 'lucide-svelte/icons/tablet';
  import Smartphone from 'lucide-svelte/icons/smartphone';
  import MousePointerClick from 'lucide-svelte/icons/mouse-pointer-click';
  import ArrowDownToLine from 'lucide-svelte/icons/arrow-down-to-line';
  import Clock from 'lucide-svelte/icons/clock';
  export let viewport, duration, depth, click, page, changeView;
  export let manual = false;
  const views = [
    ['desktop', 'Desktop', Monitor],
    ['portrait', 'Portrait', Tablet],
    ['mobile', 'Phone', Smartphone],
  ];
  $: links = page?.links || [];
  let custom = false;
  $: missing = click && !links.some((l) => l.label === click);
  $: if (click && !missing) custom = false;
</script>

{#if !manual}
  <fieldset class="views">
    <legend>View</legend>
    <div>
      {#each views as [id, label, icon]}
        <button
          type="button"
          aria-pressed={viewport === id}
          on:click={() => changeView(id)}
        >
          <svelte:component this={icon} size={18} strokeWidth={1.65} />{label}
        </button>
      {/each}
    </div>
  </fieldset>

  <label class="step">
    <span><MousePointerClick size={16} />Click a link</span>
    <select
      aria-label="Click a link"
      value={custom || missing ? 'custom' : click ? 'url:' + click : 'none'}
      on:change={(e) => {
        const value = e.currentTarget.value;
        custom = value === 'custom';
        click = value.startsWith('url:') ? value.slice(4) : '';
      }}
    >
      <option value="none">No click</option>
      {#each links as item}
        <option value={'url:' + item.label}>{item.label}</option>
      {/each}
      <option value="custom">
        {missing && !custom ? click : 'Enter link text…'}
      </option>
    </select>
  </label>
  {#if custom || missing}
    <input
      class="custom"
      required
      aria-label="Exact link text"
      maxlength="120"
      placeholder="Exact link text, e.g. About"
      bind:value={click}
    />
    <small>Use the visible text of a link on this site.</small>
  {:else if page && !links.length}
    <small>No same-site links found in this view.</small>
  {:else if !page}
    <small>Load the page to choose from its links.</small>
  {/if}

  <label class="step">
    <span><ArrowDownToLine size={16} />{click ? 'Then scroll' : 'Scroll'}</span>
    <select
      aria-label="Scroll distance"
      value={depth}
      on:change={(e) => (depth = +e.currentTarget.value)}
    >
      <option value={0}>No scrolling</option>
      <option value={25}>One quarter</option>
      <option value={50}>Halfway</option>
      <option value={75}>Three quarters</option>
      <option value={100}>To the end</option>
      {#if depth % 25 !== 0}<option value={depth}>{depth}%</option>{/if}
    </select>
  </label>
  <div class="range">
    <input
      type="range"
      aria-label="Fine-tune scroll"
      min="0"
      max="100"
      step="1"
      bind:value={depth}
    />
    <span>{depth}%</span>
  </div>
{/if}
<label class="step">
  <span><Clock size={16} />Length</span>
  <select aria-label="Clip length" bind:value={duration}>
    {#each [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as seconds}
      <option value={seconds}>{seconds} seconds</option>
    {/each}
  </select>
</label>

<style>
  fieldset {
    padding: 0;
    border: 0;
    margin: 0 0 14px;
    min-width: 0;
  }
  legend {
    padding: 0 0 7px;
    font-weight: 500;
  }
  .views div {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .views button {
    display: grid;
    justify-items: center;
    gap: 5px;
    background: var(--paper);
    border: 1px solid var(--edge);
    color: var(--ink);
    padding: 9px 0;
    font-size: 12px;
  }
  .views button:hover {
    border-color: var(--ink);
  }
  .views [aria-pressed='true'] {
    background: var(--ink);
    color: white;
    border-color: var(--ink);
  }
  label,
  .range,
  label span {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .step {
    justify-content: space-between;
    min-height: 48px;
  }
  select,
  .custom {
    min-width: 0;
    width: 55%;
    border: 1px solid var(--edge);
    font: inherit;
    height: 35px;
    border-radius: 4px;
    background-color: white;
    padding: 0 6px;
    text-overflow: ellipsis;
  }
  .custom {
    width: 100%;
    margin-bottom: 7px;
  }
  small {
    display: block;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.4;
    margin-bottom: 6px;
  }
  .range {
    gap: 12px;
    margin-bottom: 8px;
  }
  .range input {
    min-width: 0;
    margin: 0;
    flex: 1;
    accent-color: var(--ink);
  }
  .range span {
    min-width: 38px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    color: var(--muted);
  }
</style>
