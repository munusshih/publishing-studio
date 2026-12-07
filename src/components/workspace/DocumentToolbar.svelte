<script>
  import { ChevronDown, Save, Download } from 'lucide-svelte';
  export let title = '';
  export let busy = false;
  export let dirty = false;
  export let saved = false;
  export let user;
  export let onChange;
  export let onSave;
  export let onExport;
  export let onLibrary;
  export let onSignOut;
  let menu;
  function library() {
    menu.open = false;
    onLibrary();
  }
</script>

<header class="studio-topbar">
  <details class="workspace-menu" bind:this={menu}>
    <summary class="brand">Studio <ChevronDown size={13} /></summary>
    <div class="workspace-menu-items">
      <button class="quiet" on:click={library} disabled={busy}>
        Publications
      </button><button class="quiet" on:click={onSignOut} disabled={busy}>
        Sign out
      </button><span class="subtle">{user.email}</span>
    </div>
  </details>
  <input
    class="document-title"
    aria-label="Publication title"
    disabled={busy}
    bind:value={title}
    on:input={onChange}
  /><span class="top-save-state">
    {busy ? 'Working…' : dirty ? 'Unsaved' : saved ? 'Saved' : 'Draft'}
  </span><button class="quiet toolbar-action" disabled={busy} on:click={onSave}>
    <Save size={14} />Save
  </button><button class="toolbar-action" disabled={busy} on:click={onExport}>
    <Download size={14} />Export
  </button>
</header>
