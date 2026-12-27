<script>
  import CanvasSize from './CanvasSize.svelte';
  import { formats, sizeOf, sameSize } from '../../lib/size.js';
  import SaveMenu from './SaveMenu.svelte';
  let sizePanel, saveMenu;
  $: size = sizeOf(publication);
  function resize(next) {
    if (sameSize(next, formats.feed)) delete publication.canvas;
    else publication.canvas = next;
    change(null, 'Canvas size');
  }
  import { lightDismiss } from '../../lib/light-dismiss.js';
  import SocialMark from './SocialMark.svelte';
  import PanelLeftOpen from 'lucide-svelte/icons/panel-left-open';
  import PanelRightOpen from 'lucide-svelte/icons/panel-right-open';
  import PanelLeftClose from 'lucide-svelte/icons/panel-left-close';
  import PanelRightClose from 'lucide-svelte/icons/panel-right-close';
  let inspector,
    hideLeft = false,
    hideRight = false;
  async function selectBackground(patch) {
    if (patch) {
      slide.backdrop = { ...slide.backdrop, ...patch };
      change();
    }
    hideRight = false;
    panel = 'Backdrop';
    await tick();
    if (controls) controls.scrollTop = 0;
  }
  async function selectOnCanvas(i) {
    all = false;
    hideRight = false;
    panel = 'Materials';
    await tick();
    await inspector?.focusSlot(i);
    if (controls && i >= 0) controls.scrollTop = 0;
  }
  import {
    setTextFit,
    setLetters,
    automaticLabels,
  } from '../../lib/lettering.js';
  import { setOptions } from '../../lib/layout-options.js';
  import { hasTitle } from '../../lib/choreography.js';
  import { textOnly } from '../../lib/kinetic.js';
  function selectType(key, index) {
    inspector?.focusType(key);
    panel = 'Type';
    hideRight = false;
    all = false;
    if (key === 'caption' && slide.materials?.[index]) slot = index;
    if (controls) controls.scrollTop = 0;
  }
  function editType(key, i, value, fit) {
    if (!key.startsWith('move')) setTextFit(slide, key, i, fit);
    if (key === 'move') setOptions(slide, value);
    else if (key === 'moveCard') setLetters(slide, 'card' + i, value);
    else if (key === 'moveLayer') Object.assign(slide.textLayers[i], value);
    else if (key.startsWith('layer')) slide.textLayers[i].text = value;
    else if (key.startsWith('card')) slide.textCards[i] = value;
    else if (key === 'caption') slide.materials[i].label = value;
    else if (automaticLabels.includes(key))
      setLetters(slide, key, { text: value });
    else slide.motionText = value;
    change();
  }
  function adjust(i, patch) {
    Object.assign(slide.materials[i], patch);
    change();
  }
  import MediaPlayer from './MediaPlayer.svelte';
  import MediaInspector from './MediaInspector.svelte';
  import Projects from './Projects.svelte';
  import { deskLimit } from '../../lib/publication.js';
  import { durationOf, mediaLayout, layouts } from '../../lib/layouts.js';
  import { outputType } from '../../lib/frames.js';
  import {
    moveSlide,
    addSlide,
    duplicateSlide,
    removeSlide,
  } from '../../lib/publication.js';
  import { tick } from 'svelte';
  import {
    Play,
    Plus,
    Copy,
    Trash,
    Download,
    Pause,
    RotateCcw,
    Undo2,
    Redo2,
    ArrowUp,
    ArrowDown,
    Ellipsis,
    X,
  } from 'lucide-svelte';

  export let publication,
    selected = 0,
    slot = 0,
    time = 0,
    error = '',
    connected = true,
    opening = false,
    busy = '',
    saving = '',
    savedAt = null,
    saveError = '',
    confirmation = '',
    resolveAsset,
    change,
    library,
    flush,
    onExport,
    onFiles,
    onWebsite,
    onReset = null,
    onSelect = () => {},
    onUndo = null,
    onCheckpoint = null,
    snapshots = [],
    versions = { items: [], cursor: 0 },
    showArtwork = false,
    artworkSelected = false;
  let hoverSlide = '';
  let preview = null,
    player,
    all = false;
  import { setContext } from 'svelte';
  import { trialFont, slideFaces } from '../../lib/font-use.js';
  let audition = null;
  const fontPicker = {
    get local() {
      return library.local;
    },
    used: () => [
      ...new Set(publication.slides.flatMap((s) => slideFaces(publication, s))),
    ],
    preview: (choice) => {
      audition = choice ? { ...choice, id: slide.id } : null;
    },
  };
  setContext('fontPicker', fontPicker);
  $: fontTrial =
    audition && audition.id === slide.id
      ? trialFont(slide, audition.target, audition.key)
      : null;
  $: local = library.local;
  $: slide = publication.slides[selected];
  $: if (connected && !opening && !panel)
    panel =
      textOnly(slide) || slide.materials?.some(Boolean) || slide.backdrop
        ? 'Layout'
        : 'Materials';
  $: if (
    preview &&
    (preview.id !== slide.id ||
      !['Layout', 'Motion', 'Backdrop'].includes(panel))
  )
    preview = null;
  $: document.title = (connected ? publication.title + ' / ' : '') + 'Studio';
  let removeDialog, historyPanel, slidePanel, resetDialog, controls;
  let alertHeight = 0;
  const two = (n) => String(n).padStart(2, '0');
  function closeMenus(keep = null) {
    for (const el of [historyPanel, slidePanel, sizePanel]) {
      if (el?.open && el !== keep) el.open = false;
    }
  }
  function closeOutside(e) {
    for (const el of [historyPanel, slidePanel, sizePanel])
      if (el?.open && !e.composedPath().includes(el)) el.open = false;
  }
  function togglePopover(e) {
    const el = e.currentTarget;
    if (!el.open) return;
    closeMenus(el);
  }
  let review = 0;
  function sequence() {
    closeMenus();
    if (all) {
      player?.stop();
      all = false;
      return;
    }
    all = true;
    review++;
    go(0);
  }

  let panel = null,
    rail,
    source = -1,
    over = -1,
    notice = '',
    touch = null;
  function dragStart(e, i) {
    source = i;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(i + 1));
  }
  function target(e, i) {
    if (source < 0) return;
    e.preventDefault();
    over = i;
    const rect = rail.getBoundingClientRect();
    if (e.clientY < rect.top + 42) rail.scrollTop -= 16;
    if (e.clientY > rect.bottom - 42) rail.scrollTop += 16;
  }
  function dragEnd() {
    source = over = -1;
    touch = null;
  }
  function hold(e, i) {
    if (e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touch = e.pointerId;
    source = i;
  }
  function hover(e) {
    if (e.pointerId !== touch) return;
    const node = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest('[data-slide]');
    if (node) target(e, Number(node.dataset.slide));
    else over = -1;
  }
  async function move(from, to) {
    closeMenus();
    dragEnd();
    if (
      from < 0 ||
      to < 0 ||
      to >= publication.slides.length ||
      from === to ||
      opening ||
      busy ||
      !connected
    )
      return;
    all = false;
    moveSlide(publication, from, to - from);
    go(to);
    change(null, 'Slide order');
    notice = 'Slide ' + (from + 1) + ' moved to position ' + (to + 1);
    await tick();
    rail
      .querySelector('[data-slide="' + to + '"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function suspend() {
    closeMenus();
    return player?.suspend();
  }
  export function pause() {
    closeMenus();
    player?.stop();
    all = false;
  }
  function rename(name) {
    publication.title = name;
    change(null, 'Rename');
  }
  function slideAction(action) {
    pause();
    if (action === 'Remove slide') removeDialog.close();
    const at = {
      'Add slide': addSlide,
      'Duplicate slide': duplicateSlide,
      'Remove slide': removeSlide,
    }[action](publication, selected);
    go(at);
    change(null, action);
  }

  function openExport() {
    pause();
    onExport();
  }
  async function undoTo(n, jump = false) {
    if (!onUndo || busy || preview || n < 0 || n > versions.items.length)
      return;
    closeMenus();
    const next = await onUndo(n, jump);
    await tick();
    if (Number.isInteger(next)) go(next);
  }
  function restoreVersion(v) {
    closeMenus();
    publication.slides = structuredClone(v.slides);
    if (v.canvas) publication.canvas = { ...v.canvas };
    else delete publication.canvas;
    go(Math.min(selected, publication.slides.length - 1));
    change(null);
  }
  function reset() {
    resetDialog.close();
    all = false;
    slot = 0;
    onReset();
  }
  // Direct links, history and reopening the rail can all change the
  // selected tile without a click on the rail.
  let windowWidth;
  $: if (rail && !hideLeft && windowWidth) revealSlide(rail, selected);
  async function revealSlide(parent, index) {
    await tick();
    if (parent !== rail || selected !== index || hideLeft) return;
    const row = parent.querySelector('[data-slide="' + index + '"]');
    if (!row) return;
    const r = row.getBoundingClientRect(),
      bounds = parent.getBoundingClientRect();
    if (
      r.top < bounds.top + 60 ||
      r.bottom > bounds.bottom ||
      r.left < bounds.left ||
      r.right > bounds.right
    )
      row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  export function go(i) {
    if (busy || !Number.isInteger(i)) return;
    preview = null;
    onSelect();
    selected = (i + publication.slides.length) % publication.slides.length;
    slot = 0;
    error = '';
    closeMenus();
    if (controls) controls.scrollTop = 0;
    if (location.protocol !== 'file:')
      history.replaceState(
        null,
        '',
        location.pathname +
          location.search +
          '#' +
          String(selected + 1).padStart(2, '0'),
      );
    if (local)
      try {
        sessionStorage.setItem(
          'studio:last-local',
          location.pathname + location.hash,
        );
      } catch {}
  }
  function key(e) {
    if (
      document.querySelector('dialog[open]') ||
      opening ||
      !connected ||
      busy ||
      e.target.closest('[contenteditable]')
    )
      return;
    if (
      e.key === '\\' &&
      !e.target.closest('input,select,textarea,[contenteditable=true]')
    ) {
      e.preventDefault();
      hideLeft = hideRight = !(hideLeft && hideRight);
      return;
    }
    if (e.key === 'Escape') {
      const active = [historyPanel, slidePanel, sizePanel].find(
        (el) => el?.open,
      );
      if (!active && preview) preview = null;
      closeMenus();
      active?.querySelector('summary')?.focus();
      return;
    }
    if (
      !e.target.closest('input,select,textarea') &&
      e.altKey &&
      ['ArrowUp', 'ArrowDown'].includes(e.key)
    ) {
      e.preventDefault();
      move(selected, selected + (e.key === 'ArrowUp' ? -1 : 1));
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (!e.repeat) saveMenu.checkpoint();
      return;
    }
    if (e.target.closest('input,select,dialog,textarea,[contenteditable]'))
      return;
    if (
      e.key.toLowerCase() === 't' &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.repeat &&
      !preview &&
      !all &&
      mediaLayout(slide)
    ) {
      e.preventDefault();
      if (textOnly(slide)) {
        selectType('card0', 0);
        player?.editType('card0', 0);
        return;
      }
      selectType('title', slot);
      if (!hasTitle(slide)) {
        setOptions(slide, { showTitle: 1 });
        change();
      }
      player?.editType('title', slot);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoTo(versions.cursor + (e.shiftKey ? 1 : -1));
      return;
    }
    if (
      e.code === 'Space' &&
      (e.shiftKey || !e.target.closest('button,summary'))
    ) {
      e.preventDefault();
      if (!e.repeat) {
        if (e.shiftKey && publication.slides.every(mediaLayout)) sequence();
        else player?.togglePlayback();
      }
      return;
    }
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      all = false;
      go(selected + (e.key === 'ArrowRight' ? 1 : -1));
    }
  }
</script>

<svelte:window
  bind:innerWidth={windowWidth}
  on:click={closeOutside}
  on:keydown={key}
  on:hashchange={() => {
    if (connected) go(Number(location.hash.slice(1) || 1) - 1);
  }}
/>
<div
  class="editor"
  style:--alert-height={(saveError || error ? alertHeight : 0) + 'px'}
>
  <header>
    <SocialMark />
    <Projects
      {publication}
      ready={connected}
      disabled={opening || !!busy}
      {flush}
      {suspend}
      {rename}
      {library}
    />
    <div class="spacer"></div>
    <div class="tools">
      <CanvasSize
        {size}
        bind:panel={sizePanel}
        onToggle={togglePopover}
        onChange={resize}
        disabled={opening || !connected || !!busy || !!preview || all}
      />
      <div class="panels" hidden={!connected}>
        <button
          class="icon-button"
          aria-label="Toggle slides"
          title={hideLeft ? 'Show slides' : 'Hide slides'}
          aria-controls="editor-slides"
          aria-expanded={!hideLeft}
          on:click={() => (hideLeft = !hideLeft)}
        >
          {#if hideLeft}<PanelLeftOpen size={17} /><span>
              Slides
            </span>{:else}<PanelLeftClose size={17} />{/if}
        </button>
        <button
          class="icon-button"
          aria-label="Toggle controls"
          title={hideRight ? 'Show controls' : 'Hide controls'}
          aria-controls="editor-controls"
          aria-expanded={!hideRight}
          on:click={() => (hideRight = !hideRight)}
        >
          {#if hideRight}<PanelRightOpen size={17} /><span>
              Controls
            </span>{:else}<PanelRightClose size={17} />{/if}
        </button>
      </div>
      {#if onUndo}<div class="undogroup">
          <button
            class="icon-button"
            aria-label="Undo"
            title="Undo (⌘Z)"
            disabled={opening || !!busy || !!preview || versions.cursor === 0}
            on:click={() => undoTo(versions.cursor - 1)}
          >
            <Undo2 size={17} />
          </button>
          <button
            class="icon-button"
            aria-label="Redo"
            title="Redo (⇧⌘Z)"
            disabled={opening ||
              !!busy ||
              !!preview ||
              versions.cursor === versions.items.length}
            on:click={() => undoTo(versions.cursor + 1)}
          >
            <Redo2 size={17} />
          </button>
        </div>
      {/if}
    </div>
    <SaveMenu
      bind:this={saveMenu}
      bind:panel={historyPanel}
      onToggle={togglePopover}
      {saving}
      {saveError}
      {savedAt}
      {confirmation}
      {library}
      {snapshots}
      {versions}
      {onCheckpoint}
      {undoTo}
      {restoreVersion}
      {connected}
      {busy}
      {preview}
    >
      <slot name="save" {preview} />
    </SaveMenu>
    <button
      class="export"
      aria-label="Export"
      disabled={!connected || !!busy || !!preview}
      on:click={openExport}
    >
      <Download size={15} /><span>Export</span>
    </button>
  </header>
  {#if saveError || error}<div
      role="alert"
      class="error"
      bind:offsetHeight={alertHeight}
    >
      <span>
        {saveError || error}{#if saveError && error && error !== saveError}
          {error}{/if}
      </span>
      <slot name="recovery" />
      {#if !saveError}
        <button
          class="icon-button"
          aria-label="Dismiss"
          on:click={() => (error = '')}
        >
          <X size={14} />
        </button>
      {/if}
    </div>{/if}
  {#if connected}<main
      style:--ratio={size.width / size.height}
      style:--layout-columns={size.width > size.height ? 2 : 3}
      class:hideLeft
      class:hideRight
      inert={opening || !!busy || !connected}
    >
      {#if showArtwork}<aside id="editor-slides" class="rail">
          <slot name="artwork" />
        </aside>{:else}<aside
          id="editor-slides"
          class="rail"
          bind:this={rail}
          aria-label="Slides"
        >
          <div class="rail-title">
            {#if publication.slides.length > 20 && !all}
              <select
                class="jump"
                aria-label="Jump to slide"
                title="Jump to slide"
                value={selected}
                on:change={(event) => {
                  go(Number(event.currentTarget.value));
                  event.currentTarget.blur();
                }}
              >
                {#each publication.slides as item, i}
                  <option value={i}>
                    {two(i + 1)}{i === selected && windowWidth <= 1150
                      ? ''
                      : ' ' +
                        (layouts[item.layout]?.name ||
                          item.headline ||
                          'Slide')}
                  </option>
                {/each}
              </select>
            {:else}
              <b>Slides</b>
            {/if}
            {#if all}<button class="stop" on:click={sequence}>
                <Pause size={12} />Stop
              </button>{/if}
            <details
              bind:this={slidePanel}
              class="slideMenu"
              on:toggle={togglePopover}
            >
              <summary title="Slide options" aria-label="Slide options">
                <Ellipsis size={18} />
              </summary>
              <div class="popover" role="group" aria-label="Slide options">
                {#if !all && publication.slides.length > 1 && publication.slides.every(mediaLayout)}<button
                    on:click={sequence}
                    title="Play all slides (⇧ Space)"
                  >
                    <Play size={14} />Play all
                  </button>{/if}
                <button
                  disabled={publication.slides.length >=
                    (local ? deskLimit : 20)}
                  on:click={() => slideAction('Add slide')}
                >
                  <Plus size={14} />Add slide
                </button>
                <button
                  disabled={publication.slides.length >=
                    (local ? deskLimit : 20)}
                  on:click={() => slideAction('Duplicate slide')}
                >
                  <Copy size={14} />Duplicate slide
                </button>
                <button
                  aria-label="Move slide earlier"
                  title="Move slide earlier (⌥↑)"
                  disabled={selected === 0}
                  on:click={() => move(selected, selected - 1)}
                >
                  <ArrowUp size={14} />Move earlier
                </button>
                <button
                  aria-label="Move slide later"
                  title="Move slide later (⌥↓)"
                  disabled={selected === publication.slides.length - 1}
                  on:click={() => move(selected, selected + 1)}
                >
                  <ArrowDown size={14} />Move later
                </button>
                {#if onReset}
                  <button
                    on:click={() => {
                      closeMenus();
                      resetDialog.showModal();
                    }}
                  >
                    <RotateCcw size={14} />Reset slide…
                  </button>{/if}
                <button
                  disabled={publication.slides.length <= 1}
                  on:click={() => {
                    pause();
                    removeDialog.showModal();
                  }}
                >
                  <Trash size={14} />Remove slide…
                </button>
              </div>
            </details>
          </div>
          <span class="sr-only" aria-live="polite">{notice}</span>
          <div class="tiles">
            {#each publication.slides as item, i (item.id)}
              <button
                class="tile"
                aria-label={'Slide ' +
                  (i + 1) +
                  (local ? '' : ': ' + (item.headline || 'Untitled'))}
                aria-pressed={i === selected}
                on:click={() => {
                  all = false;
                  go(i);
                }}
                data-slide={i}
                on:pointerenter={(e) => {
                  if (e.pointerType === 'mouse') hoverSlide = item.id;
                }}
                on:pointerleave={() => (hoverSlide = '')}
                on:focus={(e) => {
                  if (e.currentTarget.matches(':focus-visible'))
                    hoverSlide = item.id;
                }}
                on:blur={() => (hoverSlide = '')}
                draggable="true"
                title={(layouts[item.layout]?.name || '') +
                  ' / ' +
                  item.alt +
                  ' Drag to reorder.'}
                class:dragging={source === i}
                class:before={over === i && source > i}
                class:after={over === i && source >= 0 && source < i}
                on:dragstart={(e) => dragStart(e, i)}
                on:dragover={(e) => target(e, i)}
                on:dragleave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) over = -1;
                }}
                on:drop|preventDefault={() => move(source, i)}
                on:dragend={dragEnd}
              >
                {#if mediaLayout(item)}<MediaPlayer
                    {publication}
                    slide={item}
                    {resolveAsset}
                    thumbnail
                    animateThumb={hoverSlide === item.id && source < 0}
                  />{:else}<slot name="textThumb" {item} />{/if}
                <div>
                  <span
                    class="grab"
                    role="presentation"
                    on:pointerdown={(e) => hold(e, i)}
                    on:pointermove={hover}
                    on:pointerup={(e) => {
                      if (touch === e.pointerId) move(source, over);
                    }}
                    on:pointercancel={(e) => {
                      if (touch === e.pointerId) dragEnd();
                    }}
                  >
                    {two(i + 1)}
                  </span>
                  <span>
                    {local &&
                    publication.slides.length > 20 &&
                    layouts[item.layout]
                      ? layouts[item.layout].name
                      : outputType(publication, item) === 'mp4'
                        ? durationOf(item) + 's'
                        : outputType(publication, item).toUpperCase()}
                  </span>
                </div>
              </button>
            {/each}
          </div>
        </aside>
      {/if}
      {#if !mediaLayout(slide)}<slot name="text" {fontTrial} />{:else}
        <section
          class="stage"
          aria-label="Preview"
          on:dragover|preventDefault={() => {}}
          on:drop|preventDefault={(e) => {
            if (!preview && e.dataTransfer.files.length)
              onFiles([...e.dataTransfer.files], slot);
          }}
        >
          <div class="central">
            {#key slide.id + ':' + review}
              <MediaPlayer
                bind:this={player}
                publication={preview?.trialAsset
                  ? {
                      ...publication,
                      assets: [...publication.assets, preview.trialAsset],
                    }
                  : publication}
                onBackground={preview || all ? null : selectBackground}
                slide={fontTrial || preview || slide}
                {resolveAsset}
                onEdit={preview || all ? null : adjust}
                onSelect={selectOnCanvas}
                onType={preview || all ? null : editType}
                onTypeSelect={selectType}
                bind:time
                onNavigate={(d) => {
                  all = false;
                  go(selected + d);
                }}
                onSlot={(i) => {
                  if (preview) return;
                  hideRight = false;
                  slot = i;
                  panel = 'Materials';
                }}
                onEnd={all
                  ? () => {
                      if (selected === publication.slides.length - 1)
                        all = false;
                      else go(selected + 1);
                    }
                  : null}
              />
            {/key}
          </div>
        </section>
      {/if}
      <aside
        class="controls right-panel"
        id="editor-controls"
        bind:this={controls}
        aria-label="Editing tools"
      >
        {#key slide.id}
          {#if !artworkSelected}<MediaInspector
              bind:this={inspector}
              bind:panel
              onType={(key, i) => {
                player?.editType(key, i);
                if (matchMedia('(max-width:800px)').matches)
                  document
                    .querySelector('.stage')
                    ?.scrollIntoView({ block: 'center' });
              }}
              {time}
              onFocusMaterial={(i) => player?.focusMaterial(i)}
              {publication}
              {slide}
              bind:index={slot}
              allowProject={!local && publication.templateId !== 'media'}
              {library}
              bind:preview
              {resolveAsset}
              onChange={change}
              onWebsite={onWebsite
                ? (i, prev) => {
                    all = false;
                    onWebsite(i, prev);
                  }
                : null}
              {onFiles}
            />{/if}
          {#if !mediaLayout(slide)}<slot name="styles" {fontPicker} />{/if}
        {/key}
      </aside>
    </main>{/if}
</div>
<dialog use:lightDismiss bind:this={removeDialog} aria-label="Remove slide">
  <h2>Remove slide {two(selected + 1)}?</h2>
  <p>You can undo this from Recent edits.</p>
  <div>
    <button class="quiet" on:click={() => removeDialog.close()}>
      Cancel
    </button><button on:click={() => slideAction('Remove slide')}>
      Remove
    </button>
  </div>
</dialog>

<dialog use:lightDismiss bind:this={resetDialog} aria-labelledby="reset-title">
  <h2 id="reset-title">Reset slide {two(selected + 1)}?</h2>
  <p>
    Restore the original layout, materials and timing for this slide. You can
    undo this change.
  </p>
  <div>
    <button class="quiet" on:click={() => resetDialog.close()}>
      Cancel
    </button><button on:click={reset}>Reset slide</button>
  </div>
</dialog>

<style>
  .tile :global(.thumbnail),
  .tile :global(.thumbnail-host) {
    outline: 1px solid var(--preview-edge);
  }
  .tile[aria-pressed='true'] :global(.thumbnail),
  .tile[aria-pressed='true'] :global(.thumbnail-host) {
    outline-color: var(--ink);
  }
  .tile :global(.thumbnail-host) {
    display: block !important;
    width: 100% !important;
    aspect-ratio: var(--ratio);
    height: auto !important;
    overflow: hidden;
    position: relative;
  }
  .controls.right-panel {
    grid-column: auto;
    grid-row: auto;
    max-height: none;
    border-top: none;
  }
  .controls :global(.inspector:not(:has(.switcher))) {
    margin-top: 18px;
  }
  .rail :global(.asset-library) {
    padding-top: 16px;
  }

  :global(body) {
    --font:
      -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif;
    --line: #e1e3de;
    --ink: #1c1e1b;
    --surface: #f2f3ef;
    --bar: 64px;
    --collapsed-width: 46px;
    --preview-edge: #cdd0c9;
  }
  header,
  .tools,
  .undogroup,
  .export,
  summary,
  .rail-title,
  .stop,
  .slideMenu button,
  .error,
  dialog div {
    display: flex;
    align-items: center;
  }
  header {
    height: var(--bar);
    padding: 0 20px 0 22px;
    border-bottom: 1px solid var(--line);
    gap: 4px;
    position: relative;
    z-index: 8;
  }
  .tools {
    gap: 10px;
  }
  .spacer,
  .rail-title b {
    flex: 1;
  }
  .undogroup {
    margin-right: 6px;
    gap: 2px;
    border-right: 1px solid var(--line);
    padding-right: 12px;
    height: 21px;
  }
  .undogroup button,
  summary {
    height: 34px;
    border-radius: var(--radius);
  }
  summary {
    padding: 0 11px;
    gap: 7px;
    color: var(--ink);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
  }
  details > summary:before,
  details[open] > summary:before {
    display: none;
    content: none;
  }
  details {
    position: relative;
    margin: 0;
  }
  details[open] summary,
  summary:hover,
  .slideMenu button:hover,
  .stop:hover {
    background: var(--surface);
  }
  .export {
    gap: 8px;
    padding: 8px 15px;
    margin-left: 9px;
    font-weight: 550;
    border-radius: var(--radius);
    font-size: 13px;
    line-height: 18px;
  }
  .popover {
    position: absolute;
    right: 0;
    top: calc(100% + 7px);
    border: 1px solid #dadcd7;
    border-radius: var(--panel-radius);
    z-index: 6;
    width: min(315px, calc(100vw - 22px));
    background: white;
    box-shadow: var(--panel-shadow);
  }
  .slideMenu button,
  .stop {
    color: var(--ink);
    background: none;
    border: none;
    text-align: left;
    font-size: 13px;
    padding: 9px 10px;
  }
  .editor {
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }
  header {
    flex: none;
  }
  .error {
    background: #fff5f1;
    color: #8e2920;
    border-bottom: 1px solid #f3d9cf;
    flex: none;
    justify-content: center;
    gap: 16px;
    padding: 8px 18px;
    min-height: 52px;
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .error :global(button) {
    flex: none;
  }
  main {
    --rail: clamp(216px, 17vw, 248px);
    --inspector: clamp(328px, 27vw, 372px);
    display: grid;
    grid-template-columns: var(--rail) minmax(0, 1fr) var(--inspector);
    min-height: 0;
    flex: 1;
  }
  aside {
    min-width: 0;
    overflow: auto;
  }
  .rail {
    border-right: 1px solid var(--line);
    padding: 0 14px 20px;
    scroll-padding-top: 58px;
  }
  .rail-title {
    font-size: 13px;
    position: sticky;
    top: 0;
    background: white;
    z-index: 4;
    height: 60px;
    padding: 0 1px 0 32px;
  }
  .jump {
    flex: 1;
    min-width: 0;
    background: white;
    border: 0;
    color: inherit;
    font: inherit;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    text-overflow: ellipsis;
    height: 30px;
    margin-right: 5px;
    padding: 0;
  }
  @media (max-width: 1150px) {
    .rail-title .jump {
      width: 44px;
      flex: none;
      margin: 0;
      font-size: 12px;
      text-overflow: clip;
    }
  }
  .rail-title b {
    font-weight: 600;
  }
  .slideMenu button :global(svg) {
    flex: none;
  }
  .rail-title summary {
    width: 30px;
    height: 30px;
    padding: 0;
    justify-content: center;
  }
  .stop {
    gap: 4px;
    padding: 5px 7px;
    font-size: 12px;
  }
  .slideMenu .popover {
    max-height: 48dvh;
    overflow: auto;
    top: calc(100% + 3px);
    width: min(144px, calc(100vw - 24px));
    padding: 5px;
  }
  .slideMenu button {
    display: flex;
    width: 100%;
    gap: 9px;
    font-size: 12px;
    padding: 10px 6px;
  }
  .slideMenu button:last-child {
    border-top: 1px solid var(--line);
    color: #9d3327;
    margin-top: 3px;
    border-radius: 0;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 10px;
  }
  .tile {
    padding: 4px;
    border-radius: 2px;
    background: white;
    color: #5e645c;
    border: 1px solid transparent;
    min-width: 0;
    cursor: grab;
    user-select: none;
  }
  .tile:hover {
    background: var(--surface);
  }
  .tile[aria-pressed='true'] {
    background: var(--ink);
    color: white;
    border-color: var(--ink);
  }
  .tile div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    padding: 5px 1px 0;
  }
  .tile[aria-pressed='true'] .grab {
    font-weight: 650;
  }
  .tile div span:last-child {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-left: 4px;
  }
  .tile .grab {
    flex: 1;
    touch-action: none;
    text-align: left;
  }
  .tile.dragging {
    border-style: dashed;
  }
  .tile.before {
    box-shadow: -3px 0 #347349;
  }
  .tile.after {
    box-shadow: 3px 0 #347349;
  }
  .tile:active {
    cursor: grabbing;
  }
  .controls {
    border-left: 1px solid var(--line);
    padding: 0 21px 24px;
    scroll-padding-top: 66px;
  }
  .controls:has(:global(.candidate)) {
    scroll-padding-top: 126px;
  }
  .stage {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    container-type: size;
    background: #f1f2ef;
    padding: clamp(14px, 2vw, 32px) clamp(14px, 3vw, 42px) 8px;
  }
  .central {
    width: min(100cqw, calc((100cqh - 50px) * var(--ratio)));
    min-width: 0;
  }
  .central :global(.media-player) {
    background: white;
    outline: 1px solid var(--preview-edge);
    box-shadow: 0 1px 3px #242a200e;
  }
  dialog {
    width: min(360px, calc(100vw - 24px));
  }
  dialog p {
    font-size: 13px;
    color: #585e54;
  }
  dialog div {
    gap: 8px;
    justify-content: flex-end;
    margin-top: 20px;
  }
  @media (min-width: 801px) and (max-width: 1150px) {
    main {
      --rail: 132px;
    }
    .rail {
      padding-inline: 10px;
    }
    .tiles {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }
    .rail-title {
      padding-left: 32px;
    }
    .rail-title:has(.stop) b {
      display: none;
    }
    .slideMenu .popover {
      width: 125px;
      right: -6px;
    }
    .slideMenu button {
      font-size: 11px;
      gap: 4px;
    }
    .controls {
      padding-inline: 18px;
    }
    .stage {
      padding-inline: 20px;
    }
    header {
      padding-inline: 16px;
    }
  }
  @media (max-width: 800px) {
    .error {
      position: sticky;
      top: var(--bar);
      z-index: 6;
    }
    .editor {
      height: auto;
    }
    header {
      position: sticky;
      top: 0;
      background: white;
    }
    main {
      height: auto;
      display: flex;
      flex-direction: column;
    }
    header {
      padding-inline: 12px;
      gap: 3px;
    }
    .stage {
      order: 1;
      height: min(63dvh, calc((100vw - 24px) / var(--ratio) + 64px));
      padding: 14px 12px 0;
    }
    .central {
      width: min(100cqw, calc((100cqh - 50px) * var(--ratio)));
    }
    .rail {
      order: 2;
      border: 0;
      border-bottom: 1px solid var(--line);
      padding: 12px 12px 10px;
      display: flex;
      align-items: center;
      overflow: visible;
    }
    .rail-title {
      position: relative;
      flex-direction: column;
      justify-content: center;
      height: auto;
      min-width: 34px;
      padding: 0 2px 0 0;
    }
    .rail-title b {
      display: none;
    }
    .slideMenu .popover {
      width: 152px;
      right: auto;
      left: 0;
      top: auto;
      bottom: 100%;
    }
    .tiles {
      display: flex;
      gap: 10px;
      overflow: auto;
      flex: 1;
      padding: 1px 3px;
    }
    .tile {
      min-width: 61px;
      padding: 3px;
    }
    .tile div {
      font-size: 10px;
      padding-top: 2px;
    }
    .controls {
      order: 3;
      padding-inline: 16px;
      border: 0;
      overflow: visible;
    }
  }
  .panels {
    display: flex;
    align-items: center;
    border-right: 1px solid var(--line);
    padding-right: 6px;
    margin-right: 3px;
  }
  main.hideLeft .rail,
  main.hideRight .controls {
    display: none;
  }
  @media (min-width: 801px) {
    /* Keep each handle under its own corner, even while both panes are closed. */
    .panels {
      position: absolute;
      inset: calc(100% + 1px + var(--alert-height)) 0 auto;
      height: 60px;
      margin: 0;
      padding: 0 7px;
      border: 0;
      pointer-events: none;
      justify-content: space-between;
    }
    .panels button {
      width: 32px;
      height: 32px;
      pointer-events: auto;
      position: relative;
      color: #50534e;
    }
    .panels span {
      position: absolute;
      top: 100%;
      padding: 8px;
      writing-mode: vertical-rl;
      font: 500 13px/16px var(--font);
    }
    .panels button:first-child span {
      transform: rotate(180deg);
    }
    .panels button:hover {
      color: var(--ink);
    }
    main.hideLeft {
      --rail: var(--collapsed-width);
    }
    main.hideRight {
      --inspector: var(--collapsed-width);
    }
    main.hideLeft::before,
    main.hideRight::after {
      content: '';
      grid-row: 1;
      background: var(--paper);
    }
    main.hideLeft::before {
      grid-column: 1;
      border-right: 1px solid var(--line);
    }
    main.hideRight::after {
      grid-column: 3;
      border-left: 1px solid var(--line);
    }
    .rail:has(:global(.asset-library)),
    .controls:not(:has(:global(.switcher))) {
      padding-top: 52px;
    }
  }
  @media (max-width: 800px) {
    .panels span {
      display: none;
    }
    .panels button[aria-expanded='false'] {
      background: var(--surface);
    }
  }
  @media (max-width: 800px) {
    .tile {
      width: clamp(76px, 19vw, 104px);
      flex: none;
    }
    .controls.right-panel {
      overflow: visible;
      display: block;
      width: 100%;
    }
    .hideRight .controls.right-panel {
      display: none;
    }
  }
  @media (max-width: 740px) {
    :global(body) {
      --bar: 104px;
    }
    header {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto auto;
      grid-template-rows: minmax(0, 1fr) 48px;
      gap: 0 6px;
      padding: 4px 14px 0;
    }
    .spacer {
      display: none;
    }
    .tools {
      grid-column: 1/-1;
      grid-row: 2;
      height: 48px;
      border-top: 1px solid var(--line);
    }
    .undogroup,
    .panels {
      padding: 0;
      margin: 0;
      border: 0;
      gap: 6px;
    }
    .panels {
      margin-left: auto;
    }
    .undogroup {
      border-left: 1px solid var(--line);
      padding-left: 10px;
    }
    .export {
      margin: 0;
      padding: 8px 12px;
    }
    .error {
      flex-wrap: wrap;
      gap: 6px;
      justify-content: flex-start;
      padding: 12px 16px;
    }
  }
  @media (max-width: 480px) {
    header {
      padding-inline: 10px;
      gap: 0 3px;
    }
    .export {
      height: 36px;
      width: 36px;
      padding: 0;
      justify-content: center;
      margin-left: 4px;
    }
    .export span {
      display: none;
    }
  }
</style>
