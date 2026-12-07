<script>
  export let label;
  export let icon;
  export let disabled = false;
  export let onClick = () => {};
</script>

<button
  type="button"
  class="icon-button"
  aria-label={label}
  title={label}
  {disabled}
  on:click={onClick}
>
  <svelte:component this={icon} size={16} strokeWidth={1.7} />
</button>
