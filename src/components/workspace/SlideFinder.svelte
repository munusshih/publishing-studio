<script>
  import { tick } from 'svelte';
  import { Search, Check } from 'lucide-svelte';
  import Dialog from './Dialog.svelte';
  import { layouts } from '../../lib/layouts.js';
  export let slides, selected, go, pause;
  let dialog,
    input,
    results,
    query = '',
    entries = [];
  const number = (i) => String(i + 1).padStart(2, '0');
  const clean = (t) => t.trim().toLowerCase().replace(/\s+/g, ' ');
  function describe(s, i) {
    const layout = layouts[s.layout]?.name || 'Slide';
    const subject = s.alt?.split(' / ').at(-1);
    const layers = s.textLayers?.map((l) => l.text) || [];
    const label =
      subject ||
      s.motionText ||
      s.headline ||
      layers[0] ||
      s.textCards?.[0] ||
      layout;
    const text = clean(
      [
        layout,
        label,
        s.alt,
        s.motionText,
        s.headline,
        s.body,
        ...layers,
        ...(s.textCards || []),
        ...(s.materials || []).map((m) => m?.label),
      ].join(' '),
    );
    return { i, layout, label, text };
  }
  $: term = clean(query);
  $: matches = entries.filter(
    ({ i, text }) =>
      !term ||
      (/^\d{1,3}$/.test(term) ? Number(term) === i + 1 : text.includes(term)),
  );
  $: if (results && matches) results.scrollTop = 0;

  async function open() {
    pause();
    query = '';
    entries = slides.map(describe);
    dialog.showModal();
    await tick();
    input.focus();
    // Scroll only the results. The dialog lives in the sticky slide rail.
    const current = results.querySelector('[aria-current=true]');
    if (current)
      results.scrollTop =
        current.offsetTop - (results.clientHeight - current.offsetHeight) / 2;
  }
  function choose(i) {
    dialog.close();
    go(i);
  }
  function navigate(event) {
    if (event.isComposing) return;
    if (event.key === 'Enter' && event.target === input) {
      event.preventDefault();
      if (term && matches.length) choose(matches[0].i);
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const row = event.target;
    if (row === input) {
      if (event.key === 'ArrowDown')
        (term
          ? results.firstElementChild
          : results.querySelector('[aria-current=true]')
        )?.focus();
    } else if (event.key === 'ArrowUp')
      (row.previousElementSibling || input).focus();
    else row.nextElementSibling?.focus();
  }
</script>

<button
  class="jump"
  aria-label="Jump to slide"
  title="Find a slide"
  on:click={open}
>
  {number(selected)}<Search size={14} />
</button>
<Dialog on:close title="Find a slide" bind:this={dialog}>
  <div
    class="finder"
    role="group"
    aria-label="Find a slide"
    on:keydown={navigate}
  >
    <input
      type="search"
      aria-label="Search slides"
      placeholder="Search slides by number, layout or text"
      bind:this={input}
      bind:value={query}
    />
    <div class="results" bind:this={results}>
      {#each matches as { i, label, layout } (i)}
        <button
          aria-current={selected === i ? 'true' : undefined}
          on:click={() => choose(i)}
        >
          <span>{number(i)}</span>
          <strong>{label}</strong>
          {#if layout !== label}<span class="name">{layout}</span>{/if}
          {#if selected === i}<Check size={14} />{/if}
        </button>
      {:else}
        <p role="status">No matching slides</p>
      {/each}
    </div>
  </div>
</Dialog>

<style>
  .jump {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    height: 32px;
    padding: 0 4px;
    cursor: pointer;
    border-radius: 4px;
  }
  .jump:hover,
  .results button:hover,
  .results button[aria-current] {
    background: var(--surface);
  }
  .finder {
    min-width: 0;
  }
  input {
    width: 100%;
    height: 40px;
    box-sizing: border-box;
    padding: 0 10px;
    font-size: 14px;
  }
  .results {
    position: relative;
    margin-top: 12px;
    height: min(50dvh, 390px);
    overflow: auto;
    overscroll-behavior: contain;
  }
  .results button {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 42px;
    padding: 8px 10px;
    border-radius: 4px;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-align: left;
    border: 0;
    outline-offset: -2px;
  }
  .results strong {
    flex: 1;
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 500;
  }
  .results span,
  p {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: #575952;
  }
  p {
    text-align: center;
    padding: 18px;
  }
  @media (max-width: 1150px) {
    .jump {
      font-size: 12px;
      width: 44px;
      gap: 4px;
    }
  }
</style>
