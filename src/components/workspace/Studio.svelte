<script>
  import { filePrefix } from '../../lib/size.js';
  import Link from 'lucide-svelte/icons/link-2';
  import CloudUpload from 'lucide-svelte/icons/cloud-upload';
  import Editor from './Editor.svelte';
  import SlideThumbnail from './SlideThumbnail.svelte';
  import { onMount } from 'svelte';
  import WebsiteDialog from './WebsiteDialog.svelte';
  import { mediaLayout } from '../../lib/layouts.js';
  import { outputType } from '../../lib/frames.js';
  import {
    prepareFile,
    videoAsset,
    addMaterials,
  } from '../../lib/materials.js';
  import SignIn from './SignIn.svelte';
  import SlideStyleInspector from './SlideStyleInspector.svelte';
  import { applyAppearance, applyTheme } from '../../lib/appearance.js';
  import ExportDialog from './ExportDialog.svelte';
  import Dialog from './Dialog.svelte';
  import MergeDialog from './MergeDialog.svelte';
  import Carousel from './Carousel.svelte';
  import AssetLibrary from './AssetLibrary.svelte';
  import ArtworkInspector from './ArtworkInspector.svelte';

  import {
    libraryAssets,
    findLibraryAsset,
    artworkDefaults,
  } from '../../lib/asset-library.js';
  import { example, composeIntroduction } from '../../lib/example.js';
  import {
    normalizePublication,
    socialProject,
    validate,
  } from '../../lib/publication.js';
  import {
    read,
    activateDraft,
    workspaceDraft,
    projectDraft,
    writeDraft,
    draftBase,
    DraftConflict,
    forkDraft,
    write,
    localFiles,
    memberDrafts,
    recoverLegacyDraft,
  } from '../../lib/drafts.js';
  import { coverOwners, summary } from '../../lib/catalog.js';
  import { api, login, uploadBatch, fileUrl } from '../../lib/shared.js';
  import { optimizeImage, importSvg } from '../../lib/media.js';
  import { saveDestination } from '../../lib/dom.js';
  let slot = 0,
    websiteDialog,
    time = 0,
    exportTime = 0;
  let savedPaths = new Set();
  $: slide = publication?.slides[selected];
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
    percent = 0,
    library = [],
    history = [],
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
  const receipts = new Map();
  let drafts = Promise.resolve(),
    draftPending = false,
    draftAt = null,
    draftId = 0,
    baseline,
    review,
    otherTab = false,
    sharing = false;
  let mediaProject,
    draftTimer,
    opened = 0,
    checking = false,
    lastCheck = 0,
    catalogRequest;
  $: sharedCovers = coverOwners(library);
  $: currentRow = library.find((p) => p.id === publication?.id);
  $: newer =
    !!revision &&
    (conflict || (!!currentRow && currentRow.revision !== revision));
  function remember(row) {
    catalogRequest = null;
    library = [row, ...library.filter((p) => p.id !== row.id)];
  }
  // The picker, media library and focus handler share one short-lived read.
  // Closing a picker must not cancel a request another view still needs.
  const freshness = 30000;
  async function catalog(force = false) {
    if (catalogRequest) return catalogRequest;
    if (!force && Date.now() - lastCheck < freshness) return library;
    const pending = api('catalog', undefined, AbortSignal.timeout(15000)).then(
      (items) => {
        if (catalogRequest === pending) {
          library = items;
          lastCheck = Date.now();
        }
        return library;
      },
    );
    catalogRequest = pending;
    try {
      return await pending;
    } finally {
      if (catalogRequest === pending) catalogRequest = null;
    }
  }
  async function checkTeam(manual = false) {
    if (
      !user ||
      busy ||
      !publication ||
      checking ||
      (!manual && (!revision || Date.now() - lastCheck < freshness))
    )
      return;
    checking = true;
    try {
      const rows = await catalog(manual);
      const row = rows.find((p) => p.id === publication?.id);
      if (manual && !row)
        throw Error(
          'This project is no longer in Shared. Your browser copy is still here.',
        );
      if (row?.revision !== revision) notice = '';
      else if (manual) notice = 'You have the latest shared version.';
    } catch (e) {
      if (manual || e.status === 401) error = e.message;
    } finally {
      checking = false;
    }
  }
  async function copyLink() {
    if (!revision || !publication) return;
    try {
      const link = new URL(location.href);
      const id = link.searchParams.get('project');
      link.search = '';
      link.searchParams.set('project', id || publication.id);
      await navigator.clipboard.writeText(link.href);
      notice = dirty
        ? 'Link copied. It opens the last shared version.'
        : 'Project link copied.';
    } catch {
      error = 'Copy the project link from your address bar.';
    }
  }
  onMount(() => {
    if (location.hostname === '127.0.0.1') {
      location.replace(location.href.replace('127.0.0.1', 'localhost'));
      return;
    }
    start();
    return () => {
      clearTimeout(draftTimer);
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
      if (e.status === 409) {
        conflict = true;
        error = '';
        catalogRequest = null;
        await catalog(true).catch(() => {});
      }
      if (e.status === 401 && !draftError) {
        if (draftPending) await flush().catch(() => {});
        if (!draftError) clearMember();
      }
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
      clearMember();
    });
  }
  function clearMember() {
    clearTimeout(draftTimer);
    draftId++;
    catalogRequest = null;
    lastCheck = 0;
    library = history = [];
    user = publication = lastExport = revision = baseline = review = null;
    receipts.clear();
    for (const url of urls.values()) URL.revokeObjectURL(url);
    urls.clear();
  }
  async function loadDocument(row, signal, cached) {
    if (cached && !cached.dirty && cached.revision === row.revision)
      return { value: cached.publication, revision: row.revision };
    const data = await api('load&id=' + row.id, undefined, signal);
    signal?.throwIfAborted();
    if (data.revision !== row.revision)
      remember(summary(data.value, data.revision));
    return data;
  }
  async function openDraft(saved, signal) {
    const shared = library.find((p) => p.id === saved.publication.id);
    // On storage or network errors, keep the original draft in front.
    if (
      shared?.templateId === 'media' &&
      saved.publication.templateId === 'together'
    ) {
      try {
        const data = await loadDocument(shared, signal);
        validate(normalizePublication(data.value));
        if (
          await recoverLegacyDraft(user.id, saved, {
            ...data.value,
            revision: data.revision,
          })
        ) {
          await open(data.value, data.revision, false, signal);
          notice = 'Previous edits are in Projects as a recovered draft.';
          return;
        }
      } catch {
        signal?.throwIfAborted();
      }
    }
    await open(
      saved.publication,
      saved.revision,
      true,
      signal,
      saved.mediaProject,
    );
    draftAt = saved.at;
  }
  async function openWorkspace() {
    const address = new URLSearchParams(location.search);
    const draftHint = address.get('draft');
    const key = draftHint || address.get('project');
    const match = (id) => id === key || id.slice(0, 8) === key;
    const saved = await workspaceDraft(user.id);
    if (draftHint) {
      const rows = (await memberDrafts(user.id)).filter(
        (d) => d.dirty && match(d.id),
      );
      if (rows.length === 1)
        return openDraft(await projectDraft(user.id, rows[0].id));
    }
    if (!key && saved?.dirty && !saved.revision) return openDraft(saved);
    try {
      await catalog();
    } catch (e) {
      if (
        !saved?.publication ||
        (key && !match(saved.publication.id)) ||
        e.status === 401
      )
        throw e;
      await open(
        saved.publication,
        saved.revision,
        saved.dirty,
        undefined,
        saved.mediaProject,
      );
      draftAt = saved.at;
      error =
        'Shared is unavailable. Showing your browser copy. Check for updates before sharing.';
      return;
    }
    const matches = key && library.filter((p) => match(p.id));
    const linked = matches?.length === 1 ? matches[0] : null;
    if (saved?.dirty && (!linked || linked.id === saved.publication.id)) {
      await openDraft(saved);
    } else if (library.length) {
      const target =
        linked ||
        library.find((p) => p.id === saved?.publication.id) ||
        [...library].sort((a, b) => a.title.localeCompare(b.title))[0];
      await loadShared(target, undefined, saved);
    } else {
      await open(composeIntroduction(example()), null, true);
      persist();
    }
    if (key && !linked)
      error = draftHint
        ? 'This draft is unavailable here. Open it in the original browser and account.'
        : 'This link is unavailable. Choose a project from the project menu.';
  }
  function projectAddress(id, shared, index) {
    const url = new URL(location.href);
    const short = id.slice(0, 8);
    url.searchParams.delete('draft');
    url.searchParams.delete('project');
    if (shared) {
      const collision = library.some(
        (p) => p.id !== id && p.id.startsWith(short),
      );
      url.searchParams.set('project', collision ? id : short);
    } else url.searchParams.set('draft', short);
    url.hash = String(index + 1).padStart(2, '0');
    window.history.replaceState(null, '', url);
  }
  async function open(content, rev = null, isDirty = false, signal, originId) {
    content = normalizePublication(content);
    validate(content);
    const ids = content.assets
      .filter((a) => a.source !== 'library' && !urls.has(a.id))
      .map((a) => a.id);
    const local = isDirty ? await localFiles(ids) : [];
    signal?.throwIfAborted();
    const keep = new Set(content.assets.map((a) => a.id));
    for (const [id, url] of urls)
      if (!keep.has(id)) {
        URL.revokeObjectURL(url);
        urls.delete(id);
      }
    mediaProject = originId || content.id;
    receipts.clear();
    opened++;
    for (const [id, blob] of local)
      if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob));
    conflict = false;
    notice = '';
    error = '';
    leftTab = 'slides';
    time = 0;
    savedPaths = new Set(
      rev && !isDirty ? content.assets.map((a) => a.path) : [],
    );
    slot = 0;
    artworkId = null;
    const requested =
      publication &&
      (publication.id === content.id || publication.id === originId)
        ? content.slides.findIndex(
            (s) => s.id === publication.slides[selected]?.id,
          ) + 1
        : publication
          ? 0
          : Number(location.hash.slice(1));
    publication = content;
    revision = rev;
    baseline =
      rev && !isDirty ? { revision: rev, json: JSON.stringify(content) } : null;
    otherTab = false;
    selected =
      Number.isInteger(requested) &&
      requested > 0 &&
      requested <= content.slides.length
        ? requested - 1
        : 0;
    projectAddress(content.id, rev, selected);
    dirty = isDirty;
    draftId++;
    draftError = draftPending = false;
    draftAt = null;
    lastExport = null;
    tick++;
  }
  function resolveAsset(asset) {
    if (asset.source === 'library') return asset.path;
    return urls.get(asset.id) || fileUrl(mediaProject, asset.path);
  }
  function persist(now = false) {
    if (!user || !publication) return;
    clearTimeout(draftTimer);
    const id = ++draftId,
      member = user.id;
    draftPending = true;
    function enqueue() {
      draftTimer = null;
      drafts = drafts
        .catch(() => {})
        .then(async () => {
          if (id !== draftId) return;
          const at = Math.max(Date.now(), (draftAt || 0) + 1),
            session = opened,
            first = dirty && baseline;
          await writeDraft(
            member,
            {
              publication,
              revision,
              dirty,
              at,
              mediaProject,
            },
            first,
            draftAt,
          );
          if (session !== opened) return;
          draftAt = at;
          if (first && first === baseline) baseline = null;
          if (id !== draftId) return;
          otherTab = false;
          draftError = false;
        })
        .catch((e) => {
          if (id === draftId) {
            otherTab = e instanceof DraftConflict;
            draftError = true;
          }
        })
        .finally(() => {
          if (id === draftId) draftPending = false;
        });
    }
    if (now === true) enqueue();
    else draftTimer = setTimeout(enqueue, 120);
  }
  function changed() {
    notice = '';
    dirty = true;
    publication = { ...publication };
    tick++;
    persist();
  }
  async function upload(file) {
    if (!file) return;
    if (file.type === 'image/gif' || file.type.startsWith('video/'))
      return uploadMaterials([file], 0);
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
  async function storeAsset(asset, blob) {
    await write('files', asset.id, blob);
    if (!urls.has(asset.id)) urls.set(asset.id, URL.createObjectURL(blob));
  }
  let importProgress = '',
    uploadProgress = '';
  async function importCarousel(file) {
    if (!file) return;
    await run(async () => {
      await flush();
      const { readCarousel } = await import('../../lib/import.js');
      try {
        importProgress = 'Opening project…';
        const project = await readCarousel(file, (value) => {
          importProgress =
            value < 100 ? 'Opening project… ' + value + '%' : 'Checking media…';
        });
        for (const [i, { asset, blob }] of project.entries.entries()) {
          importProgress =
            'Saving media ' + (i + 1) + ' of ' + project.entries.length + '…';
          await storeAsset(asset, blob);
        }
        await open(project.publication, null, true);
        await flush();
      } finally {
        importProgress = '';
      }
    });
  }
  async function insertMaterials(entries, i) {
    slot = await addMaterials(publication, slide, i, entries, storeAsset);
    artworkId = null;
    leftTab = 'slides';
    changed();
  }
  async function uploadMaterials(files, i) {
    if (!files.length) return;
    await run(async () => {
      if (i + files.length > 20)
        throw new Error('Use up to 20 materials on a slide.');
      const entries = [];
      for (const file of files) entries.push(await prepareFile(file));
      await insertMaterials(entries, i);
    });
  }
  function showWebsite(i, previous) {
    websiteDialog.open(i, slide, previous);
  }
  async function recordWebsite(i, settings, blob) {
    const entry = await videoAsset(
      blob,
      new URL(settings.url).hostname + '.mp4',
      settings.duration,
      settings,
    );
    await insertMaterials([entry], i);
  }
  async function save() {
    if (revision && !dirty) return;
    publication.updatedAt = Date.now();
    const source = structuredClone(publication);
    validate(source);
    const pending = source.assets.filter(
      (a) => a.source !== 'library' && !savedPaths.has(a.path),
    );
    const paths = [...new Set(pending.map((a) => a.path))];
    const missing = paths.length
      ? (await api('missing', { id: source.id, revision, paths })).paths
      : [];
    const blobs = new Map(
      await localFiles(missing.map((path) => path.slice(7, -4))),
    );
    const assets = missing.map((path) => ({
      path,
      blob: blobs.get(path.slice(7, -4)),
    }));
    if (assets.some((a) => !a.blob))
      throw Error(
        'A file is missing from this browser. Reconnect it before sharing.',
      );
    const uploaded = await uploadBatch(source.id, assets, {
      source,
      receipts,
      onProgress(i, count) {
        if (count > 1) {
          uploadProgress = 'Uploading ' + i + '/' + count;
          if (!sharing) progress = uploadProgress;
        }
      },
    });
    uploadProgress = '';
    const result = await api('save', {
      id: source.id,
      publication: source,
      revision,
      assets: uploaded,
    });
    savedPaths = new Set(source.assets.map((a) => a.path));
    receipts.clear();
    revision = result.revision;
    mediaProject = source.id;
    remember(result.project || summary(source, revision, user.name));
    projectAddress(source.id, revision, selected);
    baseline = { revision, json: JSON.stringify(source) };
    dirty = baseline.json !== JSON.stringify(publication);
    persist(true);
    await drafts;
  }
  async function downloadSlide(format) {
    await run(async () => {
      progress = '';
      percent = 0;
      const destination = await saveDestination(
        filePrefix(publication) +
          String(selected + 1).padStart(2, '0') +
          '.' +
          format,
      );
      if (!destination) return;
      progress = 'Preparing slide…';
      const { exportImage } = await import('../../lib/export.js');
      const blob = await exportImage(
        publication,
        'feed',
        resolveAsset,
        palettes,
        slide,
        format,
        exportTime,
        (n) => {
          percent = Math.min(n, 98);
          progress = 'Rendering ' + percent + '%';
        },
      );
      percent = 99;
      progress = 'Saving…';
      const saved = await destination(blob);
      percent = 100;
      progress = saved ? 'Saved ' + saved : 'Download started.';
    });
  }
  async function exportCarousel(archive) {
    await run(async () => {
      progress = '';
      percent = 0;
      const destination = await saveDestination('carousel.zip');
      if (!destination) return;
      lastExport = null;
      if (archive) {
        progress = 'Saving project…';
        await save();
      }
      const source = structuredClone(publication),
        sourceRevision = revision;
      const { exportImage } = await import('../../lib/export.js'),
        { zipSync, strToU8 } = await import('fflate');
      const files = [],
        entries = {
          'source.json': strToU8(JSON.stringify(source, null, 2)),
        };
      for (const [i, slide] of source.slides.entries()) {
        const report = (n) =>
          (percent = Math.floor(((i + n / 100) * 90) / source.slides.length));
        report(0);
        progress = `Rendering ${i + 1} of ${source.slides.length}…`;
        const format = outputType(source, slide);
        const blob = await exportImage(
          source,
          'feed',
          resolveAsset,
          palettes,
          slide,
          format,
          slide.poster || 0,
          report,
        );
        if (archive) files.push({ format, blob });
        entries[
          filePrefix(source) + String(i + 1).padStart(2, '0') + '.' + format
        ] = new Uint8Array(await blob.arrayBuffer());
      }
      percent = 90;
      if (archive) {
        progress = 'Preserving this revision…';
        lastExport = await api('export', {
          id: source.id,
          revision: sourceRevision,
          files: await uploadBatch(source.id, files, {
            onProgress(i, count) {
              progress = 'Preserving ' + i + ' of ' + count + '…';
              percent = 90 + Math.floor((7 * (i - 1)) / count);
            },
          }),
        });
        entries['manifest.json'] = strToU8(JSON.stringify(lastExport, null, 2));
      }
      entries['accessibility.txt'] = strToU8(
        source.slides
          .map((s, i) => `${i + 1}: ${s.alt || source.alt}`)
          .join('\n'),
      );
      percent = 97;
      progress = 'Saving archive…';
      const saved = await destination(
        new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }),
      );
      percent = 100;
      progress = saved
        ? 'Saved ' + saved
        : archive
          ? 'Download started. Shared files preserved.'
          : 'Download started.';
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
  let importInput,
    conflict = false,
    draftError = false;
  const deskPort = new URLSearchParams(location.search).get('desk');
  const deskUrl =
    location.hostname === 'localhost' && ['4175', '4198'].includes(deskPort)
      ? 'http://localhost:' + deskPort + '/desk'
      : null;
  async function flush() {
    // A navigation with no edits shouldn't serialize a whole project again.
    if (draftTimer || draftError || (!draftAt && !draftPending)) persist(true);
    await drafts;
    if (draftError && dirty)
      throw Error(
        'The browser could not preserve your draft. Save it before switching.',
      );
  }
  async function copyAsset(a, p) {
    if (a.source === 'library' || urls.has(a.id)) return;
    const existing = await read('files', a.id);
    if (existing) {
      urls.set(a.id, URL.createObjectURL(existing));
      return;
    }
    const r = await fetch(fileUrl(p.mediaProject || p.id, a.path));
    if (!r.ok)
      throw Error('Could not load that shared file. Sign in again or retry.');
    const blob = await r.blob();
    const bytes = await crypto.subtle.digest(
      'SHA-256',
      await blob.arrayBuffer(),
    );
    if (
      Array.from(new Uint8Array(bytes), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('') !== a.id
    )
      throw Error('Media verification failed.');
    await storeAsset(a, blob);
  }
  async function duplicateDraft(title) {
    await flush();
    const content = structuredClone(publication);

    content.title = title;
    content.id = crypto.randomUUID();
    await open(content, null, true, undefined, mediaProject);
    await flush();
  }
  async function createDraft({ title, copy, count }) {
    if (copy) return duplicateDraft(title);
    const content = socialProject(title, count);
    await open(content, null, true);
    await flush();
  }
  async function listProjects(signal, refresh = false) {
    let offline = false;
    const [items, local] = await Promise.all([
      catalog(refresh).catch((e) => {
        if (e.status === 401 || signal?.aborted) throw e;
        offline = true;
        return library;
      }),
      memberDrafts(user.id),
    ]);
    signal?.throwIfAborted();
    const byId = new Map(items.map((p) => [p.id, { ...p, at: p.updatedAt }]));
    for (const row of local)
      if (row.dirty) {
        const team = byId.get(row.id);
        byId.set(row.id, {
          ...row,
          updatedBy: team?.updatedBy,
          newer: !!team && row.revision !== team.revision,
        });
      }
    return { projects: [...byId.values()], offline };
  }
  async function projectMedia(p, signal) {
    const cached = await projectDraft(user.id, p.id);
    signal?.throwIfAborted();
    if (cached?.dirty) return cached.publication.assets;
    return (await loadDocument(p, signal, cached)).value.assets;
  }
  async function loadShared(p, signal, active) {
    const cached =
      active?.publication.id === p.id
        ? active
        : await projectDraft(user.id, p.id);
    signal?.throwIfAborted();
    if (cached?.dirty) await openDraft(cached, signal);
    else {
      const data = await loadDocument(p, signal, cached);
      await open(data.value, data.revision, false, signal);
      if (cached?.revision === data.revision) draftAt = cached.at;
    }
    if (!draftAt) await flush();
    else if (active !== cached) await activateDraft(user.id, p.id);
  }
  const staleDraft =
    'Another tab changed this draft. Your edits are still open.';
  async function saveTabCopy() {
    await run(async () => {
      const copy = structuredClone(publication);
      copy.id = crypto.randomUUID();
      copy.title = copy.title.slice(0, 65) + ' (recovered)';
      const saved = {
        publication: copy,
        revision: null,
        at: Date.now(),
        dirty: true,
        mediaProject,
      };
      const before = tick;
      await writeDraft(user.id, saved);
      if (before !== tick)
        throw Error('You edited while saving. Save your latest changes again.');
      await openDraft(saved);
      notice = 'Saved as a separate draft in this browser.';
    });
  }

  async function openLatest(compare = false) {
    if (busy) return;
    await run(async () => {
      const id = publication.id,
        before = tick;
      await flush();
      const base =
        compare && dirty ? await draftBase(user.id, id, revision) : null;
      if (compare && !base)
        throw Error(
          'This draft has no matching starting version. Keep a copy and open the latest version to compare manually.',
        );
      const data = await api('load&id=' + id);
      if (before !== tick)
        throw Error(
          'You edited while loading. Try again with your latest changes.',
        );
      const team = normalizePublication(data.value);
      validate(team);
      if (team.id !== id || !data.revision)
        throw Error('Could not verify the shared version.');
      if (currentRow?.revision !== data.revision)
        remember(summary(team, data.revision));
      if (data.revision === revision) {
        conflict = false;
        return;
      }
      const old = { publication, revision, at: draftAt, dirty, mediaProject };
      const latest = { ...team, revision: data.revision };
      if (compare) {
        const { reviewChanges } = await import('../../lib/merge.js');
        if (before !== tick) throw Error('The draft changed. Review again.');
        review = {
          plan: reviewChanges(base, publication, team),
          old,
          latest,
          before,
        };
        return;
      }
      const at = dirty ? await forkDraft(user.id, old, latest) : null;
      if (dirty && !at) {
        draftError = otherTab = true;
        throw Error(staleDraft);
      }
      await open(team, data.revision);
      if (at) {
        draftAt = at;
        notice = 'Your previous edits are in Projects as a recovered draft.';
      } else await flush();
    });
  }

  async function applyReview(choices) {
    const { plan, old, latest, before } = review;
    if (before !== tick || draftAt !== old.at)
      throw Error('The draft changed. Close and review again.');
    const merge = plan.resolve(choices);
    merge.backup = plan.conflicts.length > 0;
    busy = true;
    try {
      const at = await forkDraft(user.id, old, latest, merge);
      if (!at) {
        draftError = otherTab = true;
        throw Error(
          'Another tab changed the draft. Close this window to save your own copy.',
        );
      }
      await open(merge.publication, latest.revision, merge.dirty);
      draftAt = at;
      savedPaths = new Set(latest.assets.map((a) => a.path));
      notice = merge.dirty
        ? 'Changes combined. Save to Shared when ready.'
        : 'Your draft matches Shared.';
      if (merge.backup) notice += ' Your previous draft is in Projects.';
      review = null;
    } finally {
      busy = false;
    }
  }

  async function saveShared() {
    if (busy) return false;
    if (newer) return dirty && !otherTab ? openLatest(true) : false;
    sharing = true;
    try {
      await run(save);
    } finally {
      uploadProgress = '';
      sharing = false;
    }
  }
  $: saving = sharing
    ? 'Saving…'
    : !dirty
      ? 'Saved to Shared'
      : draftPending
        ? 'Saving…'
        : draftError
          ? 'Unsaved'
          : 'Draft in browser';
  $: saveError =
    dirty && draftError
      ? otherTab
        ? 'Another tab has edits. Save this tab as a separate draft.'
        : 'This browser couldn’t save your edits. Keep the tab open and retry, or save to Shared.'
      : '';
  $: projectLibrary = {
    label: 'Shared',
    local: false,
    email: user?.email,
    favorites: 'studio:stars:shared:' + user?.id,
    switchLocation: deskUrl ? () => location.assign(deskUrl) : null,
    src: (a, p) =>
      a.source === 'library'
        ? a.path
        : urls.get(a.id) ||
          fileUrl(sharedCovers.get(a.path) || p.mediaProject || p.id, a.path),
    localPreview: (id) => read('files', id),
    recent: library,
    dirty,
    revision,
    newer,
    checking,
    checkTeam,
    updatedBy: currentRow?.updatedBy,
    sharedAt: currentRow?.updatedAt,
    projectMedia,
    list: listProjects,
    go: loadShared,
    create: createDraft,
    storeBackground: async (file) => {
      const { asset, blob } = await prepareFile(file);
      await storeAsset(asset, blob);
      return asset;
    },
    listMedia: async (signal) => (await listProjects(signal)).projects,
    attach: copyAsset,
    importFile: () => importInput.click(),
    signOut,
  };
  async function showHistory() {
    await run(async () => {
      history = await api(`history&id=${publication.id}`);
      historyDialog.showModal();
    });
  }
</script>

<svelte:document
  on:visibilitychange={() => {
    if (document.hidden && draftTimer) persist(true);
    if (!document.hidden) checkTeam();
  }}
/>
<svelte:window
  on:focus={() => checkTeam()}
  on:online={() => revision && checkTeam(true)}
  on:beforeunload={(e) => {
    if (publication && (sharing || (dirty && (draftError || draftPending)))) {
      e.preventDefault();
      e.returnValue = true;
    }
  }}
/>

{#if loading || !user || (!publication && busy)}<SignIn
    {deskUrl}
    {loading}
    {busy}
    {error}
    onSignIn={signIn}
  />{:else}
  <input
    type="file"
    hidden
    accept=".zip"
    bind:this={importInput}
    on:change={(e) => {
      importCarousel(e.currentTarget.files[0]);
      e.currentTarget.value = '';
    }}
  />
  {#if publication}
    {#key opened}
      <Editor
        bind:publication
        bind:selected
        bind:slot
        bind:time
        bind:error
        {resolveAsset}
        change={changed}
        library={projectLibrary}
        {flush}
        onSelect={() => {
          artworkId = null;
          leftTab = 'slides';
        }}
        busy={busy
          ? sharing
            ? uploadProgress || 'Saving…'
            : importProgress || 'Working…'
          : ''}
        {saving}
        {saveError}
        update={newer
          ? (currentRow?.updatedBy || 'A teammate') + ' saved a newer version.'
          : ''}
        savedAt={dirty ? draftAt : publication.updatedAt}
        confirmation={notice}
        onCheckpoint={saveShared}
        onExport={() => {
          exportTime = time;
          progress = '';
          error = '';
          exportDialog.showModal();
        }}
        onFiles={uploadMaterials}
        onWebsite={showWebsite}
        showArtwork={leftTab === 'assets' && !mediaLayout(slide)}
        artworkSelected={!!activeArtwork && !mediaLayout(slide)}
      >
        <svelte:fragment slot="save" let:preview>
          {#if revision}
            <button class="quiet" disabled={busy} on:click={showHistory}>
              Published snapshots
            </button>
          {/if}
          {#if revision && !dirty && !newer}
            <button class="handoff" disabled={busy} on:click={copyLink}>
              <Link size={15} /> Copy link
            </button>
          {/if}
          {#if !newer && dirty}
            <button
              class="handoff"
              disabled={busy || !!preview}
              on:click={saveShared}
            >
              <CloudUpload size={15} /> Save to Shared
            </button>
          {/if}
        </svelte:fragment>
        <svelte:fragment slot="recovery">
          {#if otherTab && dirty}
            <button disabled={busy} on:click={saveTabCopy}>Save my copy</button>
          {:else if newer}
            {#if dirty}<button
                disabled={busy || draftError}
                on:click={() => openLatest(true)}
              >
                Review changes
              </button>{/if}
            <button
              class="quiet"
              disabled={busy || (dirty && draftError)}
              on:click={() => openLatest()}
            >
              {dirty ? 'Keep a copy & open latest' : 'Open latest'}
            </button>
          {/if}
          {#if draftError && dirty && !otherTab}
            <button
              class="quiet"
              disabled={busy || draftPending}
              on:click={persist}
            >
              Retry save
            </button>
          {/if}
        </svelte:fragment>
        <svelte:fragment slot="textThumb" let:item>
          <SlideThumbnail
            {publication}
            slide={item}
            {resolveAsset}
            {palettes}
          />
        </svelte:fragment>
        <svelte:fragment slot="artwork">
          <button class="quiet back" on:click={() => (leftTab = 'slides')}>
            Slides
          </button>
          <AssetLibrary
            uploads={publication.assets.filter((a) => a.type !== 'video/mp4')}
            {resolveAsset}
            onAdd={addArtwork}
          />
        </svelte:fragment>
        <svelte:fragment slot="text" let:fontTrial>
          <Carousel
            publication={fontTrial
              ? {
                  ...publication,
                  slides: publication.slides.map((s, i) =>
                    i === selected ? fontTrial : s,
                  ),
                }
              : publication}
            {selected}
            {tick}
            {resolveAsset}
            {palettes}
            onUpload={upload}
            onWebsite={() => showWebsite(0)}
            onLibrary={() => (leftTab = 'assets')}
            onError={(e) => (error = e.message)}
            onDirect={directText}
            onMoveText={(field, xy) => {
              const item = publication.slides[selected];
              item.textPositions = { ...item.textPositions, [field]: xy };
              changed();
            }}
            selectedArtworkId={artworkId}
            onArtworkSelect={(id) => (artworkId = id)}
            onArtworkTransform={transformArtwork}
            onArtworkDelete={deleteArtwork}
            onAssetDrop={addArtwork}
          />
        </svelte:fragment>
        <svelte:fragment slot="styles" let:fontPicker>
          {#if activeArtwork}
            <ArtworkInspector
              artwork={activeArtwork}
              asset={activeAsset}
              onChange={changed}
            />
          {:else}
            <SlideStyleInspector
              {fontPicker}
              library={projectLibrary}
              {resolveAsset}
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
            />
          {/if}
        </svelte:fragment>
      </Editor>
    {/key}
    {#if review}
      <MergeDialog
        plan={review.plan}
        onApply={applyReview}
        onClose={() => (review = null)}
      />
    {/if}
    <WebsiteDialog
      automatic={import.meta.env.DEV}
      bind:this={websiteDialog}
      onCapture={recordWebsite}
    />
    <ExportDialog
      onChange={changed}
      {publication}
      {slide}
      {error}
      format={slide ? outputType(publication, slide) : 'jpg'}
      {exportTime}
      bind:this={exportDialog}
      {busy}
      {lastExport}
      {newer}
      {progress}
      {percent}
      onDownload={downloadSlide}
      onExport={exportCarousel}
      onPublish={publish}
      onHistory={showHistory}
    />
    <Dialog bind:this={historyDialog} title="Published snapshots">
      {#if !history.length}<p class="subtle">
          No publications recorded yet.
        </p>{/if}{#each history as record}<article class="snapshot-item">
          <h3>{record.title}</h3>
          <p class="subtle">
            {new Date(record.publishedAt).toLocaleString()} / {record
              .publishedBy.name}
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
  {:else}<main>
      {#if error}<p role="alert">{error}</p>{/if}<button
        on:click={() => run(openWorkspace)}
      >
        Retry
      </button>{#if deskUrl}<a href={deskUrl}>This Mac</a>{/if}
    </main>{/if}
{/if}

<style>
  .handoff {
    display: flex;
    align-items: center;
    gap: 6px;
    justify-content: center;
    flex: 1;
  }
  .back {
    margin: 14px 0 0;
  }
</style>
