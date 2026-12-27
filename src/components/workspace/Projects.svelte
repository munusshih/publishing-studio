<script>
  import { libraryPreview, previewSource } from '../../lib/library-preview.js';
  import { projectCover } from '../../lib/catalog.js';
  import { slideLimit } from '../../lib/publication.js';
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';
  import Users from 'lucide-svelte/icons/users';
  import ArrowUpRight from 'lucide-svelte/icons/arrow-up-right';
  import { tick, onDestroy } from 'svelte';
  import {
    ChevronDown,
    Plus,
    Check,
    Star,
    Search,
    ArrowRight,
    X,
    Monitor,
  } from 'lucide-svelte';
  import { lightDismiss } from '../../lib/light-dismiss.js';

  export let library, publication, disabled, ready, flush, rename, suspend;
  let trigger,
    box,
    search,
    field,
    opened = false,
    resume;
  let projects = [],
    source = '',
    favorites = [],
    scope = 'All',
    onlyFavorites = false;
  let mode = '',
    name = '',
    query = '',
    count = 1;
  let request,
    navigation,
    loading = false,
    pending = '',
    error = '',
    listError = '',
    missing = 0;
  const date = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  function star(id) {
    const next = favorites.includes(id)
      ? favorites.filter((n) => n !== id)
      : [...favorites, id];
    try {
      localStorage.setItem(library.favorites, JSON.stringify(next));
      favorites = next;
    } catch {
      error = 'This browser cannot save favorites.';
    }
  }
  async function refresh(force = false) {
    request?.abort();
    const task = (request = new AbortController());
    loading = true;
    listError = '';
    missing = 0;
    const timeout = setTimeout(() => task.abort(), 15000);
    try {
      const list = await library.list(task.signal, force);
      if (request !== task || task.signal.aborted) return;
      projects = list.projects;
      if (list.offline) listError = 'Shared is unavailable.';
      missing = list.unavailable?.length || 0;
    } catch (e) {
      if (request === task) listError = e.message;
    } finally {
      clearTimeout(timeout);
      if (request === task) {
        if (task.signal.aborted) listError = 'Loading took too long.';
        loading = false;
      }
    }
  }
  function stopLoading() {
    request?.abort();
    request = null;
    loading = false;
  }
  onDestroy(() => {
    stopLoading();
    navigation?.abort();
  });
  async function open() {
    if (opened) return;
    resume = suspend();
    mode = query = error = '';
    if (source !== library.favorites) {
      source = library.favorites;
      projects = library.recent || [];
    }
    try {
      const stored = JSON.parse(localStorage.getItem(source));
      favorites = Array.isArray(stored) ? stored : [];
    } catch {
      favorites = [];
    }
    scope = 'All';
    onlyFavorites = false;
    opened = true;
    const bounds = trigger.getBoundingClientRect();
    box.style.setProperty('--anchor', Math.max(12, bounds.left) + 'px');
    await tick();
    box.showModal();
    box.querySelector('.list').scrollTop = 0;
    if (matchMedia('(pointer:fine)').matches)
      search.focus({ preventScroll: true });
    else box.focus({ preventScroll: true });
    // Browsing never waits on a disk save or a remote library.
    refresh();
  }
  function close() {
    if (pending && !navigation) return;
    navigation?.abort();
    navigation = null;
    pending = '';
    stopLoading();
    opened = false;
    box.close();
    trigger.focus({ preventScroll: true });
    resume?.();
    resume = null;
  }
  async function run(label, fn, canCancel = false) {
    if (pending) return;
    const controller = canCancel ? new AbortController() : null;
    navigation = controller;
    pending = label;
    error = '';
    try {
      if (ready) await flush();
      controller?.signal.throwIfAborted();
      await fn(controller?.signal);
      controller?.signal.throwIfAborted();
      navigation = null;
      pending = '';
      close();
    } catch (e) {
      if (controller?.signal.aborted) return;
      error = e.message;
      navigation = null;
      pending = '';
    }
  }
  function choose(p) {
    if (p.id === publication.id) close();
    else
      run('Opening ' + p.title + '…', (signal) => library.go(p, signal), true);
  }
  async function edit(action) {
    name =
      action === 'Rename'
        ? publication.title
        : action === 'Duplicate'
          ? publication.title.slice(0, 69) + ' copy'
          : '';
    mode = action;
    count = 1;
    error = '';
    await tick();
    field.focus();
    field.select();
  }
  function submit() {
    if (!name.trim() || pending) return;
    run(mode === 'Rename' ? 'Renaming…' : 'Creating project…', async () => {
      if (mode === 'Rename') {
        rename(name.trim());
        await flush();
      } else
        await library.create({
          title: name.trim(),
          copy: mode === 'Duplicate',
          count,
        });
    });
  }
  function accessLabel(p) {
    if (p.newer) return 'Team update available';
    if (!p.revision) return 'Browser draft';
    if (p.dirty) return 'Team / Unshared edits';
    return p.updatedBy ? 'Team / ' + p.updatedBy : 'Team';
  }
  // A shared project with local edits belongs in both lists, once per list.
  $: current = ready
    ? library.local
      ? publication
      : {
          ...publication,
          dirty: library.dirty,
          revision: library.revision,
          updatedBy: library.updatedBy,
          newer: library.newer,
        }
    : null;
  $: visible = (
    current
      ? [current, ...projects.filter((p) => p.id !== current.id)]
      : [...projects]
  )
    .filter(
      (p) =>
        (scope === 'All' || (scope === 'Team' ? p.revision : p.dirty)) &&
        (!onlyFavorites || favorites.includes(p.id)) &&
        p.title.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.id === current?.id) - Number(a.id === current?.id) ||
        Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)) ||
        (b.at || 0) - (a.at || 0),
    );
</script>

<button
  bind:this={trigger}
  title={library.label + ' projects'}
  aria-label="Projects"
  class="current"
  aria-haspopup="dialog"
  aria-expanded={opened}
  {disabled}
  on:click={open}
>
  <span>{ready ? publication.title : 'Projects'}</span><ChevronDown size={15} />
</button>
<dialog
  aria-label={mode ? mode + ' project' : 'Projects'}
  bind:this={box}
  use:lightDismiss
  closedby={pending && !navigation ? 'none' : 'closerequest'}
  on:cancel|preventDefault={close}
>
  <header class="dialog-heading">
    <h2>{mode ? mode + ' project' : 'Projects'}</h2>
    {#if !mode}
      <button
        class="new"
        disabled={!ready || !!pending}
        on:click={() => edit('New')}
      >
        <Plus size={14} />New project
      </button>
    {/if}
    <button
      class="icon-button"
      aria-label="Close projects"
      title="Back to editor (Esc)"
      on:click={close}
      disabled={!!pending && !navigation}
    >
      <X size={18} />
    </button>
  </header>
  {#if !mode}
    <div class="filter">
      <label class="search">
        <Search size={15} /><input
          type="search"
          aria-label="Search projects"
          placeholder="Search projects"
          bind:this={search}
          bind:value={query}
        />
      </label>
      <button
        class="quiet"
        title="Show favorites"
        aria-label="Show favorites"
        aria-pressed={onlyFavorites}
        on:click={() => (onlyFavorites = !onlyFavorites)}
      >
        <Star size={15} fill={onlyFavorites ? 'currentColor' : 'none'} /><span>
          Favorites
        </span>
      </button>
    </div>
    {#if !library.local}
      <div role="group" aria-label="Project access" class="segments access">
        {#each ['All', 'Team', 'My drafts'] as option}
          <button
            aria-pressed={scope === option}
            on:click={() => (scope = option)}
          >
            {#if option === 'Team'}<Users
                size={14}
              />{:else if option === 'My drafts'}<Monitor size={13} />{/if}
            {option}
          </button>
        {/each}
      </div>
    {/if}
    <div class="list" aria-busy={loading}>
      {#if opened}
        {#each visible as p (p.id)}
          {@const asset = projectCover(p)}
          {@const count = p.slideCount ?? p.slides?.length}
          {@const active = p.id === current?.id}
          <div class="row" class:active>
            <button
              class="entry"
              aria-current={active ? 'page' : undefined}
              disabled={!!pending}
              on:click={() => choose(p)}
            >
              <span class="cover">
                {#if asset}
                  {#if asset.type === 'video/mp4'}<video
                      use:libraryPreview={previewSource(library, asset, p)}
                      preload="metadata"
                      muted
                      playsinline
                    ></video>
                  {:else}<img
                      alt=""
                      decoding="async"
                      use:libraryPreview={previewSource(library, asset, p)}
                    />{/if}
                {:else}<b>
                    {(p.slides?.[0]?.headline || p.title).slice(0, 2)}
                  </b>{/if}
              </span>
              <span class="name">
                <strong>{p.title}</strong><small>
                  {count}
                  {count === 1 ? 'slide' : 'slides'}{library.local
                    ? ''
                    : ' / ' + accessLabel(p)}{!active && p.at
                    ? ' / ' + date.format(new Date(p.at))
                    : ''}
                </small>
              </span>
              {#if active}<Check size={16} />{/if}
            </button>
            <button
              class="icon-button star"
              aria-label={'Favorite ' + p.title}
              aria-pressed={favorites.includes(p.id)}
              on:click={() => star(p.id)}
            >
              <Star
                size={16}
                fill={favorites.includes(p.id) ? 'currentColor' : 'none'}
              />
            </button>
            {#if active}<div class="manage">
                <button disabled={!!pending} on:click={() => edit('Rename')}>
                  Rename
                </button>
                <button disabled={!!pending} on:click={() => edit('Duplicate')}>
                  Duplicate
                </button>
              </div>{/if}
          </div>
        {:else}
          {#if !loading && !listError}<p>
              {onlyFavorites
                ? 'No matching favorites'
                : query.trim() || scope === 'All'
                  ? 'No matching projects'
                  : scope === 'Team'
                    ? 'Use Share to let the team edit a project.'
                    : 'No drafts in this browser.'}
            </p>{/if}
        {/each}
      {/if}
      {#if loading}<p role="status">Updating projects…</p>{/if}
      {#if listError || missing}
        <p class="retry" role="alert">
          {listError
            ? 'Couldn’t update projects.'
            : missing + ' unavailable. Check local files.'}<button
            class="quiet"
            on:click={() => refresh(true)}
          >
            Retry
          </button>
        </p>
      {/if}
    </div>
    <footer>
      <span>
        {#if library.local}<Monitor size={15} />{library.label}
        {:else}<button
            class="other"
            disabled={loading || !!pending}
            on:click={() => refresh(true)}
            aria-label="Refresh projects"
            title="Check for new team projects"
          >
            <RefreshCw size={14} />Refresh
          </button>{/if}
      </span>
      {#if library.importFile}<button
          disabled={!!pending}
          on:click={() => {
            close();
            library.importFile();
          }}
        >
          Import
        </button>{/if}
      {#if library.local}
        <a
          class="other"
          href="https://social.coassembly.work/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Shared in a new tab"
          on:click={close}
        >
          Open Shared <ArrowUpRight size={14} />
        </a>
      {:else if library.switchLocation}<button
          class="other"
          disabled={!!pending}
          on:click={() => run('Connecting…', library.switchLocation, true)}
        >
          This Mac<ArrowRight size={14} />
        </button>{/if}
    </footer>
    {#if library.signOut}<div class="account">
        <span>{library.email}</span><button
          disabled={!!pending}
          on:click={() => run('Signing out…', library.signOut)}
        >
          Sign out
        </button>
      </div>{/if}
  {:else}
    <form on:submit|preventDefault={submit}>
      <label class="field">
        Project name<input
          required
          maxlength="75"
          bind:this={field}
          bind:value={name}
          placeholder="Untitled"
        />
      </label>
      {#if mode === 'New'}
        <label class="field">
          Slides<input
            type="number"
            min="1"
            max={slideLimit}
            required
            bind:value={count}
          />
        </label>
        {#if !library.local}<p>
            Starts in My drafts. Use Share when your team can edit it.
          </p>{/if}
      {:else if mode === 'Duplicate'}
        <p>Keep the slides and materials. Start a separate edit history.</p>
      {/if}
      <div class="actions">
        <button
          type="button"
          class="quiet"
          disabled={!!pending}
          on:click={async () => {
            mode = '';
            error = '';
            await tick();
            search.focus();
          }}
        >
          Cancel
        </button>
        <button disabled={!name.trim() || !!pending}>
          {mode === 'New' ? 'Create' : mode}
        </button>
      </div>
    </form>
  {/if}
  {#if pending}<p role="status">{pending}</p>{/if}
  {#if error}<p role="alert">{error}</p>{/if}
</dialog>

<style>
  .current,
  .filter,
  .search,
  .row,
  .entry,
  .manage,
  .actions,
  footer,
  .account,
  footer span,
  button {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .current {
    min-width: 0;
    max-width: 32vw;
    color: inherit;
    font-weight: 600;
    letter-spacing: -0.03em;
    white-space: nowrap;
    font-size: 16px;
    background: none;
    border: 0;
    padding: 6px;
    margin-left: -6px;
  }
  .icon-button {
    justify-content: center;
  }
  .current:hover,
  .current[aria-expanded='true'],
  .row:hover,
  .active {
    background: var(--surface);
  }
  button :global(svg) {
    flex-shrink: 0;
  }
  .name,
  .current span,
  .account span,
  .name strong,
  .name small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  dialog {
    --menu-width: min(434px, 100vw - 24px);
    position: fixed;
    inset: calc(var(--bar) - 3px) auto auto
      min(var(--anchor, 12px), 100vw - var(--menu-width) - 12px);
    width: var(--menu-width);
    margin: 0;
    padding: 0;
    max-height: calc(100dvh - var(--bar) - 12px);
    font-size: 13px;
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  .dialog-heading {
    padding: 16px 16px 14px 20px;
    margin: 0;
    gap: 10px;
  }
  .dialog-heading h2 {
    margin-right: auto;
  }
  .new,
  .filter button,
  .retry button {
    font-size: 12px;
    font-weight: 500;
    height: 32px;
    padding: 0 10px;
    gap: 5px;
  }
  .filter {
    margin: 0 20px 12px;
    gap: 8px;
  }
  .access {
    flex: none;
    margin: 0 20px 10px;
  }
  .access button {
    justify-content: center;
    gap: 5px;
    white-space: nowrap;
  }
  .search {
    padding: 0 10px;
    min-width: 0;
    flex: 1;
    background: var(--surface);
    border-radius: var(--radius);
    height: 34px;
    color: var(--muted);
  }
  .search:focus-within {
    box-shadow: inset 0 0 0 1px var(--edge);
  }
  .search input {
    color: var(--ink);
    margin: 0;
    padding: 0;
    flex: 1;
    min-width: 0;
    border: 0;
    background: none;
    outline: 0;
    font-size: 13px;
  }
  .search:has(input:focus-visible) {
    outline: 1px solid var(--ink);
  }
  .filter button {
    height: 34px;
  }
  .filter button[aria-pressed='true'] {
    color: var(--paper);
    background: var(--ink);
    border-color: var(--ink);
  }
  .list {
    min-height: 60px;
    max-height: min(465px, 52dvh);
    overscroll-behavior: contain;
    overflow: auto;
    padding: 0 10px 10px;
    scroll-padding: 6px;
  }
  .row {
    position: relative;
    border-radius: var(--radius);
    padding: 0 7px 0 0;
    gap: 0;
  }
  .row + .row {
    margin-top: 2px;
  }
  .entry {
    flex: 1;
    min-width: 0;
    border: none;
    gap: 12px;
    color: inherit;
    background: none;
    text-align: left;
    padding: 10px;
  }
  .cover {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 50px;
    background: var(--line);
    overflow: hidden;
    border-radius: 2px;
  }
  .cover img,
  .cover video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    min-width: 0;
    min-height: 0;
  }
  .active .cover {
    width: 48px;
    height: 60px;
  }
  .name {
    min-width: 0;
    flex: 1;
  }
  .active .name {
    padding-bottom: 22px;
  }
  .name strong,
  .name small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: block;
  }
  strong {
    font-size: 14px;
    font-weight: 550;
    letter-spacing: -0.01em;
  }
  small {
    font-size: 12px;
    color: var(--muted);
    margin-top: 1px;
  }
  .manage {
    position: absolute;
    bottom: 5px;
    left: 64px;
    gap: 2px;
  }
  .manage button,
  footer a,
  footer button,
  .account button {
    font-weight: 500;
    font-size: 12px;
    padding: 4px 6px;
    background: none;
    border: 0;
    color: inherit;
  }
  .manage button:hover,
  footer a:hover,
  footer button:hover,
  .account button:hover {
    text-decoration: underline;
  }
  .star {
    color: var(--muted);
    flex: none;
  }
  .star[aria-pressed='true'] {
    color: var(--ink);
  }
  footer,
  .account {
    border-top: 1px solid var(--line);
    padding: 10px 14px 10px 20px;
    justify-content: space-between;
  }
  footer span,
  .account span {
    font-size: 12px;
    color: var(--muted);
    margin-right: auto;
  }
  .other {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  form {
    padding: 0 20px 20px;
    overflow: auto;
  }
  .actions {
    justify-content: flex-end;
  }
  p {
    font-size: 12px;
    color: var(--muted);
    padding: 0 20px;
    margin: 0 0 14px;
  }
  .list p {
    margin: 12px 0 4px;
    padding-inline: 10px;
  }
  .retry {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  form p {
    padding: 0;
  }
  @media (max-width: 690px) {
    .current {
      margin-left: 0;
      font-size: 14px;
      gap: 3px;
      padding-inline: 3px;
      max-width: max(66px, min(40vw, calc(100vw - 218px)));
    }
    dialog {
      left: 12px;
    }
  }
  @media (max-width: 425px) {
    .filter button span {
      display: none;
    }
    .dialog-heading .icon-button {
      width: 34px;
      height: 34px;
    }
    .filter button {
      padding: 0 9px;
    }
    .star {
      width: 34px;
      height: 36px;
      justify-content: center;
    }
    .dialog-heading {
      gap: 6px;
    }
  }
  @media (max-height: 520px) {
    dialog {
      top: 8px;
      max-height: calc(100dvh - 16px);
    }
    .dialog-heading,
    footer {
      padding-block: 7px;
    }
  }
</style>
