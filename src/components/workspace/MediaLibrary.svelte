<script>
  import { libraryPreview, previewSource } from '../../lib/library-preview.js';
  import { tick, onDestroy } from 'svelte';
  import { lightDismiss } from '../../lib/light-dismiss.js';
  let request;
  onDestroy(() => request?.abort());
  import { X, Play } from 'lucide-svelte';
  export let publication, resolveAsset, library, onPick;
  export let addToProject = true;
  let dialog,
    search,
    projects = [],
    query = '',
    project = '',
    type = '',
    photosOnly = false,
    pending = false,
    error = '',
    loading = true,
    limit = 30,
    generation = 0;
  export async function open(photos = false) {
    photosOnly = photos === true;
    query = type = error = '';
    project = library.projectMedia ? publication.id : '';
    if (photosOnly) type = 'Photo';
    limit = 30;
    pending = false;
    projects = [publication];
    loading = true;
    const seq = ++generation;
    request?.abort();
    const task = (request = new AbortController());
    dialog.showModal();
    await tick();
    if (seq !== generation) return;
    if (matchMedia('(pointer:fine)').matches) search.focus();
    else dialog.focus();
    const timeout = setTimeout(() => task.abort(), 15000);
    try {
      const more = await library.listMedia(task.signal);
      if (seq === generation)
        projects = [
          publication,
          ...more.filter((p) => p.id !== publication.id),
        ];
    } catch (e) {
      if (seq === generation)
        error = task.signal.aborted
          ? 'Other projects took too long to load.'
          : e.message;
    } finally {
      clearTimeout(timeout);
      if (seq === generation) loading = false;
    }
  }
  // Shared opens on this project. Load other documents only when selected,
  // including an explicit All projects search. Mac already has the full list.
  async function selectProject(id) {
    project = id;
    if (!library.projectMedia) return;
    request?.abort();
    const task = (request = new AbortController());
    error = '';
    loading = true;
    try {
      for (const p of projects) {
        if ((id && p.id !== id) || p.assets) continue;
        const assets = await library.projectMedia(p, task.signal);
        task.signal.throwIfAborted();
        projects = projects.map((row) =>
          row.id === p.id ? { ...row, assets } : row,
        );
      }
    } catch (e) {
      if (!task.signal.aborted) error = e.message;
    } finally {
      if (request === task) loading = false;
    }
  }
  function kind(a) {
    return a.website ? 'Website' : a.type === 'video/mp4' ? 'Video' : 'Photo';
  }
  function find(items, project, type, query) {
    const results = new Map();
    for (const p of items) {
      if (project && p.id !== project) continue;
      for (const a of p.assets || []) {
        if (
          (a.type === 'image/svg+xml' && a.source !== 'library') ||
          (type && kind(a) !== type)
        )
          continue;
        if (
          ![p.title, a.originalName, a.name, a.website?.url, kind(a)]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        )
          continue;
        if (!results.has(a.id)) results.set(a.id, { a, p });
      }
    }
    return [...results.values()];
  }
  $: entries = find(projects, project, type, query);
  async function choose(a, p) {
    if (pending) return;
    const seq = generation;
    pending = true;
    error = '';
    try {
      if (!publication.assets.some((x) => x.id === a.id)) {
        await library.attach(a, p);
        if (seq !== generation || !dialog.open) return;
        if (addToProject) publication.assets.push(structuredClone(a));
      }
      onPick(a);
      dialog.close();
    } catch (e) {
      if (seq === generation) error = e.message;
    } finally {
      if (seq === generation) pending = false;
    }
  }
</script>

<dialog
  use:lightDismiss
  bind:this={dialog}
  aria-label="Media library"
  on:close={() => {
    if (dialog.open) return;
    request?.abort();
    pending = false;
    generation++;
    projects = [];
  }}
>
  <header class="dialog-heading">
    <div>
      <h2>{photosOnly ? 'Choose a print photo' : 'Media library'}</h2>
      <span>{library.label} / {entries.length} materials</span>
    </div>
    <button
      class="icon-button"
      aria-label="Close library"
      title="Close (Esc)"
      on:click={() => dialog.close()}
    >
      <X size={18} />
    </button>
  </header>
  <div class="tools" on:input={() => (limit = 30)}>
    <input
      bind:this={search}
      type="search"
      aria-label="Search materials"
      placeholder="Search files or projects"
      bind:value={query}
    />
    <select
      value={project}
      on:change={(e) => selectProject(e.currentTarget.value)}
      aria-label="Filter projects"
      disabled={projects.length === 1 && loading}
    >
      <option value="">All projects</option>{#each projects as p}<option
          value={p.id}
        >
          {p.title}
        </option>{/each}
    </select>
    <select disabled={photosOnly} bind:value={type} aria-label="Filter media">
      <option value="">
        All media
      </option>{#each ['Photo', 'Video', 'Website'] as k}<option value={k}>
          {k}
        </option>{/each}
    </select>
  </div>
  {#if error}<p role="alert">{error}</p>{/if}
  {#if pending || loading}<p role="status">
      {pending ? 'Adding material…' : 'Loading projects…'}
    </p>{/if}
  <div class="results">
    {#each entries.slice(0, limit) as { a, p } (a.id)}
      {@const preview =
        p.id === publication.id
          ? { src: resolveAsset(a) }
          : previewSource(library, a, p)}
      {@const name = a.originalName || a.name || kind(a)}
      <button
        title={name + ' / ' + p.title}
        aria-label={'Use ' + name}
        disabled={pending}
        on:click={() => choose(a, p)}
      >
        {#if a.type === 'video/mp4'}<video
            use:libraryPreview={preview}
            muted
            playsinline
            preload="metadata"
          ></video>{:else}<img
            use:libraryPreview={preview}
            alt=""
            decoding="async"
          />{/if}
        <strong>
          {#if a.type === 'video/mp4'}<Play size={10} />{/if}
          {name}
        </strong>
        <span>{p.title}</span>
      </button>
    {:else}{#if !loading}<p>No matching materials</p>{/if}{/each}
  </div>
  {#if entries.length > limit}<button
      class="quiet more"
      on:click={() => (limit += 30)}
    >
      Show more
    </button>{/if}
</dialog>

<style>
  dialog {
    width: min(790px, calc(100vw - 24px));
    max-height: min(88dvh, calc(100dvh - 24px));
  }
  .tools {
    display: flex;
    gap: 8px;
    margin: 0 0 16px;
  }
  input,
  select {
    border: 1px solid var(--edge);
    background: white;
    font-size: 13px;
    border-radius: var(--radius);
    padding: 9px;
    min-width: 0;
    flex: 1;
  }
  input {
    flex: 2;
  }
  .results {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
    gap: 14px 6px;
    overflow: auto;
    max-height: min(56dvh, 490px);
    overscroll-behavior: contain;
  }
  .results button {
    padding: 4px;
    text-align: left;
    min-width: 0;
    background: #fff;
    color: var(--ink);
    border: 1px solid white;
  }
  .results button:hover {
    background: var(--surface);
    border-color: #242721;
  }
  img,
  video {
    display: block;
    background: #f2f4ef;
    width: 100%;
    aspect-ratio: 1.32;
    object-fit: cover;
    margin-bottom: 7px;
    border-radius: 3px;
  }
  strong,
  span {
    font-weight: 500;
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  span {
    font-size: 11px;
    color: #60665c;
  }
  .more {
    margin: 15px auto 0;
    display: block;
  }
  p {
    grid-column: 1/-1;
    font-size: 13px;
  }
  p[role='alert'] {
    color: #902a24;
  }
  @media (max-width: 570px) {
    .tools {
      flex-wrap: wrap;
    }
    input {
      flex-basis: 100%;
    }
    .results {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      max-height: 48dvh;
    }
  }
</style>
