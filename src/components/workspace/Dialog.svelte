<script>
  import { lightDismiss } from '../../lib/light-dismiss.js';
  import { X } from 'lucide-svelte';
  import IconButton from './IconButton.svelte';
  export let title,
    locked = false;
  let node;
  const id = `dialog-${crypto.randomUUID()}`;
  export function showModal() {
    node.showModal();
  }
  export function close() {
    node.close();
  }
</script>

<dialog
  closedby={locked ? 'none' : undefined}
  on:cancel={(event) => {
    if (locked) event.preventDefault();
  }}
  on:close
  use:lightDismiss
  bind:this={node}
  aria-labelledby={id}
>
  <div class="dialog-heading">
    <h2 {id}>{title}</h2>
    <IconButton
      label="Close dialog"
      icon={X}
      disabled={locked}
      onClick={close}
    />
  </div>
  <slot />
</dialog>
