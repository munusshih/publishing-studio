<script>
  import Editor from 'studio/components/workspace/Editor.svelte';
  import { createProject, recoverCopy, suffix } from './draft.js';
  import { validate } from 'studio/lib/publication.js';
  import { onMount } from 'svelte';
  import WebsiteDialog from 'studio/components/workspace/WebsiteDialog.svelte';
  import {
    addMaterials,
    prepareFile,
    videoAsset,
  } from 'studio/lib/materials.js';
  import SaveMedia from './SaveMedia.svelte';
  import data from 'desk-seed';
  import {
    persist,
    restore,
    storeFiles,
    isDraft,
    historyList,
    rewind,
  } from './draft.js';
  import { connect, pending, push, fileUrl } from './draft.js';

  let exporter,
    conflict = false,
    versions = { items: [], cursor: 0 };
  let snapshots = [],
    saving = 'Opening draft…',
    opening = true,
    revision = 0;
  async function flush() {
    if (saving === 'Saving…' && saveTimer) {
      clearTimeout(saveTimer);
      schedule('', true);
    }
    await queued;
    if (saving !== 'Saved on Mac')
      throw Error(
        'This tab has unsaved changes. Keep it open until your changes are saved.',
      );
  }
  let publication = structuredClone(data.doc),
    selected = 0,
    slot = 0,
    web,
    time = 0,
    busy = '',
    error = '';

  const urls = new Map(
    Object.entries(data.urls).map(([id, url]) => {
      const [prefix, bytes] = url.split(',');
      return [
        id,
        URL.createObjectURL(
          new Blob([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))], {
            type: prefix.split(':')[1].split(';')[0],
          }),
        ),
      ];
    }),
  );
  const resolveAsset = (a) => urls.get(a.id) || fileUrl(a);
  let saveTimer,
    queued = Promise.resolve(),
    ticket = 0,
    connected = false;
  let noteTimer,
    confirmation = '';
  function savedNote(text) {
    clearTimeout(noteTimer);
    confirmation = text;
    noteTimer = setTimeout(() => (confirmation = ''), 1800);
  }
  function schedule(title = '', now = false) {
    confirmation = '';
    if (!connected) return;
    clearTimeout(saveTimer);
    pending();
    saving = 'Saving…';
    const id = ++ticket;
    const send = () => {
      saveTimer = undefined;
      queued = queued.then(async () => {
        try {
          const { versions: next, backupWarning } = await push(
            publication,
            title,
          );
          conflict = false;
          if (backupWarning)
            error = 'Saved on Mac. Check access to the Studio Backups folder.';
          if (next) {
            snapshots = next;
            if (title) savedNote('Version saved');
          }
          if (id === ticket) saving = 'Saved on Mac';
        } catch (e) {
          conflict = !!e.conflict;
          saving = 'Saved in browser only';
          error = e.message;
        }
      });
    };
    if (title || now) send();
    else saveTimer = setTimeout(send, 230);
  }

  async function checkpoint(name, suggested) {
    if (
      !name &&
      snapshots[0] &&
      JSON.stringify(snapshots[0].canvas) ===
        JSON.stringify(publication.canvas) &&
      JSON.stringify(snapshots[0].slides) === JSON.stringify(publication.slides)
    ) {
      savedNote('Already saved');
      return;
    }
    schedule(name || suggested);
    await queued;
  }
  $: slide = publication.slides[selected];

  function change(index = selected, title = '') {
    publication = { ...publication };
    error = '';
    revision++;
    try {
      persist(publication, data.doc, index, title);
      versions = historyList();
      saving = 'Saved in browser';
      schedule();
    } catch {
      saving = 'Unsaved';
      error = 'Draft storage is full. Free space on your Mac and save again.';
    }
  }
  async function reloadDraft(initial = false) {
    const sequence = revision;
    try {
      let changed = false,
        storedProject;
      if (initial) {
        const server = await connect(data, urls);
        snapshots = server.versions;
        changed = server.changed;
        if (!server.recover) storedProject = server.publication;
        connected = true;
      }
      const currentId = publication.slides[selected]?.id;
      const saved = storedProject || (await restore(data.doc, urls, validate));
      if (saved) validate(saved);
      if (sequence !== revision) return;
      {
        publication = saved || structuredClone(data.doc);
        slot = 0;
        selected = Math.min(
          publication.slides.length - 1,
          initial
            ? Math.max(0, Math.floor(Number(location.hash.slice(1)) || 1) - 1)
            : selected,
        );
        if (!initial) {
          const to = publication.slides.findIndex((s) => s.id === currentId);
          selected = to >= 0 ? to : selected;
        }
      }
      versions = historyList();
      saving = 'Saved on Mac';
      if (changed) schedule();
    } catch (e) {
      connected = false;
      saving = 'Autosave off';
      error = 'Could not restore the local draft. ' + e.message;
    } finally {
      opening = false;
    }
  }
  async function undoTo(n, jump = false) {
    if (opening || busy || n < 0 || n > versions.items.length) return;
    try {
      const index = rewind(n);
      await reloadDraft();
      schedule();
      return jump && index != null ? index : selected;
    } catch (e) {
      error = e.message;
    }
  }
  onMount(() => {
    reloadDraft(true);
    return () => clearTimeout(noteTimer);
  });
  async function attach(entries) {
    const extra = entries.filter((e) => !urls.has(e.asset.id));
    await storeFiles(extra);
    for (const { asset, blob } of extra)
      urls.set(asset.id, URL.createObjectURL(blob));
  }
  function reset() {
    publication.slides[selected] = structuredClone(
      data.doc.slides.find((s) => s.id === slide.id) || {
        ...slide,
        materials: [],
        backdrop: undefined,
        layout: 'sequence',
        motion: 'smooth',
        duration: 10,
        settings: { background: '#fbfbf8' },
        speed: 1,
        gap: 0,
        output: undefined,
      },
    );
    slot = 0;
    change();
  }

  async function run(fn) {
    error = '';
    try {
      busy = 'Preparing…';
      await fn();
    } catch (e) {
      error = e.message;
    } finally {
      busy = '';
    }
  }
  async function add(i, entries) {
    await attach(entries);
    await addMaterials(publication, slide, i, entries, () => {});
    slot = i;
    change();
  }
  async function website(i, settings, blob) {
    await add(i, [
      await videoAsset(
        blob,
        new URL(settings.url).hostname + '.mp4',
        settings.duration,
        settings,
      ),
    ]);
  }

  const goProject = (id) => {
    const next = new URL(location.href);
    next.searchParams.delete('layout');
    if (id) next.searchParams.set('project', id);
    else next.searchParams.delete('project');
    next.hash = '01';
    location.assign(next.href);
  };
  async function listing(endpoint, signal) {
    const response = await fetch('./' + endpoint, { signal });
    if (!response.ok) throw Error('Could not open the project library.');
    return response.json();
  }
  const library = {
    label: 'This Mac',
    local: true,
    favorites: 'studio:stars:' + location.pathname,
    list: (signal) => listing('catalog', signal),
    backups: () => listing('backups' + suffix),
    openBackup: async (key) => {
      await flush();
      const r = await fetch('./open-backup' + suffix, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error || 'Could not open this backup.');
      goProject(result.id);
    },
    storeBackground: async (file) => {
      const entry = await prepareFile(file);
      await attach([entry]);
      return entry.asset;
    },
    listMedia: async (signal) => (await listing('library', signal)).projects,
    src: fileUrl,
    attach: async (a) => {
      const r = await fetch(fileUrl(a));
      if (!r.ok)
        throw Error('File unavailable. Download it to your Mac and try again.');
    },
    go: (p) => goProject(p.projectId),
    create: async (input) => goProject(await createProject(input)),
    switchLocation: async (signal) => {
      let ok = false;
      try {
        const r = await fetch('./shared-status', {
          signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
        });
        ok = r.ok && (await r.json()).available;
      } catch {}
      if (!ok) {
        signal.throwIfAborted();
        const started = await fetch('./start-shared', {
          method: 'POST',
          signal,
        });
        if (started.ok)
          for (let n = 0; n < 18; n++) {
            await new Promise((resolve) => setTimeout(resolve, 500));
            const response = await fetch('./shared-status', { signal });
            if (response.ok && (await response.json()).available) {
              ok = true;
              break;
            }
          }
      }
      if (!ok)
        throw Error('Shared is offline. Your Mac projects are available here.');
      signal.throwIfAborted();
      sessionStorage.setItem(
        'studio:last-local',
        location.pathname + location.search + location.hash,
      );
      location.assign('http://localhost:4321/?desk=' + location.port);
    },
  };
  async function saveCopy() {
    await run(async () => {
      await queued;
      const id = await recoverCopy(publication, data.doc);
      saving = 'Saved on Mac';
      conflict = false;
      goProject(id);
    });
  }
</script>

<svelte:window
  on:storage={(e) => {
    if (isDraft(e) && !busy && saving === 'Saved on Mac') reloadDraft(true);
  }}
  on:beforeunload={(e) => {
    if (
      connected &&
      ['Saving…', 'Unsaved', 'Saved in browser only'].includes(saving)
    ) {
      e.preventDefault();
      e.returnValue = true;
    }
  }}
/>
<Editor
  bind:publication
  bind:selected
  bind:slot
  bind:time
  bind:error
  {connected}
  {opening}
  {busy}
  {saving}
  {confirmation}
  {resolveAsset}
  {change}
  {library}
  {flush}
  onExport={() => exporter.open()}
  onReset={reset}
  onUndo={undoTo}
  onCheckpoint={checkpoint}
  {snapshots}
  {versions}
  onWebsite={(i, prev) => web.open(i, slide, prev)}
  onFiles={(files, i) =>
    run(async () => {
      let batch = [];
      for (const file of files) batch.push(await prepareFile(file));
      await add(i, batch);
    })}
>
  <svelte:fragment slot="recovery">
    {#if conflict}<button class="quiet" disabled={!!busy} on:click={saveCopy}>
        Save as separate project
      </button>
    {:else if saving === 'Saved in browser only'}<button
        class="quiet"
        on:click={() => schedule('', true)}
      >
        Retry save
      </button>{/if}
  </svelte:fragment>
</Editor>
<SaveMedia bind:this={exporter} {publication} {selected} {time} />
<WebsiteDialog bind:this={web} onCapture={website} endpoint="./capture" />
