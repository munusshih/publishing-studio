<script>
  export let deskUrl = null;
  export let loading = false;
  export let busy = false;
  export let error = '';
  export let onSignIn;
</script>

<div class="signin-page">
  <a class="brand" href="/">CoAssembly Studio</a>
  <main class="signin-card">
    <span class="signin-label">Our shared publishing space</span>
    <h1>A little studio.<br />For all of us.</h1>
    {#if loading}<p class="subtle">Checking your session…</p>{:else}<button
        on:click={onSignIn}
        disabled={busy}
      >
        {busy ? 'Signing in…' : 'Sign in with Google'}
      </button>
      <p class="subtle">For active CoAssembly members.</p>{/if}
    {#if error}<p role="alert" class="signin-error">{error}</p>{/if}
    {#if deskUrl}<a class="quiet" href={deskUrl}>Back to This Mac</a>{/if}
  </main>
</div>
