<script>
  import { Check, ChevronDown } from 'lucide-svelte';
  import Users from 'lucide-svelte/icons/users';
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';
  import AlertCircle from 'lucide-svelte/icons/circle-alert';
  import LoaderCircle from 'lucide-svelte/icons/loader-circle';
  import HardDrive from 'lucide-svelte/icons/hard-drive';
  import Cloud from 'lucide-svelte/icons/cloud';
  import FolderOpen from 'lucide-svelte/icons/folder-open';
  import Monitor from 'lucide-svelte/icons/monitor';
  import { sizeOf, sameSize, ratioLabel } from '../../lib/size.js';

  export let panel,
    onToggle,
    saving,
    savedAt,
    saveError,
    confirmation,
    library,
    snapshots,
    versions,
    onCheckpoint,
    undoTo,
    restoreVersion,
    connected,
    busy,
    preview;
  let width,
    revealing = false,
    finderError = '';
  async function showInFinder() {
    finderError = '';
    revealing = true;
    try {
      await library.showInFinder();
      panel.open = false;
    } catch {
      finderError =
        'Couldn’t open Finder. Check that Social is running and the project is still on this Mac.';
    } finally {
      revealing = false;
    }
  }
  let historyView = 'Versions',
    versionName = '',
    savingVersion = false,
    restore = null,
    error = '';
  $: local = library.local;
  // Leave Copy link in reach after sharing. Dismiss for conflicts so the
  // action to preserve local changes remains accessible on small screens.
  $: if (!local && panel && (library.newer || (busy && saving !== 'Saving…')))
    panel.open = false;
  $: shared = saving === 'Saved to Shared';
  $: saved = local ? saving === 'Saved on Mac' : shared;
  $: pending = saving === 'Saving…';
  function statusText(saving, busy, preview, saveError, confirmation, compact) {
    if (saveError && saving !== 'Saving…') return 'Save failed';
    if (busy) return busy;
    if (saving === 'Saving…') return saving;
    if (preview) return 'Preview only';
    if (saving === 'Saved on Mac')
      return confirmation || (compact ? 'Autosaved' : 'Autosaved on Mac');
    if (compact && saving === 'Draft in browser') return 'Local draft';
    if (compact && saving === 'Saved to Shared') return 'Shared';
    return saving;
  }
  $: status = statusText(
    saving,
    busy,
    preview,
    saveError,
    confirmation,
    width <= 960,
  );
  let backups = [],
    checking = false;
  async function showHistory(tab) {
    error = '';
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

  function toggle(e) {
    restore = null;
    error = finderError = '';
    onToggle(e);
    if (panel.open && historyView === 'Backups') showHistory('Backups');
  }
  export async function checkpoint() {
    if (!connected || busy || savingVersion || !onCheckpoint) return;
    if (preview || (local && saveError)) {
      panel.open = true;
      return;
    }
    savingVersion = true;
    try {
      const ok = await onCheckpoint(
        versionName.trim(),
        'Version ' + two(nextNumber),
      );
      if (ok !== false) {
        versionName = '';
        historyView = 'Versions';
        restore = null;
      }
    } finally {
      savingVersion = false;
    }
  }
</script>

<svelte:window bind:innerWidth={width} />
<details bind:this={panel} on:toggle={toggle}>
  <summary
    aria-label={local ? 'Save and history' : 'Share, save and history'}
    title={local
      ? 'Save and history (⌘S)'
      : 'Share with your team, save and view history (⌘S)'}
    class:failed={!!saveError}
  >
    {#if pending || busy}<LoaderCircle size={15} class="spinning" />
    {:else if saveError}<AlertCircle size={15} />
    {:else if !preview && saved}<Check
        size={16}
        strokeWidth={2.25}
        color="#276243"
      />
    {:else if !preview}<Monitor size={15} />{/if}
    <span role="status" aria-live="polite">
      {status}
    </span>
    {#if !local}<span class="share"><Users size={15} /> Share</span>{/if}
    <ChevronDown size={13} />
  </summary>
  <div class="menu" role="group" aria-label="Save and history">
    <div class="info">
      <div class="where">
        {#if local}<HardDrive size={16} />{:else if shared}<Cloud
            size={16}
          />{:else}<Monitor size={16} />{/if}
        <strong>
          {local
            ? 'This Mac'
            : shared
              ? 'Team project'
              : library.revision
                ? 'Unshared edits'
                : 'Private draft'}
        </strong>
        {#if savedAt}<time title={new Date(savedAt).toLocaleString()}>
            Last saved {displayTime(savedAt)}
          </time>{/if}
      </div>
      {#if connected && library.showInFinder}
        <div class="file">
          <span>project.json</span>
          <button
            class="finder"
            disabled={revealing}
            on:click={showInFinder}
            title="Select this project’s saved file in Finder"
          >
            <FolderOpen size={15} />{revealing ? 'Opening…' : 'Show in Finder'}
          </button>
        </div>
        {#if finderError}<p role="alert" class="failed">{finderError}</p>{/if}
      {/if}
      {#if !local && library.revision}
        <div class="file">
          <span
            class="editor"
            title={library.sharedAt
              ? new Date(library.sharedAt).toLocaleString()
              : ''}
          >
            {library.updatedBy
              ? 'Last shared by ' + library.updatedBy
              : 'CoAssembly team'}
          </span>
          <button
            class="finder"
            disabled={!!busy || library.checking}
            on:click={() => library.checkTeam(true)}
          >
            <RefreshCw size={13} />{library.checking
              ? 'Checking…'
              : 'Check for updates'}
          </button>
        </div>
      {/if}
      {#if !local && confirmation}<p role="status">{confirmation}</p>{/if}
      <p>
        {#if saveError}{saveError}
        {:else if preview}Apply this layout to save it. Your previous layout is
          still in the project.
        {:else if !connected}Waiting for the project to open.
        {:else if local}Every edit saves automatically. Save a version to come
          back to this point later.
        {:else if library.newer}{library.dirty
            ? 'Review changes to combine edits in your browser, or keep a separate copy.'
            : 'Open the latest version to see the team’s changes.'}
        {:else if shared}Signed-in team members can edit this project. The link
          opens the current slide.
        {:else if library.revision}Your edits autosave in this browser. Save to
          Shared to update the team’s version.
        {:else}Only in this browser. Save to Shared to let all CoAssembly
          members edit this post and reuse its media.{/if}
      </p>
    </div>
    {#if !preview && connected}
      {#if local}
        {#if restore}
          <div class="confirm">
            <strong>Restore “{restore.label}”?</strong>
            <p>This replaces the slides and canvas size. You can undo it.</p>
            <div class="actions">
              <button class="quiet" on:click={() => (restore = null)}>
                Cancel
              </button>
              <button
                disabled={!!busy || !!saveError}
                on:click={() => restoreVersion(restore.saved)}
              >
                Restore version
              </button>
            </div>
          </div>
        {:else}
          <form on:submit|preventDefault={checkpoint}>
            <input
              aria-label="Version name"
              maxlength="64"
              placeholder="Version name"
              bind:value={versionName}
            />
            <button
              type="submit"
              disabled={!!busy || savingVersion || !!saveError}
              title="Save version (⌘S)"
            >
              Save version
            </button>
          </form>
          {#if error}<p class="failed" role="alert">{error}</p>{/if}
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
                <button
                  disabled={checking}
                  on:click={() => openBackup(item.id)}
                >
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
                  disabled={!!busy || !!saveError}
                  on:click={() => (restore = { saved, label })}
                >
                  <span>{label}</span><small>
                    {ratioLabel(sizeOf(saved))}
                  </small><time>{displayTime(saved.at)}</time>
                </button>
              {:else}<p>Save a version to return to this point later.</p>{/each}
            {:else}
              {#each versions.items
                .map((item, i) => ({ ...item, n: i + 1 }))
                .reverse() as item}
                <button
                  aria-pressed={versions.cursor === item.n}
                  disabled={!!busy}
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
                disabled={!!busy}
                on:click={() => undoTo(0)}
              >
                Before recent edits
              </button>
            {/if}
          </div>
        {/if}
      {:else}
        <div class="actions"><slot /></div>
      {/if}
    {/if}
  </div>
</details>

<style>
  details {
    position: relative;
    margin: 0;
    flex: none;
  }
  summary,
  .where,
  .actions,
  form,
  .tabs,
  .records button {
    display: flex;
    align-items: center;
  }
  summary {
    gap: 7px;
    padding: 0 10px;
    height: 36px;
    border-radius: var(--radius);
    color: #41463f;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
  }
  .share {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: 6px;
    color: var(--ink);
    font-weight: 600;
  }
  .editor {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .file .finder {
    flex: none;
  }
  @media (max-width: 610px) {
    .share {
      margin-left: 0;
      font-size: 0;
      gap: 0;
    }
  }
  details > summary::before,
  details[open] > summary::before {
    display: none;
  }
  summary:hover,
  details[open] summary,
  .records button:hover {
    background: var(--surface);
  }
  .failed {
    color: #9b311d;
  }
  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 9px + var(--alert-height));
    width: min(364px, calc(100vw - 24px));
    max-height: calc(100dvh - var(--bar) - var(--alert-height) - 16px);
    overflow: auto;
    overscroll-behavior: contain;
    z-index: 10;
    font-size: 13px;
    color: var(--ink);
    background: white;
    border: 1px solid var(--line);
    border-radius: var(--panel-radius);
    box-shadow: var(--panel-shadow);
  }
  .info,
  .confirm {
    padding: 18px;
  }
  .confirm {
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
  .where {
    gap: 8px;
  }
  .file,
  .finder {
    display: flex;
    align-items: center;
    font-size: 12px;
  }
  .file {
    justify-content: space-between;
    color: #5a6058;
    margin-top: 5px;
  }
  .finder {
    gap: 6px;
    padding: 8px;
    margin-right: -8px;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-weight: 500;
  }
  .finder:hover {
    background: var(--surface);
  }
  .info p.failed {
    padding: 0;
  }
  strong {
    font-weight: 600;
  }
  .where time {
    margin-left: auto;
    font-size: 12px;
    color: #5a6058;
    font-variant-numeric: tabular-nums;
  }
  p {
    margin: 8px 0 0;
    color: #5a6058;
    font-size: 13px;
    line-height: 1.45;
  }
  p.failed {
    padding: 0 18px;
  }
  form,
  .actions {
    gap: 8px;
    padding: 0 18px 12px;
  }
  form {
    border-bottom: 1px solid var(--line);
    padding-bottom: 18px;
  }
  .actions :global(button) {
    font-size: 13px;
    padding: 9px 10px;
  }
  .actions {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  .confirm .actions {
    padding: 16px 0 0;
  }
  form input {
    flex: 1;
    min-width: 0;
    border: 1px solid #c6cac2;
  }
  form input,
  form button,
  .actions button {
    border-radius: var(--radius);
    padding: 9px 11px;
    font-size: 13px;
  }
  .tabs {
    border-bottom: 1px solid var(--line);
    gap: 22px;
    padding: 0 18px;
  }
  .tabs button,
  .records button,
  .actions .quiet {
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
    padding: 8px;
    max-height: min(350px, 46dvh);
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
    min-height: 42px;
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

  @media (prefers-reduced-motion: no-preference) {
    summary :global(.spinning) {
      animation: spin 1s linear infinite;
    }
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (min-width: 961px) {
    summary {
      min-width: 177px;
      justify-content: center;
    }
  }
  @media (max-width: 960px) {
    summary {
      gap: 5px;
      padding-inline: 6px;
    }
  }
  @media (max-width: 800px) {
    details {
      position: static;
    }
    .menu {
      right: 12px;
      top: calc(100% + var(--alert-height) + 4px);
    }
  }
  @media (max-width: 385px) {
    .tabs {
      justify-content: space-between;
      gap: 6px;
    }
    summary {
      padding-inline: 3px;
      font-size: 12px;
    }
  }
</style>
