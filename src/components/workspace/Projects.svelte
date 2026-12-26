<script>
  import { tick } from 'svelte';
  import { ChevronDown, Plus, Check } from 'lucide-svelte';
  import { Star, Search, ArrowRight } from 'lucide-svelte';
  export let library;
  let favorites = [],
    onlyFavorites = false;
  const timeFormat = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  function star(id) {
    try {
      const updated = favorites.includes(id)
        ? favorites.filter((n) => n !== id)
        : [...favorites, id];
      localStorage.setItem(library.favorites, JSON.stringify(updated));
      favorites = updated;
    } catch {
      error = 'This browser cannot save favorites.';
    }
  }
  function cover(p) {
    const slide = p.slides[0];
    const id =
      slide?.materials?.find(Boolean)?.assetId ||
      slide?.assetId ||
      slide?.artwork?.[0]?.assetId;
    return p.assets.find((a) => a.id === id) || p.assets[0];
  }
  async function switchLibrary() {
    await flush();
    await library.switchLocation();
  }
  export let publication, disabled, ready, flush, rename, pause;
  let box,
    projects = [],
    mode = '',
    name = '',
    query = '',
    count = 1,
    field,
    pending = false,
    error = '',
    missing = 0;
  async function run(fn) {
    if (pending) return;
    pending = true;
    error = '';
    try {
      await fn();
    } catch (e) {
      error = e.message;
    } finally {
      pending = false;
    }
  }
  async function open() {
    pause();
    mode = '';
    query = '';
    projects = [];
    missing = 0;
    box.showModal();
    await run(async () => {
      if (ready) await flush();
      const list = await library.list();
      try {
        favorites = JSON.parse(localStorage.getItem(library.favorites) || '[]');
      } catch {
        favorites = [];
      }
      onlyFavorites = false;
      projects = list.projects;
      missing = list.unavailable?.length || 0;
    });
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
    run(async () => {
      await flush();
      if (mode === 'Rename') {
        rename(name.trim());
        await flush();
        box.close();
        return;
      }
      await library.create({
        title: name.trim(),
        copy: mode === 'Duplicate',
        count,
      });

      box.close();
    });
  }
  $: visible = projects
    .filter(
      (p) =>
        (!onlyFavorites || favorites.includes(p.id)) &&
        p.title.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)) ||
        (b.at || 0) - (a.at || 0),
    );
</script>

<button
  title={library.label + ' projects'}
  aria-label="Projects"
  class="current"
  {disabled}
  on:click={open}
>
  <span>{ready ? publication.title : 'Projects'}</span><ChevronDown size={15} />
</button>
<dialog
  aria-label="Projects"
  bind:this={box}
  on:cancel={(e) => {
    if (pending) e.preventDefault();
  }}
  on:close={() => (projects = [])}
>
  {#if !mode}
    <div class="line">
      <h2>Projects</h2>
      <button disabled={!ready || pending} on:click={() => edit('New')}>
        <Plus size={14} />New project
      </button>
    </div>
    <div class="locations">
      <strong>{library.label}</strong>
      {#if library.switchLocation}<button
          class="quiet"
          disabled={pending}
          on:click={() => run(switchLibrary)}
        >
          {library.local ? 'Shared' : 'This Mac'}
          <ArrowRight size={14} />
        </button>{/if}
    </div>
    <div class="filter">
      <label class="search">
        <Search size={15} /><input
          type="search"
          aria-label="Search projects"
          placeholder="Search projects"
          bind:value={query}
        />
      </label>
      <button
        class="quiet"
        aria-label="Show favorites"
        aria-pressed={onlyFavorites}
        on:click={() => (onlyFavorites = !onlyFavorites)}
      >
        <Star size={15} />Favorites
      </button>
    </div>
    <div class="list">
      {#each visible as p (p.id)}
        {@const asset = cover(p)}
        <div class="row" class:chosen={p.id === publication.id}>
          <button
            class="entry"
            aria-current={p.id === publication.id ? 'page' : undefined}
            disabled={pending}
            on:click={() =>
              run(async () => {
                if (p.id !== publication.id) {
                  if (ready) await flush();
                  await library.go(p);
                }
                box.close();
              })}
          >
            <div class="cover">
              {#if asset}
                {#if asset.type === 'video/mp4'}<video
                    src={library.src(asset, p)}
                    preload="metadata"
                    muted
                    playsinline
                  ></video>{:else}<img
                    alt=""
                    loading="lazy"
                    src={library.src(asset, p)}
                  />{/if}
              {:else}<b>{(p.slides[0].headline || p.title).slice(0, 2)}</b>{/if}
            </div>
            <div class="name">
              <span>{p.title}</span>
              <small>
                {p.slides.length}
                {p.slides.length === 1 ? 'slide' : 'slides'}{p.at
                  ? ' / ' + timeFormat.format(new Date(p.at))
                  : ''}
              </small>
            </div>
            {#if p.id === publication.id}<Check size={15} />{/if}
          </button>
          <button
            class="star"
            aria-label={'Favorite ' + p.title}
            aria-pressed={favorites.includes(p.id)}
            on:click={() => star(p.id)}
          >
            <Star
              size={16}
              fill={favorites.includes(p.id) ? 'currentColor' : 'none'}
            />
          </button>
        </div>
      {:else}<p>
          {pending
            ? 'Loading…'
            : onlyFavorites
              ? 'No matching favorites'
              : 'No matching projects'}
        </p>{/each}
    </div>
    {#if missing}<p role="alert">
        {missing} project unavailable. Check that your project files are downloaded.
      </p>{/if}
    <div class="actions">
      <button
        class="quiet"
        disabled={!ready || pending}
        on:click={() => edit('Duplicate')}
      >
        Duplicate
      </button>
      <button
        class="quiet"
        disabled={!ready || pending}
        on:click={() => edit('Rename')}
      >
        Rename
      </button>
      {#if library.importFile}<button
          class="quiet"
          disabled={pending}
          on:click={() => {
            box.close();
            library.importFile();
          }}
        >
          Import
        </button>{/if}
      <button class="quiet end" disabled={pending} on:click={() => box.close()}>
        Close
      </button>
    </div>
    {#if library.signOut}<div class="account">
        <span>{library.email}</span><button
          class="quiet"
          on:click={() =>
            run(async () => {
              await flush();
              await library.signOut();
            })}
        >
          Sign out
        </button>
      </div>{/if}
  {:else}
    <h2>{mode} project</h2>
    <form on:submit|preventDefault={submit}>
      <label>
        Project name<input
          required
          maxlength="75"
          bind:this={field}
          bind:value={name}
          placeholder="Untitled"
        />
      </label>
      {#if mode === 'New'}<label>
          Slides<input
            type="number"
            min="1"
            max="20"
            required
            bind:value={count}
          />
        </label>
      {:else if mode === 'Duplicate'}<p>
          Keep the slides and materials. Start a separate edit history.
        </p>{/if}
      <div class="actions">
        <button
          type="button"
          class="quiet end"
          disabled={pending}
          on:click={() => {
            mode = '';
            error = '';
          }}
        >
          Cancel
        </button><button disabled={!name.trim() || pending}>
          {mode === 'New' ? 'Create' : mode}
        </button>
      </div>
    </form>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
</dialog>

<style>
  .current,
  .line,
  .actions,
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
    letter-spacing: -0.035em;
    white-space: nowrap;
    font-size: 16px;
    background: none;
    border: none;
    padding: 6px;
    margin-left: -6px;
  }
  .current:hover,
  .entry:hover {
    background: #f2f4ef;
  }
  .current :global(svg) {
    flex: none;
  }
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  dialog {
    padding: 22px;
    border: none;
    border-radius: 12px;
    width: min(548px, 95vw);
    font-size: 13px;
    color: var(--ink);
  }
  dialog::backdrop {
    background: #dfe1db;
  }
  .line {
    justify-content: space-between;
  }
  button {
    font-size: 13px;
    padding: 9px 12px;
  }
  h2 {
    font-size: 20px;
    letter-spacing: -0.03em;
    margin: 0;
  }
  .list {
    margin: 18px 0 0;
    max-height: 48dvh;
    overflow: auto;
  }
  .entry {
    width: 100%;
    min-height: 48px;
    border: none;
    border-radius: 5px;
    padding: 8px 10px;
    background: none;
    color: inherit;
    text-align: left;
  }
  .entry[aria-current] {
    background: #ecf1e9;
  }
  small {
    white-space: nowrap;
    font-size: 12px;
    color: #596153;
    margin-left: auto;
  }
  i {
    display: grid;
    place-items: center;
    width: 16px;
  }
  label,
  input {
    display: block;
  }
  label,
  input[type='search'] {
    margin-top: 16px;
  }
  input {
    padding: 9px;
    border: 1px solid #c9ccc4;
    border-radius: 6px;
    width: 100%;
    margin-top: 5px;
  }
  .actions {
    margin-top: 20px;
    border-top: 1px solid #e1e3de;
    padding-top: 16px;
  }
  .end {
    margin-left: auto;
  }
  p {
    color: #565c54;
  }
  p[role='alert'] {
    color: #923d29;
  }
  @media (max-width: 690px) {
    .current {
      font-size: 14px;
      gap: 3px;
      max-width: min(31vw, calc(100vw - 263px));
    }
  }

  .locations,
  .filter,
  .search,
  .row,
  .account {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .locations,
  .account {
    margin-top: 15px;
    justify-content: space-between;
  }
  .locations strong {
    font-weight: 550;
    color: #515750;
  }
  .locations button,
  .account button {
    padding: 4px 8px;
    font-size: 12px;
    border: none;
  }
  .filter {
    margin-top: 12px;
  }
  .filter button {
    padding: 8px 10px;
    font-size: 12px;
  }
  .filter button[aria-pressed='true'] {
    background: #20231f;
    color: white;
  }
  .search {
    flex: 1;
    border: 1px solid #d5d8d2;
    border-radius: 5px;
    padding: 0 10px;
    min-width: 0;
    margin: 0;
  }
  .search input {
    margin: 0;
    border: none;
    padding: 8px 0;
    min-width: 0;
    outline-offset: 0;
  }
  .list {
    max-height: 42dvh;
    margin: 12px 0 0;
  }
  .row {
    border-radius: 6px;
    gap: 2px;
  }
  .row.chosen,
  .entry[aria-current] {
    background: #eef1ea;
  }
  .entry {
    min-width: 0;
    gap: 13px;
  }
  .entry :global(svg) {
    flex: none;
  }
  .entry .name {
    min-width: 0;
    flex: 1;
  }
  .name span,
  .name small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name span {
    font-weight: 550;
    font-size: 14px;
  }
  .name small {
    margin-top: 3px;
    font-size: 11px;
  }
  .star {
    border: 0;
    background: none;
    color: #686e64;
    margin-right: 6px;
    padding: 9px;
  }
  .star:hover,
  .star[aria-pressed='true'] {
    color: #151912;
    background: #e7ebe3;
  }
  .cover {
    width: 48px;
    height: 60px;
    flex: none;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 3px;
    background: #e3e7df;
  }
  .cover img,
  .cover video {
    width: 48px;
    height: 60px;
    object-fit: cover;
  }
  .actions {
    flex-wrap: wrap;
  }
  @media (max-width: 490px) {
    .actions button {
      padding: 7px 8px;
    }
    .filter button {
      font-size: 0;
      gap: 0;
    }
    .entry {
      padding: 6px;
    }
    .cover,
    .cover img,
    .cover video {
      width: 36px;
      height: 45px;
    }
  }
</style>
