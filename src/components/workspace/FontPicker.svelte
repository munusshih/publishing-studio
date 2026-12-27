<script>
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';
  import { onDestroy, getContext, tick } from 'svelte';
  import {
    Search,
    Star,
    ChevronRight,
    ChevronDown,
    Check,
    Monitor,
    X,
  } from 'lucide-svelte';
  import {
    faces,
    openFaces,
    fontFamily,
    fontName,
    chineseFaces,
    groupFonts,
    fontRows,
    searchFonts,
  } from '../../lib/fonts.js';
  import { loadFace, releaseUnusedFonts } from '../../lib/display-fonts.js';
  import {
    filters,
    library,
    preferences,
    requestFonts,
  } from '../../lib/font-library.js';
  export let target, value, name, onPick;
  export let template = false;
  export let context = getContext('fontPicker');
  const mac = context.local,
    device =
      mac || /Mac/.test(navigator.platform) ? 'On this Mac' : 'On this device';
  const supports = mac || !!window.queryLocalFonts;
  const curated = [
    ...Object.keys(faces),
    ...(/Mac/.test(navigator.platform) || mac ? chineseFaces : []),
  ];
  let trigger,
    menu,
    search,
    scroller,
    open = false,
    query = '',
    filter = 'All fonts',
    expanded = '',
    error = '',
    pending = false,
    missing = false;
  let recent = [],
    starred = [],
    project = [],
    installed = [],
    hot = -1,
    scroll = 0;
  const rowHeight = 39,
    windowSize = 20;
  let pinned = new Set(),
    previewTimer,
    trying = '';
  const inView = new Set();
  function prune() {
    if (open) releaseUnusedFonts(new Set([...pinned, ...inView]), trying);
  }
  let generation = 0,
    statusVersion = 0;
  $: check(value);
  async function check(id) {
    const version = ++statusVersion;
    const ok = await loadFace(id);
    if (version === statusVersion) missing = !ok;
  }
  $: list =
    filter === 'Open source'
      ? openFaces
      : filter === 'In this project'
        ? project
        : filter === 'Favorites'
          ? starred
          : filter === 'Recent'
            ? recent
            : [...recent, ...starred, ...project, ...curated];
  $: groups = !open
    ? []
    : filter === 'Installed'
      ? installed
      : groupFonts(list, template, filter === 'All fonts' ? installed : []);
  $: hits = searchFonts(groups, query);
  $: rows = fontRows(hits, expanded, query.trim() ? null : value);
  $: start = Math.max(
    0,
    Math.min(rows.length - windowSize, Math.floor(scroll / rowHeight) - 4),
  );
  $: visible = Array.from(
    { length: Math.min(windowSize, rows.length) },
    (_, i) => rows.row(start + i),
  );
  function position() {
    if (!open) return;
    const b = trigger.getBoundingClientRect(),
      width = Math.min(innerWidth - 20, 326);
    const left = Math.min(
      innerWidth - width - 10,
      Math.max(10, b.right - width),
    );
    const top = Math.max(
      10,
      Math.min(b.bottom + 5, innerHeight - menu.offsetHeight - 10),
    );
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }
  async function reveal() {
    if (open) {
      dismiss();
      return;
    }
    recent = preferences('recent');
    starred = preferences('favorites');
    project = context.used();
    pinned = new Set([...project, value]);
    releaseUnusedFonts(pinned);
    installed = library.installed;
    filter = library.filter;
    query = '';
    expanded = '';
    scroll = 0;
    hot = -1;
    error = '';
    open = true;
    await tick();
    menu.showPopover();
    position();
    scroller.scrollTop = 0;
    search.focus({ preventScroll: true });
  }
  function clear(keep) {
    generation++;
    clearTimeout(previewTimer);
    trying = '';
    if (open) prune();
    else {
      inView.clear();
      releaseUnusedFonts(pinned, keep);
    }
    hot = -1;
    error = '';
    context.preview(null);
  }
  function dismiss(keep) {
    if (!open) return;
    menu.hidePopover();
    open = false;
    clear(keep);
  }
  onDestroy(() => {
    if (!open) return;
    open = false;
    clear();
  });
  async function findInstalled() {
    if (pending) return;
    pending = true;
    clear();
    try {
      installed = await requestFonts(mac);
      if (open) changeFilter('Installed');
    } catch (e) {
      error =
        e.name === 'NotAllowedError'
          ? 'Allow local fonts in your browser’s site settings, then try again.'
          : 'Could not list fonts. Try again or use Open source.';
    } finally {
      pending = false;
    }
  }
  function reset() {
    clear();
    scroll = 0;
    expanded = '';
    scroller.scrollTop = 0;
  }
  function changeFilter(next) {
    filter = library.filter = next;
    reset();
    search.focus({ preventScroll: true });
  }
  function star(key) {
    starred = starred.includes(key)
      ? starred.filter((k) => k !== key)
      : [key, ...starred];
    preferences('favorites', starred);
    clear();
  }
  function tryFace(index, commit = false) {
    const item = rows.row(index)?.face;
    if (!item) return;
    const { key } = item;
    hot = index;
    error = '';
    const run = ++generation;
    clearTimeout(previewTimer);
    const apply = async () => {
      trying = key;
      prune();
      const ok = await loadFace(key);
      if (run !== generation || !open) return;
      if (!ok) {
        trying = '';
        context.preview(null);
        error = fontName(key, template) + ' is unavailable on this device.';
        return;
      }
      if (commit) {
        preferences(
          'recent',
          [key, ...recent.filter((k) => k !== key)].slice(0, 8),
        );
        dismiss(key);
        if (value !== key) onPick(key);
        trigger?.focus({ preventScroll: true });
      } else {
        context.preview({ target, key });
      }
    };
    if (commit || !item.ps) apply();
    else previewTimer = setTimeout(apply, 120);
  }
  function moveWindow() {
    if (!open || !scroller) return;
    scroll = scroller.scrollTop;
    if (
      hot >= 0 &&
      ((hot + 1) * rowHeight <= scroll ||
        hot * rowHeight >= scroll + scroller.clientHeight)
    )
      clear();
  }
  function keys(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      dismiss();
      trigger.focus();
      return;
    }
    if (e.target !== search || e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      tryFace(Math.max(0, hot), true);
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !rows.length) return;
    e.preventDefault();
    const next = Math.max(
      0,
      Math.min(rows.length - 1, hot + (e.key === 'ArrowDown' ? 1 : -1)),
    );
    const top = next * rowHeight;
    if (top < scroller.scrollTop) scroller.scrollTop = top;
    else if (top + rowHeight > scroller.scrollTop + scroller.clientHeight)
      scroller.scrollTop = top + rowHeight - scroller.clientHeight;
    scroll = scroller.scrollTop;
    tryFace(next);
  }
  function sample(node, face) {
    // Only decode rows that settle in the viewport. Hover, selection and the
    // canvas use the same bounded loader, including individual style rows.
    let timer,
      version = 0;
    function leave() {
      clearTimeout(timer);
      version++;
      node.style.fontFamily = '';
      node.textContent = '';
      if (inView.delete(face.key)) prune();
    }
    async function show(at) {
      if (face.ps) inView.add(face.key);
      const loaded = await loadFace(face.key);
      if (version !== at || !open) return;
      if (!loaded) {
        node.title = 'Font unavailable on this device';
        node.textContent = '—';
        return;
      }
      node.title = '';
      node.style.fontFamily =
        '"' + fontFamily(face.key, template) + '", sans-serif';
      node.textContent = chineseFaces.includes(face.key) ? '字' : 'Aa';
    }
    const observer = new IntersectionObserver((entries) => {
      leave();
      if (open && entries.at(-1).isIntersecting)
        timer = setTimeout(show, face.ps ? 95 : 0, version);
    });
    observer.observe(node);
    return {
      destroy() {
        observer.disconnect();
        leave();
      },
    };
  }
</script>

<svelte:window on:resize={position} />
<div class="face">
  <span>{template && target === 'font' ? 'Typeface' : 'Font'}</span>
  <button
    class="trigger"
    class:missing
    bind:this={trigger}
    aria-label={name}
    title={fontName(value, template)}
    aria-expanded={open}
    aria-haspopup="dialog"
    on:click={reveal}
  >
    <span>{fontName(value, template)}</span><ChevronDown size={14} />
  </button>
</div>
{#if missing}<p class="warning" role="alert">
    Font unavailable. Install it or choose another.
  </p>{/if}
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="picker"
  popover="auto"
  role="dialog"
  aria-label="Choose a font"
  bind:this={menu}
  on:toggle={(e) => {
    if (e.newState === 'closed' && open) {
      open = false;
      clear();
    }
  }}
  on:keydown|stopPropagation={keys}
>
  {#if open}
    <div class="search">
      <Search size={16} /><input
        type="search"
        aria-label="Search fonts"
        placeholder="Search fonts and styles"
        bind:this={search}
        bind:value={query}
        on:input={reset}
        autocomplete="off"
        spellcheck={false}
      />
      <button class="icon" aria-label="Close fonts" on:click={dismiss}>
        <X size={17} />
      </button>
    </div>
    <div class="tools">
      <select
        aria-label="Font collection"
        value={filter}
        on:change={(e) => changeFilter(e.currentTarget.value)}
      >
        {#each filters as key}<option value={key}>
            {key === 'Installed' ? device : key}
          </option>{/each}
      </select>
      {#if installed.length}<button
          class="icon"
          aria-label="Refresh installed fonts"
          title="Refresh installed fonts"
          disabled={pending}
          on:click={findInstalled}
        >
          <RefreshCw size={14} />
        </button>{/if}
      <button
        class="icon"
        class:on={filter === 'Favorites'}
        aria-pressed={filter === 'Favorites'}
        aria-label="Favorite fonts"
        title="Favorite fonts"
        on:click={() =>
          changeFilter(filter === 'Favorites' ? 'All fonts' : 'Favorites')}
      >
        <Star
          size={16}
          fill={filter === 'Favorites' ? 'currentColor' : 'none'}
        />
      </button>
    </div>
    <div
      class="list"
      bind:this={scroller}
      on:scroll={moveWindow}
      on:pointerleave={() => {
        if (!error) clear();
      }}
    >
      <div aria-hidden="true" style:height={start * rowHeight + 'px'}></div>
      {#each visible as { face, group, child, index: i } (face.key)}
        <div class="item" data-index={i} class:child class:hot={hot === i}>
          <button
            class="option"
            aria-label={fontName(face.key, template)}
            aria-pressed={face.key === value}
            on:pointerenter={(e) => {
              if (e.pointerType === 'mouse' && hot !== i) tryFace(i);
            }}
            on:focus={() => tryFace(i)}
            on:click={() => tryFace(i, true)}
          >
            <span class="check">
              {#if value === face.key}<Check size={14} />{/if}
            </span>
            <span class="names" title={fontName(face.key, template)}>
              <span class="family">
                {child ? face.style : face.family}
              </span>
              {#if !child && face.style !== 'Regular' && !['sans', 'serif', 'mono'].includes(face.key)}<span
                  class="style"
                >
                  {face.style}
                </span>{/if}
            </span>

            <span
              class="sample"
              aria-hidden="true"
              use:sample={face}
              style:font-style={face.key === 'serif' && !template
                ? 'italic'
                : 'normal'}
            ></span>
          </button>
          {#if group?.length > 1}
            <button
              class="icon"
              aria-label={face.family + ' styles'}
              aria-expanded={expanded === face.family}
              on:click={() => {
                clear();
                expanded = expanded === face.family ? '' : face.family;
              }}
            >
              {#if expanded === face.family}<ChevronDown
                  size={15}
                />{:else}<ChevronRight size={15} />{/if}
            </button>
          {/if}
          <button
            class="icon star"
            class:on={starred.includes(face.key)}
            aria-label={'Favorite ' + fontName(face.key, template)}
            aria-pressed={starred.includes(face.key)}
            on:click={() => star(face.key)}
          >
            <Star
              size={14}
              fill={starred.includes(face.key) ? 'currentColor' : 'none'}
            />
          </button>
        </div>
      {:else}
        <p>
          {query
            ? 'No matching fonts.'
            : filter === 'Favorites'
              ? 'Star a font to keep it here.'
              : filter === 'Installed'
                ? 'Find fonts installed on this device.'
                : 'No fonts in this collection yet.'}
        </p>
      {/each}
      <div
        aria-hidden="true"
        style:height={(rows.length - start - visible.length) * rowHeight + 'px'}
      ></div>
    </div>
    {#if error}<p class="warning" role="alert">{error}</p>{/if}
    {#if !installed.length && ['All fonts', 'Installed'].includes(filter)}
      {#if supports}<button
          class="connect"
          disabled={pending}
          on:click={findInstalled}
        >
          <Monitor size={16} />{pending
            ? 'Reading font names…'
            : mac
              ? 'Find fonts on this Mac'
              : 'Find fonts on this device'}
        </button>
      {:else}<p>Open in desktop Chrome to browse installed fonts.</p>{/if}
    {/if}
  {/if}
</div>

<style>
  .face,
  .trigger,
  .picker button,
  .search,
  .tools,
  .item {
    display: flex;
    align-items: center;
  }
  .face {
    justify-content: space-between;
    min-height: var(--control-height);
    font: var(--control);
  }
  .trigger,
  .picker button {
    background: none;
    color: inherit;
    border: 0;
    padding: 0;
    cursor: pointer;
    font: inherit;
    min-width: 0;
  }
  .trigger {
    font: var(--control);
    border-radius: var(--radius);
    gap: 6px;
    justify-content: space-between;
    width: var(--field-width);
    height: 34px;
    text-align: left;
    padding: 0 9px;
    background: var(--surface);
    color: var(--ink);
  }
  .trigger:hover,
  .picker .icon:hover,
  .picker .connect:hover {
    background: var(--edge);
  }
  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .trigger :global(svg),
  .search :global(svg) {
    flex-shrink: 0;
  }
  .picker {
    position: fixed;
    inset: auto;
    margin: 0;
    width: min(326px, calc(100vw - 20px));
    height: min(459px, calc(100dvh - 20px));
    box-sizing: border-box;
    padding: 10px;
    background: var(--paper);
    color: var(--ink);
    border-radius: var(--panel-radius, 8px);
    border: 1px solid var(--edge);
    box-shadow: var(--panel-shadow, 0 6px 30px #0002);
    font: 400 14px/1.24 var(--font, Arial, sans-serif);
  }
  .picker:popover-open {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .search,
  .tools {
    gap: 4px;
    flex: none;
  }
  .search {
    background: var(--surface);
    padding: 2px 4px 2px 10px;
    border-radius: 5px;
  }
  .search input,
  .tools select {
    font: inherit;
    min-width: 0;
    color: inherit;
    margin: 0;
    flex: 1;
    height: 32px;
    background: none;
    border: 0;
    padding: 0 4px;
  }
  .search input:focus {
    outline: none;
  }
  .search:focus-within {
    outline: 1px solid var(--ink);
  }
  .search input::-webkit-search-cancel-button {
    display: none;
  }
  .tools select {
    appearance: auto;
    cursor: pointer;
    font-size: 13px;
  }
  .picker .icon,
  .check,
  .sample {
    flex: none;
    display: grid;
    place-items: center;
  }
  .icon {
    color: var(--muted);
    width: 28px;
    height: 30px;
    border-radius: 4px;
  }
  .picker .icon.on {
    color: var(--ink);
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    overflow-anchor: none;
  }
  .item {
    height: 39px;
    border-radius: 4px;
  }
  .item.hot,
  .item:hover,
  .item:focus-within {
    background: var(--surface);
  }
  .check {
    width: 16px;
    height: 20px;
  }
  .option {
    gap: 5px;
    text-align: left;
    flex: 1;
    height: 39px;
  }
  .names {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .names span {
    display: block;
    max-width: 100%;
  }
  .family {
    font-size: 13px;
  }
  .sample {
    width: 43px;
    overflow: hidden;
    height: 32px;
    margin-left: auto;
    font-size: 19px;
  }
  .child .family {
    padding-left: 12px;
  }
  .style {
    font-size: 11px;
    color: var(--muted);
  }
  .picker .star:not(.on) {
    color: #93958f;
  }
  .picker .connect {
    width: 100%;
    justify-content: center;
    gap: 8px;
    border-radius: 5px;
    background: var(--surface);
    font-size: 13px;
    min-height: 36px;
  }
  .picker button:disabled {
    color: var(--muted);
  }
  .picker p,
  .warning {
    margin: 6px 5px;
    color: var(--muted);
    font: 400 13px/1.36 var(--font, Arial, sans-serif);
  }
  .trigger.missing,
  .picker .warning,
  .warning {
    color: #a6321b;
  }
  @media (hover: hover) {
    .item:not(:hover, :focus-within, .hot) .star:not(.on) {
      opacity: 0;
    }
  }
</style>
