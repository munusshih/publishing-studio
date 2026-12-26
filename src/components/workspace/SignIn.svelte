<script>
  import SocialMark from './SocialMark.svelte';
  export let deskUrl = null;
  export let loading = false;
  export let busy = false;
  export let error = '';
  export let onSignIn;
</script>

<main>
  <section aria-labelledby="signin-heading">
    <SocialMark />
    <h1 id="signin-heading">Shared projects</h1>
    <p>Sign in with your CoAssembly Google account.</p>
    {#if loading}
      <p role="status">Checking your session…</p>
    {:else}
      <button on:click={onSignIn} disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in with Google'}
      </button>
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
    {#if deskUrl}<a href={deskUrl}>Back to This Mac</a>{/if}
  </section>
</main>

<style>
  main {
    background: #f2f3ef;
    min-height: 100dvh;
    padding: 32px 24px;
    display: grid;
    place-items: center;
    text-align: center;
    font:
      14px/1.45 -apple-system,
      BlinkMacSystemFont,
      'Helvetica Neue',
      Arial,
      sans-serif;
  }
  section {
    width: min(100%, 340px);
    padding-bottom: 6vh;
  }
  section :global(svg) {
    width: 118px;
    height: auto;
    margin: 0 auto;
  }
  h1 {
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.04em;
    margin: 26px 0 5px;
  }
  p {
    margin: 0;
    color: var(--muted);
  }
  button,
  [role='status'] {
    display: block;
    width: 100%;
    min-height: 46px;
    margin: 28px 0 0;
    font-weight: 500;
    font-size: 14px;
  }
  [role='alert'] {
    margin-top: 16px;
    color: #8e2920;
  }
  a {
    display: inline-block;
    margin-top: 16px;
    text-decoration: underline;
  }
</style>
