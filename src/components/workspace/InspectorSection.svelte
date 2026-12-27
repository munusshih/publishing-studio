<script>
  import ChevronDown from 'lucide-svelte/icons/chevron-down';
  export let onClose = () => {};
  export let label,
    open = false;
</script>

<details
  bind:open
  on:toggle={(e) => {
    if (!e.currentTarget.open) onClose();
  }}
>
  <summary>
    {label}<span><slot name="detail" /></span><ChevronDown size={15} />
  </summary>
  {#if open}
    <div><slot /></div>
  {/if}
</details>

<style>
  details {
    margin: 0;
    border-top: 1px solid var(--line);
  }
  summary {
    justify-content: space-between;
    color: var(--ink);
    min-height: 44px;
    padding: 0;
    font: var(--control, 400 13px/18px var(--font));
  }
  summary:hover {
    background: var(--surface);
  }
  summary span {
    margin-left: auto;
    color: var(--muted);
    font: var(--caption, inherit);
  }
  summary:before {
    display: none;
  }
  summary :global(svg) {
    color: var(--muted);
  }
  details[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  div {
    padding-bottom: 12px;
  }
</style>
