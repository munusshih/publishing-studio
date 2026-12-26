<script>
  import { tick } from 'svelte';
  import { X, Play } from 'lucide-svelte';
  export let publication, resolveAsset, library, onPick;
  let dialog,
    search,
    projects = [],
    query = '',
    project = '',
    type = '',
    pending = false,
    error = '',
    loading = true,
    limit = 30,
    generation = 0;
  export async function open() {
    query = project = type = error = '';
    limit = 30;
    projects = [publication];
    loading = true;
    const seq = ++generation;
    dialog.showModal();
    await tick();
    search.focus();
    try {
      const more = await library.listMedia();
      if (seq === generation)
        projects = [
          publication,
          ...more.filter((p) => p.id !== publication.id),
        ];
    } catch (e) {
      if (seq === generation) error = e.message;
    } finally {
      if (seq === generation) loading = false;
    }
  }
  function kind(a) {
    return a.website ? 'Website' : a.type === 'video/mp4' ? 'Video' : 'Photo';
  }
  function find(items, project, type, query) {
    const results = new Map();
    for (const p of items) {
      if (project && p.id !== project) continue;
      for (const a of p.assets) {
        if (a.type === 'image/svg+xml' || (type && kind(a) !== type)) continue;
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
    pending = true;
    error = '';
    try {
      if (!publication.assets.some((x) => x.id === a.id)) {
        await library.attach(a, p);
        publication.assets.push(structuredClone(a));
      }
      onPick(a);
      dialog.close();
    } catch (e) {
      error = e.message;
    } finally {
      pending = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-label="Media library"
  on:cancel={(e) => {
    if (pending) e.preventDefault();
  }}
  on:close={() => {
    generation++;
    projects = [];
  }}
>
  <header>
    <div>
      <h2>Media library</h2>
      <span>{library.label} / {entries.length} materials</span>
    </div>
    <button
      class="quiet"
      aria-label="Close library"
      disabled={pending}
      on:click={() => dialog.close()}
    >
      <X size={16} />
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
    <select bind:value={project} aria-label="Filter projects">
      <option value="">All projects</option>{#each projects as p}<option
          value={p.id}
        >
          {p.title}
        </option>{/each}
    </select>
    <select bind:value={type} aria-label="Filter media">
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
      {@const src =
        p.id === publication.id ? resolveAsset(a) : library.src(a, p)}
      {@const name = a.originalName || a.name || kind(a)}
      <button
        title={name + ' / ' + p.title}
        aria-label={'Use ' + name}
        disabled={pending}
        on:click={() => choose(a, p)}
      >
        {#if a.type === 'video/mp4'}<video
            {src}
            muted
            playsinline
            preload="metadata"
          ></video>{:else}<img {src} alt="" loading="lazy" />{/if}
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
    padding: 22px;
    border: 0;
    border-radius: 12px;
    width: min(820px, 95vw);
    max-height: 88dvh;
    color: var(--ink);
  }
  dialog::backdrop {
    background: #dfe1db;
  }
  header,
  .tools {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  h2 {
    font-size: 21px;
    letter-spacing: -0.035em;
    margin: 0;
  }
  .tools {
    margin: 18px 0;
  }
  input,
  select {
    border: 1px solid #d5d7d2;
    background: white;
    font-size: 13px;
    border-radius: 5px;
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
    gap: 12px 6px;
    overflow: auto;
    max-height: 56dvh;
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
    background: #f2f4f0;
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
      max-height: 48dvh;
    }
  }
</style>
