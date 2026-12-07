<script>
  import { onMount } from 'svelte';
  import SignIn from './SignIn.svelte';
  import SlideStyleInspector from './SlideStyleInspector.svelte';
  import { applyAppearance, applyTheme } from '../../lib/appearance.js';
  import DocumentToolbar from './DocumentToolbar.svelte';
  import CanvasStatusBar from './CanvasStatusBar.svelte';
  import ExportDialog from './ExportDialog.svelte';
  import Dialog from './Dialog.svelte';
  import Carousel from './Carousel.svelte';
  import SlideNavigator from './SlideNavigator.svelte';
  import AssetLibrary from './AssetLibrary.svelte';
  import ArtworkInspector from './ArtworkInspector.svelte';

  import {
    libraryAssets,
    findLibraryAsset,
    artworkDefaults,
  } from '../../lib/asset-library.js';
  import { example } from '../../lib/example.js';
  import {
    normalizePublication,
    addSlide,
    duplicateSlide,
    removeSlide,
    moveSlide,
    validate,
  } from '../../lib/publication.js';
  import { read, write } from '../../lib/drafts.js';
  import { api, login, base64, fileUrl } from '../../lib/shared.js';
  import { optimizeImage, importSvg } from '../../lib/media.js';
  import { download } from '../../lib/dom.js';
  let loading = true,
    busy = false,
    error = '',
    notice = '',
    user = null,
    config = {},
    publication = null,
    revision = null,
    selected = 0,
    dirty = false,
    tick = 0,
    lastExport = null,
    progress = '',
    library = [],
    history = [],
    libraryDialog,
    exportDialog,
    historyDialog,
    leftTab = 'slides',
    artworkId = null;
  $: activeArtwork = publication?.slides[selected]?.artwork?.find(
    (a) => a.id === artworkId,
  );
  $: activeAsset = activeArtwork
    ? findLibraryAsset(activeArtwork.assetId) ||
      publication?.assets.find((a) => a.id === activeArtwork.assetId)
    : null;
  const palettes = {
    paper: ['#f8f7f3', '#252525', '#252525'],
    ink: ['#252525', '#f8f7f3', '#f8f7f3'],
  };
  const urls = new Map();
  let drafts = Promise.resolve();
  const draftKey = () => `${user.id}:workspace`;
  onMount(() => {
    if (location.hostname === '127.0.0.1') {
      location.replace(location.href.replace('127.0.0.1', 'localhost'));
      return;
    }
    start();
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  });
  async function start() {
    try {
      const session = await api('session');
      config = session.config;
      user = session.user;
      if (user) await openWorkspace();
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }
  async function run(work) {
    busy = true;
    error = '';
    notice = '';
    try {
      await work();
    } catch (e) {
      error = e.message;
      if (e.status === 401) user = null;
    } finally {
      busy = false;
    }
  }
  async function signIn() {
    await run(async () => {
      user = (await login(config)).user;
      await openWorkspace();
    });
  }
  async function signOut() {
    await run(async () => {
      await api('logout', {});
      const [{ getApps }, { getAuth, signOut }] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
      ]);
      if (getApps().length) await signOut(getAuth());
      user = null;
      publication = null;
      lastExport = null;
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    });
  }
  async function openWorkspace() {
    const saved = await read('drafts', draftKey());
    library = (await api('list')).sort((a, b) =>
      a.title.localeCompare(b.title),
    );
    if (saved) {
      await open(saved.publication, saved.revision, saved.dirty);
    } else if (library.length) {
      const data = await api(`load&id=${library[0].id}`);
      await open(data.value, data.revision);
    } else await open(example(), null, true);
  }
  async function open(content, rev = null, isDirty = false) {
    content = normalizePublication(content);
    validate(content);
    publication = content;
    revision = rev;
    selected = 0;
    dirty = isDirty;
    lastExport = null;
    tick++;
    for (const asset of publication.assets) {
      const blob = await read('files', asset.id);
      if (blob && !urls.has(asset.id))
        urls.set(asset.id, URL.createObjectURL(blob));
    }
  }
  function resolveAsset(asset) {
    if (asset.source === 'library') return asset.path;
    return urls.get(asset.id) || fileUrl(publication.id, asset.path);
  }
  function persist() {
    if (!user || !publication) return;
    const key = draftKey(),
      value = { publication: structuredClone(publication), revision, dirty };
    const publicationKey = `${user.id}:publication:${publication.id}`;
    drafts = drafts
      .catch(() => {})
      .then(async () => {
        await write('drafts', publicationKey, value);
        await write('drafts', key, value);
      })
      .catch(() => {})
      .then(() => write('drafts', key, value))
      .catch(() => {
        error =
          'Local recovery storage is full. Save to the shared workspace before closing.';
      });
  }
  function changed() {
    dirty = true;
    publication = { ...publication };
    tick++;
    persist();
  }
  function action(name) {
    if (
      publication.slides.length >= 20 &&
      ['add', 'duplicate'].includes(name)
    ) {
      error = 'Use at most 20 slides.';
      return;
    }
    const operations = {
      add: () => addSlide(publication, selected),
      duplicate: () => duplicateSlide(publication, selected),
      remove: () => removeSlide(publication, selected),
      earlier: () => moveSlide(publication, selected, -1),
      later: () => moveSlide(publication, selected, 1),
    };
    selected = operations[name]();
    changed();
  }
  async function upload(file) {
    if (!file) return;
    await run(async () => {
      const { blob, asset } =
        file.type === 'image/svg+xml' || file.name.endsWith('.svg')
          ? await importSvg(file)
          : await optimizeImage(file);
      await write('files', asset.id, blob);
      if (!publication.assets.some((a) => a.id === asset.id))
        publication.assets.push(asset);
      urls.set(asset.id, URL.createObjectURL(blob));
      addArtwork(asset.id);
      leftTab = 'assets';
    });
  }
  async function save() {
    const source = structuredClone(publication);
    validate(source);
    const assets = [];
    for (const asset of source.assets) {
      const blob = await read('files', asset.id);
      if (blob) assets.push({ path: asset.path, base64: await base64(blob) });
    }
    const result = await api('save', {
      id: source.id,
      publication: source,
      revision,
      assets,
    });
    revision = result.revision;
    dirty = JSON.stringify(source) !== JSON.stringify(publication);
    persist();
  }
  async function downloadSlide() {
    await run(async () => {
      const { exportImage } = await import('../../lib/export.js');
      download(
        await exportImage(
          publication,
          'feed',
          resolveAsset,
          palettes,
          publication.slides[selected],
        ),
        `feed-${String(selected + 1).padStart(2, '0')}.jpg`,
      );
    });
  }
  async function exportCarousel() {
    await run(async () => {
      await save();
      const source = structuredClone(publication),
        sourceRevision = revision;
      const { exportImage } = await import('../../lib/export.js'),
        { zipSync, strToU8 } = await import('fflate');
      const files = [],
        entries = {
          'source.json': strToU8(JSON.stringify(source, null, 2)),
        };
      for (const [i, slide] of source.slides.entries()) {
        progress = `Rendering ${i + 1} of ${source.slides.length}…`;
        const blob = await exportImage(
          source,
          'feed',
          resolveAsset,
          palettes,
          slide,
        );
        files.push({ base64: await base64(blob) });
        entries[`feed-${String(i + 1).padStart(2, '0')}.jpg`] = new Uint8Array(
          await blob.arrayBuffer(),
        );
      }
      lastExport = await api('export', {
        id: source.id,
        revision: sourceRevision,
        files,
      });
      entries['manifest.json'] = strToU8(JSON.stringify(lastExport, null, 2));
      entries['accessibility.txt'] = strToU8(
        source.slides
          .map((s, i) => `${i + 1}: ${s.alt || source.alt}`)
          .join('\n'),
      );
      download(
        new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }),
        'carousel.zip',
      );
      progress =
        'Export preserved. You can now record this exact revision as published.';
    });
  }
  function addArtwork(assetId, position) {
    const slide = publication.slides[selected];
    if ((slide.artwork || []).length >= 20) {
      error = 'Use at most 20 artwork items per slide.';
      return;
    }
    const artwork = { ...artworkDefaults(assetId), ...position };
    slide.artwork ||= [];
    slide.artwork.push(artwork);
    artworkId = artwork.id;
    changed();
  }
  function deleteArtwork(id = artworkId) {
    publication.slides[selected].artwork = publication.slides[
      selected
    ].artwork.filter((a) => a.id !== id);
    artworkId = null;
    changed();
  }
  function transformArtwork(updated) {
    const item = publication.slides[selected].artwork.find(
      (a) => a.id === updated.id,
    );
    if (item) Object.assign(item, updated);
    changed();
  }
  function directText(key, value) {
    if (key === 'credits') publication.credits = value;
    else publication.slides[selected][key] = value;
    changed();
  }
  function selectSlide(i) {
    selected = i;
    artworkId = null;
  }

  async function publish() {
    await run(async () => {
      await api('publish', {
        id: lastExport.publicationId,
        exportId: lastExport.id,
        platformId: '',
      });
      notice = 'Published snapshot preserved. Future edits will not change it.';
    });
  }
  async function showLibrary() {
    await run(async () => {
      library = (await api('list')).sort((a, b) =>
        a.title.localeCompare(b.title),
      );
      libraryDialog.showModal();
    });
  }
  async function loadShared(p) {
    await run(async () => {
      persist();
      await drafts;
      const cached = await read('drafts', `${user.id}:publication:${p.id}`);
      const data = await api(`load&id=${p.id}`);
      if (cached?.dirty) await open(cached.publication, cached.revision, true);
      else await open(data.value, data.revision);
      persist();
      libraryDialog.close();
    });
  }
  async function showHistory() {
    await run(async () => {
      history = await api(`history&id=${publication.id}`);
      historyDialog.showModal();
    });
  }
</script>

{#if loading || !user}<SignIn
    {loading}
    {busy}
    {error}
    onSignIn={signIn}
  />{:else}
  {#if publication}<DocumentToolbar
      bind:title={publication.title}
      {busy}
      {dirty}
      saved={Boolean(revision)}
      {user}
      onChange={changed}
      onLibrary={showLibrary}
      onSignOut={signOut}
      onSave={() =>
        run(async () => {
          await save();
          notice = 'Saved to shared workspace.';
        })}
      onExport={() => exportDialog.showModal()}
    />{/if}
  <main>
    {#if error}<p class="status error" role="alert">
        {error}
      </p>{/if}{#if notice}<p class="status" role="status">{notice}</p>{/if}
    {#if publication}<div
        class="workspace workspace-three"
        inert={busy}
        aria-busy={busy}
      >
        <aside class="left-panel">
          <div class="panel-tabs">
            <button
              class:active={leftTab === 'slides'}
              on:click={() => (leftTab = 'slides')}
            >
              Slides
            </button><button
              class:active={leftTab === 'assets'}
              on:click={() => (leftTab = 'assets')}
            >
              Library
            </button>
          </div>
          {#if leftTab === 'slides'}<SlideNavigator
              {publication}
              {selected}
              {resolveAsset}
              {palettes}
              onSelect={selectSlide}
              onAction={action}
            />{:else}<AssetLibrary
              uploads={publication.assets}
              {resolveAsset}
              onAdd={addArtwork}
            />{/if}
        </aside>
        <Carousel
          {publication}
          {selected}
          {tick}
          {resolveAsset}
          {palettes}
          onUpload={upload}
          onLibrary={() => (leftTab = 'assets')}
          onError={(e) => (error = e.message)}
          onDirect={directText}
          selectedArtworkId={artworkId}
          onArtworkSelect={(id) => (artworkId = id)}
          onArtworkTransform={transformArtwork}
          onArtworkDelete={deleteArtwork}
          onAssetDrop={addArtwork}
        />
        <aside class="right-panel">
          {#if activeArtwork}<ArtworkInspector
              artwork={activeArtwork}
              asset={activeAsset}
              onChange={changed}
            />{:else}<SlideStyleInspector
              {publication}
              {selected}
              onApply={(scope, patch) => {
                applyAppearance(publication, selected, scope, patch);
                changed();
              }}
              onTheme={(scope, id) => {
                applyTheme(publication, selected, scope, id);
                changed();
              }}
            />{/if}
        </aside>
        <CanvasStatusBar
          {selected}
          count={publication.slides.length}
          onSelect={selectSlide}
        />
      </div>{:else}<p class="subtle">
        {busy
          ? 'Loading shared workspace…'
          : 'Could not open the shared workspace.'}
      </p>
      <button on:click={() => run(openWorkspace)}>Retry</button>{/if}
  </main>
  <ExportDialog
    bind:this={exportDialog}
    {busy}
    {lastExport}
    {progress}
    onDownload={downloadSlide}
    onExport={exportCarousel}
    onPublish={publish}
    onHistory={showHistory}
  />
  <Dialog bind:this={libraryDialog} title="Publications">
    {#each library as p}<div class="library-item">
        <button on:click={() => loadShared(p)}>
          {p.title} / {p.slides.length} slides
        </button>
      </div>{/each}
  </Dialog>
  <Dialog bind:this={historyDialog} title="Published snapshots">
    {#if !history.length}<p class="subtle">
        No publications recorded yet.
      </p>{/if}{#each history as record}<article class="snapshot-item">
        <h3>{record.title}</h3>
        <p class="subtle">
          {new Date(record.publishedAt).toLocaleString()} / {record.publishedBy
            .name}
        </p>
        {#each record.files as file, i}<a
            href={fileUrl(record.publicationId, file.path)}
            target="_blank"
            rel="noreferrer"
          >
            Slide {i + 1}
          </a>{/each}
      </article>{/each}
  </Dialog>
{/if}
