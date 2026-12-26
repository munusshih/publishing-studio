<script>
  import CanvasSize from './CanvasSize.svelte';
  import { formats, sizeOf, sameSize, ratioLabel } from '../../lib/size.js';
  let sizePanel;
  $: size = sizeOf(publication);
  function resize(next) {
    if (sameSize(next, formats.feed)) delete publication.canvas;
    else publication.canvas = next;
    change(null, 'Canvas size');
  }
  import { lightDismiss } from '../../lib/light-dismiss.js';
  import SocialMark from './SocialMark.svelte';
  import { PanelLeft, PanelRight } from 'lucide-svelte';
  let inspector,
    hideLeft = false,
    hideRight = false;
  async function selectBackground(patch) {
    if (patch) {
      slide.backdrop = { ...slide.backdrop, ...patch };
      change();
    }
    hideRight = false;
    panel = 'Layout';
    await tick();
    await inspector?.focusBackground();
  }
  async function selectOnCanvas(i) {
    all = false;
    hideRight = false;
    panel = 'Materials';
    await tick();
    await inspector?.focusSlot(i);
    if (controls && i >= 0) controls.scrollTop = 0;
  }
  import { setOptions } from '../../lib/layout-options.js';
  import { hasTitle } from '../../lib/choreography.js';
  function selectType(key, index) {
    panel = 'Type';
    hideRight = false;
    all = false;
    if (slide.materials?.[index]) slot = index;
    if (controls) controls.scrollTop = 0;
  }
  function editType(key, i, value) {
    if (key === 'move') setOptions(slide, value);
    else if (key === 'caption') slide.materials[i].label = value;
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
  import { durationOf, mediaLayout } from '../../lib/layouts.js';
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
    Check,
    ArrowUp,
    ArrowDown,
    History,
    Save,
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
  let preview = null,
    player,
    all = false,
    versionName = '';
  $: local = library.local;
  $: saved = saving === (local ? 'Saved on Mac' : 'Saved to Shared');
  $: slide = publication.slides[selected];
  $: if (connected && !opening && !panel)
    panel =
      slide.materials?.some(Boolean) || slide.backdrop ? 'Layout' : 'Materials';
  $: if (preview && (preview.id !== slide.id || panel !== 'Layout'))
    preview = null;
  $: document.title = (connected ? publication.title + ' / ' : '') + 'Studio';
  let backups = [],
    checking = false;
  async function showHistory(tab) {
    historyView = tab;
    if (tab !== 'Backups') return;
    checking = true;
    try {
      backups = await library.backups();
    } catch (e) {
      error = e.message;
    } finally {
      checking = false;
    }
  }
  async function openBackup(id) {
    if (checking) return;
    checking = true;
    try {
      await library.openBackup(id);
    } catch (e) {
      error = e.message;
    } finally {
      checking = false;
    }
  }
  let removeDialog,
    historyPanel,
    namePanel,
    slidePanel,
    nameInput,
    resetDialog,
    controls,
    historyView = 'Versions';
  const two = (n) => String(n).padStart(2, '0');
  const displayTime = (at) => {
    const d = new Date(at);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };
  const legacyTitle = (s) => /^Saved \d{1,2}:\d\d:/.test(s);
  $: distinctVersions = snapshots.filter(
    (v, i) =>
      !i ||
      !legacyTitle(v.title) ||
      !legacyTitle(snapshots[i - 1].title) ||
      !sameSize(sizeOf(v), sizeOf(snapshots[i - 1])) ||
      JSON.stringify(v.slides) !== JSON.stringify(snapshots[i - 1].slides),
  );
  $: nextNumber =
    1 +
    Math.max(
      distinctVersions.filter((s) => legacyTitle(s.title)).length,
      0,
      ...snapshots.map(
        (s) => Number(s.title.match(/^Version (\d+)$/)?.[1]) || 0,
      ),
    );
  function closeMenus(keep = null) {
    for (const el of [historyPanel, namePanel, slidePanel, sizePanel]) {
      if (el?.open && el !== keep) el.open = false;
    }
  }
  function closeOutside(e) {
    for (const el of [historyPanel, namePanel, slidePanel, sizePanel])
      if (el?.open && !el.contains(e.target)) el.open = false;
  }
  function togglePopover(e) {
    const el = e.currentTarget;
    if (!el.open) return;
    closeMenus(el);
    if (el === historyPanel && historyView === 'Backups')
      showHistory('Backups');
    if (el === namePanel) {
      nameInput.focus();
      nameInput.select();
    }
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
  let savingVersion = false;
  async function checkpoint() {
    if (!connected || busy || savingVersion || preview) return;
    savingVersion = true;
    closeMenus();
    try {
      await onCheckpoint(versionName.trim(), 'Version ' + two(nextNumber));
      versionName = '';
    } finally {
      savingVersion = false;
    }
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
  export function go(i) {
    if (busy || !Number.isInteger(i)) return;
    preview = null;
    onSelect();
    selected = (i + publication.slides.length) % publication.slides.length;
    slot = 0;
    if (saving !== 'Saved in browser only') error = '';
    closeMenus();
    if (controls) controls.scrollTop = 0;
    tick().then(() => {
      const row = rail?.querySelector('[data-slide="' + selected + '"]');
      if (!row) return;
      const r = row.getBoundingClientRect(),
        bounds = rail.getBoundingClientRect();
      if (
        r.top < bounds.top + 44 ||
        r.bottom > bounds.bottom ||
        r.left < bounds.left ||
        r.right > bounds.right
      )
        row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    if (location.protocol !== 'file:')
      history.replaceState(
        null,
        '',
        '#' + String(selected + 1).padStart(2, '0'),
      );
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
      if (preview) {
        preview = null;
        return;
      }
      const active = [historyPanel, namePanel, slidePanel, sizePanel].find(
        (el) => el?.open,
      );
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
      if (connected && !busy && !e.repeat && onCheckpoint) checkpoint();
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
  on:click={closeOutside}
  on:keydown={key}
  on:hashchange={() => {
    if (connected) go(Number(location.hash.slice(1) || 1) - 1);
  }}
/>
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
  <span
    class="sync"
    class:warning={!!error}
    class:pending={!!busy || !saved}
    role="status"
    title={busy || confirmation || saving}
  >
    {#if saved && !busy}<Check size={14} />{/if}{busy || confirmation || saving}
  </span>
  <div class="spacer"></div>
  <CanvasSize
    {size}
    bind:panel={sizePanel}
    onToggle={togglePopover}
    onChange={resize}
    disabled={opening || !connected || !!busy || !!preview || all}
  />
  <div
    class="panels"
    class:leftDocked={!showArtwork && !hideLeft}
    class:rightDocked={mediaLayout(slide) && !artworkSelected && !hideRight}
  >
    <button
      class="icon-button"
      aria-label="Toggle slides"
      title="Toggle slides"
      aria-expanded={!hideLeft}
      on:click={() => (hideLeft = !hideLeft)}
    >
      <PanelLeft size={16} />
    </button>
    <button
      class="icon-button"
      aria-label="Toggle controls"
      title="Toggle controls"
      aria-expanded={!hideRight}
      on:click={() => (hideRight = !hideRight)}
    >
      <PanelRight size={16} />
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
  {#if local}<details
      inert={!!preview}
      bind:this={historyPanel}
      class="past"
      on:toggle={togglePopover}
    >
      <summary aria-label="History" title="History">
        <History size={16} /><span>History</span>
      </summary>
      <div class="popover" role="group" aria-label="History">
        <div class="tabs">
          {#each ['Versions', 'Recent edits', 'Backups'] as tab}
            <button
              aria-pressed={historyView === tab}
              on:click={() => showHistory(tab)}
            >
              {tab}
            </button>
          {/each}
        </div>
        <div class="records">
          {#if historyView === 'Backups'}
            <p>Open a backup as a separate project.</p>
            {#each backups as item}
              <button disabled={checking} on:click={() => openBackup(item.id)}>
                <span>Revision {item.revision}</span><time>
                  {displayTime(item.at)}
                </time>
              </button>
            {:else}<p>{checking ? 'Loading…' : 'No backups yet.'}</p>{/each}
          {:else if historyView === 'Versions'}
            {#each distinctVersions as saved, i}
              {@const label = legacyTitle(saved.title)
                ? 'Version ' +
                  two(
                    distinctVersions
                      .slice(i)
                      .filter((s) => legacyTitle(s.title)).length,
                  )
                : saved.title}
              <button
                class="version"
                title={'Restore ' +
                  label +
                  ' from ' +
                  new Date(saved.at).toLocaleString()}
                disabled={!!busy}
                on:click={() => restoreVersion(saved)}
              >
                <span>{label}</span><small>
                  {ratioLabel(sizeOf(saved))}
                </small><time>{displayTime(saved.at)}</time>
              </button>
            {:else}<p>No saved versions yet.</p>{/each}
          {:else}
            {#each versions.items
              .map((item, i) => ({ ...item, n: i + 1 }))
              .reverse() as item}
              <button
                aria-pressed={versions.cursor === item.n}
                on:click={() => undoTo(item.n, true)}
              >
                {#if item.index != null}<small>
                    {two(item.index + 1)}
                  </small>{/if}
                <span>{item.title}</span><time>{displayTime(item.at)}</time>
              </button>
            {/each}
            <button
              aria-pressed={versions.cursor === 0}
              on:click={() => undoTo(0)}
            >
              Before recent edits
            </button>
          {/if}
        </div>
      </div>
    </details>
    <details
      inert={!!preview}
      bind:this={namePanel}
      class="naming"
      on:toggle={togglePopover}
    >
      <summary aria-label="Save version" title="Save version (⌘S)">
        <Save size={16} /><span>Save version</span>
      </summary>
      <form class="popover" on:submit|preventDefault={checkpoint}>
        <label for="name-version">Version name</label>
        <div>
          <input
            id="name-version"
            maxlength="64"
            bind:this={nameInput}
            placeholder={'Version ' + two(nextNumber)}
            bind:value={versionName}
          />
          <button
            type="submit"
            disabled={!connected || !!busy || savingVersion}
          >
            Save
          </button>
        </div>
      </form>
    </details>
  {:else}<slot name="save" {preview} />{/if}
  <button
    class="export"
    aria-label="Export"
    disabled={!connected || !!busy || !!preview}
    on:click={openExport}
  >
    <Download size={15} /><span>Export</span>
  </button>
</header>
{#if error}<p role="alert" class="status error">
    {error}<slot name="recovery" /><button
      disabled={saving === 'Saved in browser only'}
      class="icon-button"
      aria-label="Dismiss"
      on:click={() => (error = '')}
    >
      <X size={14} />
    </button>
  </p>{/if}
{#if connected}<main
    style:--ratio={size.width / size.height}
    class:hideLeft
    class:hideRight
    inert={opening || !!busy || !connected}
  >
    {#if showArtwork}<aside class="rail">
        <slot name="artwork" />
      </aside>{:else}<aside class="rail" bind:this={rail} aria-label="Slides">
        <div class="rail-title">
          <button
            class="icon-button dock"
            aria-label="Toggle slides"
            aria-expanded="true"
            title="Hide slides"
            on:click={() => (hideLeft = true)}
          >
            <PanelLeft size={16} />
          </button>
          <b>Slides</b>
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
                disabled={publication.slides.length >= 20}
                on:click={() => slideAction('Add slide')}
              >
                <Plus size={14} />Add slide
              </button>
              <button
                disabled={publication.slides.length >= 20}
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
              draggable="true"
              title={item.alt + ' Drag to reorder.'}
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
                  {outputType(publication, item) === 'mp4'
                    ? durationOf(item) + 's'
                    : outputType(publication, item).toUpperCase()}
                </span>
              </div>
            </button>
          {/each}
        </div>
      </aside>
    {/if}
    {#if !mediaLayout(slide)}<slot name="text" />{:else}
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
              slide={preview || slide}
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
                    if (selected === publication.slides.length - 1) all = false;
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
      bind:this={controls}
      aria-label="Editing tools"
    >
      {#key slide.id}
        {#if !artworkSelected}<MediaInspector
            bind:this={inspector}
            collapse={() => (hideRight = true)}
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
            allowProject={!local}
            {library}
            bind:preview
            {resolveAsset}
            onChange={change}
            onWebsite={(i, prev) => {
              all = false;
              onWebsite(i, prev);
            }}
            {onFiles}
          />{/if}
        {#if !mediaLayout(slide)}<slot name="styles" />{/if}
      {/key}
    </aside>
  </main>{/if}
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
    --bar: 58px;
  }
  header,
  .sync,
  .undogroup,
  .export,
  summary,
  .rail-title,
  .stop,
  .naming form div,
  .tabs,
  .records button,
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
  .sync {
    font-size: 12px;
    color: #636661;
    gap: 5px;
    margin-left: 11px;
  }
  .sync.warning {
    color: #953e27;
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
  .records button:hover,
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
  .naming form {
    padding: 16px;
  }
  .naming label {
    display: block;
    font-size: 12px;
    font-weight: 550;
    margin-bottom: 7px;
  }
  .naming form div {
    gap: 7px;
  }
  .naming input,
  .naming button {
    padding: 7px 10px;
    font-size: 13px;
    border-radius: var(--radius);
  }
  .naming input {
    flex: 1;
    min-width: 0;
    border: 1px solid #c6cac2;
  }
  .tabs {
    border-bottom: 1px solid var(--line);
    gap: 20px;
    padding: 0 15px;
  }
  .tabs button,
  .records button,
  .slideMenu button,
  .stop {
    color: var(--ink);
    background: none;
    border: none;
    text-align: left;
    font-size: 13px;
    padding: 9px 10px;
  }
  .tabs button {
    color: #61675e;
    padding: 12px 0;
    border-radius: 0;
    border-bottom: 2px solid transparent;
  }
  .tabs button[aria-pressed='true'] {
    color: var(--ink);
    font-weight: 600;
    border-color: var(--ink);
  }
  .records {
    padding: 6px;
    max-height: min(435px, 58dvh);
    overflow: auto;
    overscroll-behavior: contain;
  }
  .records p {
    margin: 0;
    padding: 12px 10px;
    font-size: 12px;
    color: var(--muted);
  }
  .records button {
    width: 100%;
    gap: 10px;
    min-height: 38px;
  }
  .records button[aria-pressed='true'] {
    background: var(--surface);
  }
  .records time,
  .records small {
    color: #636960;
    font-variant-numeric: tabular-nums;
    font-size: 11px;
    flex-shrink: 0;
  }
  .records time {
    margin-left: auto;
  }
  .records span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .error {
    justify-content: space-between;
  }
  main {
    display: grid;
    grid-template-columns: clamp(170px, 16.2vw, 224px) minmax(0, 1fr) clamp(
        286px,
        24vw,
        330px
      );
    height: calc(100dvh - var(--bar));
  }
  .error + main {
    height: calc(100dvh - var(--bar) - 51px);
  }
  aside {
    min-width: 0;
    overflow: auto;
  }
  .rail {
    border-right: 1px solid var(--line);
    padding: 0 10px 16px;
    scroll-padding-top: 58px;
  }
  .rail-title {
    font-size: 13px;
    position: sticky;
    top: 0;
    background: white;
    z-index: 4;
    height: 52px;
    padding: 0 1px 0 6px;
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
    gap: 6px 4px;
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
    padding: 0 18px 18px;
    scroll-padding-top: 56px;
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
  @media (max-width: 1020px) {
    .controls {
      padding-inline: 12px;
    }
    .stage {
      padding-inline: 14px;
    }
    .rail {
      padding-inline: 6px;
    }
    header {
      padding-inline: 16px;
    }
  }
  @media (max-width: 880px) {
    .sync {
      font-size: 11px;
    }
    .rail {
      padding-inline: 5px;
    }
    main {
      grid-template-columns: 155px minmax(0, 1fr) 269px;
    }
    .slideMenu .popover {
      width: 141px;
    }
    summary {
      padding-inline: 7px;
    }
  }
  @media (max-width: 800px) {
    main,
    .error + main {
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
      padding: 8px 8px 6px;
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
      gap: 4px;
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
  @media (max-width: 690px) {
    summary {
      justify-content: center;
      width: 32px;
      padding: 0;
    }
    summary span {
      display: none;
    }
    .undogroup {
      padding-right: 4px;
      margin-right: 0;
      gap: 0;
    }
    .sync {
      margin-left: 4px;
      font-size: 0;
      gap: 0;
    }
    .sync.pending::before {
      content: '';
      width: 7px;
      height: 7px;
      border-radius: var(--radius);
      background: #8b783a;
    }
    .sync.warning::before {
      background: #953e27;
    }
    .export {
      margin-left: 4px;
      font-size: 12px;
      padding: 7px 11px;
      gap: 5px;
    }
    header .popover {
      position: absolute;
      top: calc(100% + 6px);
      right: 10px;
    }
    header details {
      position: static;
    }
  }
  @media (max-width: 385px) {
    header {
      padding: 0 6px;
      gap: 0;
    }
    .undogroup button,
    summary {
      width: 27px;
    }
    .export {
      padding: 6px 8px;
    }
    .export :global(svg) {
      display: none;
    }
  }
  .panels {
    display: flex;
    align-items: center;
    border-right: 1px solid var(--line);
    padding-right: 6px;
    margin-right: 3px;
  }
  .panels button[aria-expanded='false'] {
    background: #e7e9e2;
  }
  .rail-title .dock {
    margin-left: -5px;
    margin-right: 3px;
  }
  @media (min-width: 801px) {
    .panels.leftDocked.rightDocked,
    .panels.leftDocked button:first-child,
    .panels.rightDocked button:last-child {
      display: none;
    }
  }
  @media (max-width: 800px) {
    .rail-title .dock {
      display: none;
    }
  }
  main.hideLeft .rail,
  main.hideRight .controls {
    display: none;
  }
  @media (min-width: 801px) {
    main.hideLeft {
      grid-template-columns: minmax(0, 1fr) clamp(280px, 24vw, 330px);
    }
    main.hideRight {
      grid-template-columns: clamp(158px, 16.2vw, 224px) minmax(0, 1fr);
    }
    main.hideRight.hideLeft {
      grid-template-columns: minmax(0, 1fr);
    }
    main.hideLeft :global(.preview-panel) {
      grid-column: 1;
    }
  }
  @media (max-width: 960px) {
    .sync {
      display: none;
    }
    header {
      padding-inline: 9px;
    }
  }
  @media (max-width: 700px) {
    .panels {
      padding: 0;
      border: none;
      margin: 0;
    }
    .panels button {
      width: 24px;
    }
    header {
      gap: 1px;
    }
    .undogroup {
      padding: 0;
    }
  }
  @media (max-width: 530px) {
    header {
      padding-inline: 6px;
    }
    .undogroup button,
    header summary,
    header .export {
      min-width: 24px;
      width: 24px;
      padding-inline: 3px;
    }
    .undogroup {
      margin: 0;
    }
  }
  @media (max-width: 800px) {
    .tile {
      width: 70px;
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
  @media (max-width: 530px) {
    header .export {
      padding: 0;
      height: 30px;
      width: 30px;
      min-width: 30px;
      justify-content: center;
      gap: 0;
    }
    header .export :global(svg) {
      display: block;
    }
    .export span {
      display: none;
    }
  }
</style>
